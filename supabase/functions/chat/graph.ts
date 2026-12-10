// 성분 비서 그래프(docs/superpowers/specs/2026-12-11-user-pain-flow-design.md)
//
//   질문 ─(코드)─ derm(처방약·심한 증상·임신·진단) / hello(인사·서비스 질문·키 없음)
//        └ read(모델, 구조화 출력: 상황과 물은 것) ─ 무관한 말이면 hello
//           → agent ⇄ tools(모델의 도구 호출, 최대 MAX_TOOL_ROUNDS 번)
//           → answer(모델, 구조화 출력: 칸으로 된 답) ⇄ check(코드 + 모델. 걸린 칸만 한 번 다시 쓰고, 그래도면 그 칸만 뺀다)
//           → render(코드: 글 조립) → attach(통과 표시, 고른 제품 카드, 이어서 할 일 버튼)
//
// 화면 약속(UI contract). AI SDK UI 메시지 스트림(SSE). @ai-sdk/langchain 은 writer 객체 전체({ type, id?, data })를
// data 파트의 data 에 넣으므로 data-* 파트의 값은 늘 `part.data.data` 에 있다.
//
// 1. 글 파트(text). 함수(handler.ts markTexts)가 text-start 에 `providerMetadata: { seongbun: { id, kind } }` 를 단다.
//    - kind "draft": render 가 조립한 답. 같은 id 를 draftId 로 가진 data-ground(pass=true)와 함께 온다.
//    - kind "fixed": 고정 글(피부과 안내·서비스 안내·키 없음·오류 안내). id 는 `fixed-…`.
//    - 그 밖의 노드(read·agent·answer·check)의 모델 글은 스트림에서 뺀다. 화면에는 확인을 마친 글만 간다.
// 2. data-ground: 파트 id `ground-<draftId>`, { draftId, pass, unsupported: [], scrubbed?: string[], error? }
//    - scrubbed: 다시 써도 확인되지 않아 뺀 항목의 글.
//    - pass=false, error=true: 그래프 오류. 그 글은 숨기고 오류 안내(fixed)가 흐른다.
// 3. data-ask: { question: "이어서 물어보기", options: string[] }. 누르면 그 글이 다음 user 글이 된다. 답 글 뒤에 온다.
// 4. data-progress(transient): { step: "classify", route, layer } | { tool: <도구 이름> } | { step: "error", kind }
// 5. 도구 파트(dynamic-tool): 조사에 쓴 도구는 입력만 가고 결과는 가지 않는다(조회한 목록을 화면에 쏟지 않는다).
//    고른 제품만 함수(handler.ts productCards)가 findCategory 모양의 결과 파트 하나로 보낸다.
// 6. reasoning 파트는 흐르지 않는다.
// 7. 다음 요청: 화면은 messages(UIMessage[], 마지막은 user)와 context { productId?, topic? } 만 보낸다. 함수
//    (handler.ts sanitizeHistory)는 user 는 text 파트만, assistant 는 확정된 글 하나만 남긴다.
import type { BaseChatModel } from "@langchain/core/language_models/chat_models";
import { AIMessage, AIMessageChunk, HumanMessage, SystemMessage, ToolMessage } from "@langchain/core/messages";
import type { BaseMessage } from "@langchain/core/messages";
import { Annotation, END, MessagesAnnotation, START, StateGraph } from "@langchain/langgraph";
import type { LangGraphRunnableConfig } from "@langchain/langgraph";
import { ToolNode } from "@langchain/langgraph/prebuilt";
import { answerSchema, checkSchema, shape } from "./flow/answer.ts";
import type { Answer, Problem } from "./flow/answer.ts";
import { codeProblems, dropItems, itemsOf, knownProblems, takeRewritten } from "./flow/check.ts";
import { asksOrder, basicsQuery, fallbackRead, isOffTopic, ORDER_CONVENTION, readSchema, routeOf } from "./flow/read.ts";
import type { Read } from "./flow/read.ts";
import { avoidIn, evidenceText, productCard, productRows, reasonFromRow, renderText, sourceLinks } from "./flow/render.ts";
import {
  ABOUT_TEXT,
  AGENT_PROMPT,
  ANSWER_PROMPT,
  CHECK_PROMPT,
  DERM_TEXTS,
  NEXT_QUESTION,
  NO_KEY_TEXT,
  OTHER_TEXT,
  READ_PROMPT,
  todayLine,
  UNKNOWN_TEXT,
  wrapData,
} from "./prompts.ts";
import { helloKind, safetyReason } from "./router.ts";
import { checkIngredients, inciListOf, lookupBasics, makeTools } from "./tools.ts";
import type { ToolCtx } from "./tools.ts";
import { logError } from "./lib/log.ts";
import { invokeStructured, isFormatError, skipCache } from "./lib/structured.ts";

/** 도구를 부르는 번수 상한(모델 ⇄ 도구 반복). 넘으면 모은 것으로 답한다 */
export const MAX_TOOL_ROUNDS = 2;
/** 가장 긴 길: read, (agent, tools) 3번, answer, check, answer, check, render, attach = 13단계 */
export const RECURSION_LIMIT = 16;
/** 모델에 보내는 대화: 앞 5턴과 이번 질문 */
export const HISTORY_MESSAGES = 11;

export interface GraphDeps {
  /** 도구 호출·답 쓰기. 없으면(키 없음) 안전 안내·인사만 돈다 */
  model?: BaseChatModel;
  /** 읽기·확인(온도 0) */
  checker?: BaseChatModel;
  ctx: ToolCtx;
}

export const GraphState = Annotation.Root({
  ...MessagesAnnotation.spec,
  /** read 단계가 뽑은 것(노드 이름과 상태 이름은 겹칠 수 없다) */
  reading: Annotation<Read | undefined>(),
  /** 코드가 미리 넣은 조회와 도구 결과(JSON 글) */
  toolResults: Annotation<string[]>({ reducer: (a, b) => a.concat(b), default: () => [] }),
  rounds: Annotation<number>({ reducer: (_a, b) => b, default: () => 0 }),
  /** answer 단계가 쓴, 칸으로 된 답 */
  draft: Annotation<Answer | undefined>(),
  /** 확인에 걸린 항목. 비면 통과 */
  problems: Annotation<Problem[]>({ reducer: (_a, b) => b, default: () => [] }),
  /** 걸린 항목을 이미 한 번 다시 썼다 */
  redone: Annotation<boolean>({ reducer: (_a, b) => b, default: () => false }),
  dropped: Annotation<string[]>({ reducer: (_a, b) => b, default: () => [] }),
});
type S = typeof GraphState.State;
type Cfg = LangGraphRunnableConfig;

export const textOf = (m: BaseMessage): string =>
  typeof m.content === "string"
    ? m.content
    : m.content.map((p) => ("text" in p && typeof p.text === "string" ? p.text : "")).join("");

const questionAt = (messages: BaseMessage[]): number => messages.findLastIndex((m) => m.getType() === "human");
const questionOf = (messages: BaseMessage[]): string => {
  const i = questionAt(messages);
  return i < 0 ? "" : textOf(messages[i]);
};

/** 붙여 넣은 글로 보이나: 줄 20개 이상이거나 전성분 목록. 그러면 data 블록으로 감싼다 */
const looksPasted = (text: string): boolean => text.split(/\r?\n/).length >= 20 || inciListOf(text) !== null;

/** 모델에 보낼 대화: 화면 맥락(system) + 앞 대화와 이번 질문 */
function talk(messages: BaseMessage[]): BaseMessage[] {
  const system = messages.filter((m) => m.getType() === "system");
  const turns = messages.slice(0, questionAt(messages) + 1).filter((m) => m.getType() !== "system").slice(-HISTORY_MESSAGES);
  return [
    ...system,
    ...turns.map((m) =>
      m.getType() === "human" && looksPasted(textOf(m))
        ? new HumanMessage({ content: `사용자가 붙여 넣은 글이다.\n${wrapData("붙여 넣은 글", textOf(m))}`, id: m.id })
        : m
    ),
  ];
}

/** 이번 질문에서 부른 도구와 결과(짝을 그대로). 결과는 data 블록으로 감싼다 */
function toolTurns(messages: BaseMessage[]): BaseMessage[] {
  return messages.slice(questionAt(messages) + 1).map((m) => {
    if (m.getType() !== "tool") return m;
    const t = m as ToolMessage;
    return new ToolMessage({ content: wrapData(`도구 결과: ${t.name}`, textOf(t)), tool_call_id: t.tool_call_id, name: t.name, id: t.id });
  });
}

const readBlock = (r: Read) => wrapData("읽은 것", JSON.stringify(r));
const fixed = (content: string) => ({ messages: [new AIMessageChunk({ content, id: `fixed-${crypto.randomUUID()}` })] });
const progress = (config: Cfg, route: string, layer: number) =>
  config.writer?.({ type: "progress", data: { step: "classify", route, layer } });

/**
 * 모델을 부르고 답에 id 를 보장한다. LangGraph messages 스트림은 id 없는 청크에 `run-<runId>` 를 붙이므로
 * runId 를 정해 넘기면 화면 파트 id 와 상태의 메시지 id 가 같아진다
 */
async function invokeWithId(
  // deno-lint-ignore no-explicit-any
  runnable: { invoke: (input: BaseMessage[], config: any) => Promise<any> },
  input: BaseMessage[],
  config: Cfg,
): Promise<AIMessage> {
  const runId = crypto.randomUUID();
  const out = await runnable.invoke(input, { ...config, runId }) as AIMessage;
  return out.id ? out : new AIMessage({ content: out.content, tool_calls: out.tool_calls, id: `run-${runId}` });
}

export function buildGraph(deps: GraphDeps) {
  const { ctx } = deps;
  /** 이 요청에서 이미 부른 도구(이름 + 인자). 그래프는 요청마다 새로 만든다 */
  const seen = new Set<string>();
  /** 구조화 출력 모델. 그 JSON 은 화면 스트림에 내지 않는다 */
  const structured = (model: BaseChatModel, schema: Parameters<BaseChatModel["withStructuredOutput"]>[0]) =>
    model.withStructuredOutput(schema).withConfig({ tags: ["nostream"] });

  /** 1. 모델을 부르기 전에 코드가 가르는 것 */
  function start(s: S): "derm" | "hello" | "read" {
    const q = questionOf(s.messages);
    if (safetyReason(q)) return "derm";
    return helloKind(q) || !deps.model ? "hello" : "read";
  }

  function derm(s: S, config: Cfg) {
    progress(config, "derm", 1);
    return fixed(DERM_TEXTS[safetyReason(questionOf(s.messages))!]);
  }

  function hello(s: S, config: Cfg) {
    const kind = helloKind(questionOf(s.messages));
    if (!kind && !s.reading) return fixed(NO_KEY_TEXT);
    if (!s.reading) progress(config, "other", 1);
    return fixed(kind === "about" ? ABOUT_TEXT : OTHER_TEXT);
  }

  /** 2. 글에서 상황과 물은 것을 뽑는다. 코드가 꼭 챙기는 조회(붙여 넣은 전성분, 바르는 법)도 여기서 넣는다 */
  async function read(s: S, config: Cfg) {
    const q = questionOf(s.messages);
    let r: Read;
    try {
      r = await invokeStructured<Read>(structured(deps.checker!, readSchema), [new SystemMessage(READ_PROMPT), ...talk(s.messages)], config);
    } catch (e) {
      if (!isFormatError(e)) throw e;
      logError("read_format_error", e);
      r = fallbackRead(q);
    }
    if (isOffTopic(r)) {
      progress(config, "other", 3);
      return { reading: r };
    }
    progress(config, routeOf(r), 3);
    const found: string[] = [];
    const pasted = inciListOf(q);
    if (pasted) {
      config.writer?.({ type: "progress", data: { tool: "checkIngredients" } });
      found.push(JSON.stringify({ checkIngredients: checkIngredients(ctx, { text: pasted }) }));
    }
    const basics = lookupBasics(ctx, { query: basicsQuery(r) });
    if (basics.basics.length) found.push(JSON.stringify(basics));
    if (asksOrder(r)) found.push(JSON.stringify({ convention: ORDER_CONVENTION }));
    return { reading: r, toolResults: found };
  }

  /** 3. 모델이 필요한 도구를 고른다. 첫 번은 반드시 부른다(생각을 끈 모델은 도구 없이 끝내려 한다) */
  async function agent(s: S, config: Cfg) {
    const bound = deps.model!.bindTools!(makeTools(ctx), s.rounds === 0 ? { tool_choice: "required" } : undefined);
    const out = await invokeWithId(bound, [
      new SystemMessage(`${AGENT_PROMPT}\n${todayLine()}\n\n${readBlock(s.reading!)}\n${wrapData("미리 찾은 것", evidenceText(s.toolResults))}`),
      ...talk(s.messages),
      ...toolTurns(s.messages),
    ], config);
    // 도구를 안 부른 글(「끝」)은 기록에 넣지 않는다
    return out.tool_calls?.length ? { messages: [out] } : {};
  }

  async function tools(s: S, config: Cfg) {
    // 도구 안의 진행 상황(ctx.writer)이 그래프의 custom 스트림으로 가게 이번 실행의 writer 를 묶는다
    const node = new ToolNode(makeTools({ ...ctx, writer: config.writer, seen }));
    const out = await node.invoke({ messages: s.messages }, config) as { messages: ToolMessage[] };
    return { messages: out.messages, toolResults: out.messages.map(textOf), rounds: s.rounds + 1 };
  }

  const hasRules = (s: S) => ctx.rules.size > 0 || s.reading!.constraints.avoid.length > 0;

  /** 4. 칸으로 된 답. 확인에 걸려 돌아왔으면 걸린 칸만 바꾼다 */
  async function answer(s: S, config: Cfg) {
    const rules = hasRules(s) ? "" : "\n이 사용자는 켠 기준이 없다. 제품은 안전 규칙만 확인한 것이다.";
    const input: BaseMessage[] = [
      new SystemMessage(
        `${ANSWER_PROMPT}\n${todayLine()}${rules}\n\n${readBlock(s.reading!)}\n${wrapData("자료", evidenceText(s.toolResults))}`,
      ),
      ...talk(s.messages),
    ];
    if (s.problems.length) {
      input.push(
        new HumanMessage(
          [
            `방금 쓴 답이다.\n${wrapData("방금 쓴 답", JSON.stringify(s.draft))}`,
            `아래 항목만 고쳐 같은 형식으로 다시 써 주세요(answer1 은 answers 의 첫 번째).`,
            ...s.problems.map((p) => `- ${p.item}: ${p.reason}`),
          ].join("\n"),
        ),
      );
    }
    const out = await invokeStructured<Answer>(structured(deps.model!, answerSchema), input, config);
    const shaped = shape(out, s.reading!, productRows(s.toolResults), UNKNOWN_TEXT);
    if (s.problems.length) return { draft: takeRewritten(s.draft!, shaped, s.problems), redone: true };
    return { draft: shaped };
  }

  /** 5. 근거 확인: 코드 검사 + 확인 모델. 다시 쓴 뒤에는 다시 쓴 칸만 본다 */
  async function check(s: S, config: Cfg) {
    const target = new Set(s.problems.map((p) => p.item));
    const items = itemsOf(s.draft!).filter((x) => !s.redone || target.has(x.item));
    const evidence = evidenceText(s.toolResults);
    const users = s.messages.filter((m) => m.getType() === "human").map(textOf).join("\n");
    const byCode = codeProblems(s.draft!, { pool: `${s.toolResults.join("\n")}\n${users}`, hasRules: hasRules(s) });
    let byModel: Problem[] = [];
    try {
      const r = await invokeStructured<{ problems?: Problem[] }>(structured(deps.checker!, checkSchema), [
        new SystemMessage(CHECK_PROMPT),
        new HumanMessage(
          [
            wrapData("사용자 글", users),
            wrapData("답 항목", items.map((x) => `[${x.item}] ${x.text}`).join("\n")),
            wrapData("자료", evidence),
          ].join("\n"),
        ),
      ], config);
      byModel = r.problems ?? [];
    } catch (e) {
      // 확인 모델이 형식을 못 지키면 코드 검사만으로 간다(답 전체를 버리지 않는다)
      if (!isFormatError(e)) throw e;
      logError("check_format_error", e);
    }
    const problems = knownProblems([...byCode, ...byModel], items);
    if (!problems.length) return { problems };
    skipCache(config);
    if (!s.redone) return { problems };
    const rows = productRows(s.toolResults);
    const out = dropItems(s.draft!, problems, s.reading!, UNKNOWN_TEXT, (id) => reasonFromRow(rows.get(id)));
    return { draft: out.answer, dropped: out.dropped, problems: [] };
  }

  /** 6. 확인을 마친 답을 글로 조립한다. 모델을 부르지 않는다 */
  function render(s: S) {
    const content = renderText(s.draft!, s.reading!, productRows(s.toolResults), sourceLinks(s.toolResults));
    return { messages: [new AIMessageChunk({ content, id: `answer-${crypto.randomUUID()}` })] };
  }

  /** 글 뒤에 붙는 것: 통과 표시, 고른 제품 카드, 이어서 할 일 버튼. 글보다 뒤에 가야 해서 따로 둔 단계 */
  function attach(s: S, config: Cfg) {
    const draftId = s.messages.at(-1)!.id!;
    config.writer?.({
      type: "ground",
      id: `ground-${draftId}`,
      data: { draftId, pass: true, unsupported: [], ...(s.dropped.length ? { scrubbed: s.dropped } : {}) },
    });
    const a = s.draft!;
    if (a.products.length) {
      config.writer?.({ type: "cards", data: productCard(a, productRows(s.toolResults), avoidIn(s.toolResults)) });
    }
    if (a.next.length) {
      config.writer?.({ type: "ask", id: `ask-${s.messages.length}`, data: { question: NEXT_QUESTION, options: a.next } });
    }
    return {};
  }

  return new StateGraph(GraphState)
    .addNode("derm", derm)
    .addNode("hello", hello)
    .addNode("read", read)
    .addNode("agent", agent)
    .addNode("tools", tools)
    .addNode("answer", answer)
    .addNode("check", check)
    .addNode("render", render)
    .addNode("attach", attach)
    .addConditionalEdges(START, start, ["derm", "hello", "read"])
    .addEdge("derm", END)
    .addEdge("hello", END)
    .addConditionalEdges("read", (s: S) => (isOffTopic(s.reading!) ? "hello" : "agent"), ["hello", "agent"])
    .addConditionalEdges(
      "agent",
      (s: S) => ((s.messages.at(-1) as AIMessage).tool_calls?.length ? "tools" : "answer"),
      ["tools", "answer"],
    )
    .addConditionalEdges("tools", (s: S) => (s.rounds < MAX_TOOL_ROUNDS ? "agent" : "answer"), ["agent", "answer"])
    .addEdge("answer", "check")
    .addConditionalEdges("check", (s: S) => (s.problems.length ? "answer" : "render"), ["answer", "render"])
    .addEdge("render", "attach")
    .addEdge("attach", END)
    .compile()
    .withConfig({ recursionLimit: RECURSION_LIMIT });
}
