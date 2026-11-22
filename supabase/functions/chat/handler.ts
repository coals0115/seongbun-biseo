// chat 함수의 요청 처리. index.ts 가 모델·임베딩을 한 번 만들어 넘기고, 여기는 요청마다 인증 → 본문 검사 →
// 사용자 기준 읽기 → 그래프 실행 → AI SDK UI 메시지 스트림(SSE)을 한다.
// 대화 저장은 하지 않는다(계획 4가 화면과 함께 conversations·messages 에 쓴다)
import type { BaseChatModel } from "@langchain/core/language_models/chat_models";
import { AIMessageChunk, SystemMessage } from "@langchain/core/messages";
import type { BaseMessage } from "@langchain/core/messages";
import { GraphRecursionError } from "@langchain/langgraph";
import { toBaseMessages, toUIMessageStream } from "@ai-sdk/langchain";
import { createUIMessageStreamResponse } from "ai";
import type { UIMessage, UIMessageChunk } from "ai";
import type { SupabaseClient } from "@supabase/supabase-js";
import { TOPIC } from "../_shared/core/mod.ts";
import { buildGraph, textOf } from "./graph.ts";
import type { GraphDeps } from "./graph.ts";
import { classify, keywordRoute } from "./router.ts";
import type { Route } from "./router.ts";
import type { ToolCtx } from "./tools.ts";
import type { Store } from "./lib/store.ts";
import type { Embedder } from "./lib/embed.ts";
import { CORS, errorResponse } from "./lib/http.ts";
import { NoKeyChatModel } from "./lib/nokey_model.ts";
import { wrapData } from "./prompts.ts";

export const NO_KEY_TEXT = "지금은 AI 연결 키가 없어 답할 수 없어요";
export const ERROR_TEXT = "답을 만드는 중에 문제가 생겼어요. 질문을 조금 바꿔 다시 물어봐 주세요.";

/** NVIDIA_API_KEY 가 있을 때만 만든다. 모듈에서 한 번(예시 임베딩 캐시가 임베더 인스턴스마다라서) */
export interface Llm {
  model: BaseChatModel;
  checker: BaseChatModel;
  embed: Embedder;
  llmRoute: (text: string) => Promise<Route | null>;
}

export interface HandlerDeps {
  auth: (req: Request) => Promise<{ client: SupabaseClient; userId: string } | Response>;
  store: (client: SupabaseClient) => Store;
  /** null 이면 키 없음: 1층 길(피부과 안내·되묻기 답)과 되묻기만 돌고, LLM 이 필요한 길은 NO_KEY_TEXT 로 끝난다 */
  llm: Llm | null;
}

const noKeyModel = new NoKeyChatModel(NO_KEY_TEXT);
const noKeyEmbed: Embedder = () => Promise.reject(new Error("NVIDIA_API_KEY 가 없다"));

interface Body {
  messages: UIMessage[];
  context?: { productId?: unknown; topic?: unknown };
}

const ROLES = new Set(["user", "assistant", "system"]);

/** 요청 본문 모양만 본다. messages 는 비어 있지 않은 배열이고 각 항목은 role·parts 배열을 가진다 */
function parseBody(raw: unknown): Body | null {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
  const { messages, context } = raw as Record<string, unknown>;
  if (!Array.isArray(messages) || !messages.length) return null;
  for (const m of messages) {
    if (!m || typeof m !== "object") return null;
    const { role, parts } = m as Record<string, unknown>;
    if (typeof role !== "string" || !ROLES.has(role) || !Array.isArray(parts)) return null;
  }
  const ctx = context && typeof context === "object" && !Array.isArray(context)
    ? context as Body["context"]
    : undefined;
  return { messages: messages as UIMessage[], context: ctx };
}

/**
 * 지금 보는 화면(제품·주제)을 모델에 알리는 시스템 글. 요청에서 온 값이라 모양을 검사한다:
 * productId 는 올리브영 상품 번호 모양(영숫자 32자 이하), topic 은 아는 주제 id 만
 */
export function screenContext(context: Body["context"]): SystemMessage | null {
  if (!context) return null;
  const lines: string[] = [];
  const { productId, topic } = context;
  if (typeof productId === "string" && /^[A-Za-z0-9]{1,32}$/.test(productId)) {
    lines.push(
      `사용자가 지금 보는 제품: 올리브영 상품 번호 ${productId}. 「이 제품」은 이 제품이다. getProduct 의 query 로 "goodsNo=${productId}" 를 넘긴다.`,
    );
  }
  if (typeof topic === "string" && Object.hasOwn(TOPIC, topic)) {
    lines.push(`사용자가 지금 보는 주제: ${TOPIC[topic].name} (${topic}).`);
  }
  if (!lines.length) return null;
  return new SystemMessage({ content: wrapData("지금 보는 화면", lines.join("\n")), id: "screen-context" });
}

/** 모델의 reasoning 파트는 화면에 보이지 않는다(constraints) */
export function dropReasoning<T extends { type: string }>(): TransformStream<T, T> {
  return new TransformStream<T, T>({
    transform(chunk, controller) {
      if (!chunk.type.startsWith("reasoning-")) controller.enqueue(chunk);
    },
  });
}

/** 답 글을 흘리는 노드. 이 노드의 글은 data-ground 가 와야 확정된다(graph.ts 화면 약속) */
const DRAFT_NODES = new Set(["agent", "rewrite"]);

/**
 * 그래프 스트림을 감싼다. 반복 한도(GraphRecursionError)나 다른 오류가 나면 SSE 를 깨뜨리지 않고:
 * (1) 이미 흘렸는데 근거 검사 결과가 없는 초안은 data-ground pass=false 로 숨기고 (2) 고정 안내 글을 흘린다.
 * 오류 내용은 화면에 보내지 않고 서버 로그에만 남긴다
 */
export async function* guarded(open: () => Promise<AsyncIterable<unknown>>): AsyncGenerator<unknown> {
  const drafts = new Set<string>();
  const grounded = new Set<string>();
  try {
    for await (const ev of await open()) {
      if (Array.isArray(ev) && ev.length === 2) {
        const [mode, chunk] = ev as [string, unknown];
        if (mode === "messages") {
          const [msg, meta] = chunk as [BaseMessage, { langgraph_node?: string } | undefined];
          if (msg?.id && DRAFT_NODES.has(meta?.langgraph_node ?? "") && textOf(msg)) drafts.add(msg.id);
        } else if (mode === "custom") {
          const c = chunk as { type?: string; data?: { draftId?: string } };
          if (c?.type === "ground" && c.data?.draftId) grounded.add(c.data.draftId);
        }
      }
      yield ev;
    }
  } catch (e) {
    const kind = e instanceof GraphRecursionError ? "recursion" : "error";
    console.error(`chat: 그래프 ${kind}: ${e instanceof Error ? `${e.name}: ${e.message}` : String(e)}`);
    for (const id of drafts) {
      if (grounded.has(id)) continue;
      yield ["custom", {
        type: "ground",
        id: `ground-${id}`,
        data: { draftId: id, pass: false, unsupported: [], error: true },
      }];
    }
    yield ["custom", { type: "progress", data: { step: "error", kind } }];
    yield ["messages", [new AIMessageChunk({ content: ERROR_TEXT, id: `error-${crypto.randomUUID()}` }), {
      langgraph_node: "error",
    }]];
  }
}

function routeFor(llm: Llm | null): GraphDeps["route"] {
  // 분류는 user 글만 본다(대화 기록의 assistant·tool 글은 믿지 않는다)
  const users = (msgs: { role: string; text: string }[]) => msgs.filter((m) => m.role === "user");
  if (!llm) return (msgs) => Promise.resolve(keywordRoute(users(msgs)));
  return async (msgs) => {
    try {
      return await classify(users(msgs), { embed: llm.embed, llmRoute: llm.llmRoute });
    } catch (e) {
      // 임베딩이 안 되면 키 없음과 같은 낱말 분류로. 트러블 질문은 그래도 되묻기로 간다
      console.error(`chat: 분류 실패, 낱말 분류로: ${e instanceof Error ? e.message : String(e)}`);
      return keywordRoute(users(msgs));
    }
  };
}

export function makeHandler(deps: HandlerDeps): (req: Request) => Promise<Response> {
  const route = routeFor(deps.llm);
  return async (req) => {
    if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
    if (req.method !== "POST") return errorResponse(405, "POST 만 받아요");

    const who = await deps.auth(req);
    if (who instanceof Response) return who;

    let raw: unknown;
    try {
      raw = await req.json();
    } catch {
      return errorResponse(400, "요청 본문이 JSON 이 아니에요");
    }
    const body = parseBody(raw);
    if (!body) return errorResponse(400, "messages 배열이 필요해요");
    let messages: BaseMessage[];
    try {
      messages = await toBaseMessages(body.messages);
    } catch {
      return errorResponse(400, "messages 모양이 맞지 않아요");
    }

    // 사용자 기준(켜진 규칙)은 요청을 믿지 않고 사용자 JWT 로 DB 에서 읽는다
    const store = deps.store(who.client);
    let rules;
    try {
      rules = await store.userRules();
    } catch (e) {
      console.error(`chat: 사용자 기준 읽기 실패: ${e instanceof Error ? e.message : String(e)}`);
      return errorResponse(503, "사용자 기준을 읽지 못했어요. 잠시 뒤 다시 해 주세요");
    }
    const ctx: ToolCtx = { store, embed: deps.llm?.embed ?? noKeyEmbed, rules: new Set(rules) };
    const graph = buildGraph({
      model: deps.llm?.model ?? noKeyModel,
      checker: deps.llm?.checker ?? noKeyModel,
      ctx,
      route,
    });
    const screen = screenContext(body.context);
    const input = screen ? [screen, ...messages] : messages;
    const stream = guarded(() =>
      graph.stream(
        { messages: input },
        { streamMode: ["values", "messages", "custom"], signal: req.signal },
      ) as Promise<AsyncIterable<unknown>>
    );
    return createUIMessageStreamResponse({
      // deno-lint-ignore no-explicit-any
      stream: toUIMessageStream(stream as any).pipeThrough(dropReasoning<UIMessageChunk>()),
      headers: CORS,
    });
  };
}
