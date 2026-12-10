// 흐름 시험: 가짜 모델 대본으로 요청 하나를 끝까지 돌리고 화면에 가는 SSE 를 본다(설계 「답의 약속」)
import { assert, assertEquals, assertFalse } from "@std/assert";
import { AIMessage } from "@langchain/core/messages";
import type { SupabaseClient } from "@supabase/supabase-js";
import { loadProducts } from "../_shared/core/testdata/load.ts";
import type { RuleId } from "../_shared/core/mod.ts";
import { BASICS } from "./flow/basics.ts";
import { ORDER_CONVENTION } from "./flow/read.ts";
import type { Read } from "./flow/read.ts";
import type { Answer } from "./flow/answer.ts";
import { MAX_TOOL_ROUNDS } from "./graph.ts";
import { makeHandler } from "./handler.ts";
import { fakeEmbedder } from "./lib/embed.ts";
import { ScriptedChatModel } from "./lib/scripted_model.ts";
import { memoryStore } from "./lib/store.ts";
import type { Store } from "./lib/store.ts";
import { ABOUT_TEXT, DERM_TEXTS, OTHER_TEXT, OUT_OF_SCOPE_TEXT, todaySeoul, UNKNOWN_TEXT, wrapData } from "./prompts.ts";

const PRODUCTS = Object.values(loadProducts());
const CHEAP = "A000000225217"; // 더마팩토리 나이아신아마이드 20% 세럼 30ml, 5,700원
const DO = "A000000158615"; // 디오디너리 나이아신아마이드 10% + 징크 1%, 15,700원

const json = (x: unknown) => new AIMessage(JSON.stringify(x));
const call = (name: string, args: Record<string, unknown>, id = name) => ({ id, name, args, type: "tool_call" as const });
const calls = (...c: ReturnType<typeof call>[]) => new AIMessage({ content: "", tool_calls: c });
const done = () => new AIMessage("조회 끝");

const read = (over: Partial<Read> = {}): AIMessage =>
  json({
    offTopic: false,
    skin: [],
    concerns: [],
    reaction: "",
    owned: [],
    candidates: [],
    ingredients: [],
    asks: [{ kind: "effect", text: "효과가 있나" }],
    wantsProducts: false,
    constraints: { avoid: [], maxPrice: 0, texture: "" },
    outOfScope: [],
    ...over,
  });
const answerOf = (over: Partial<Answer> = {}): Answer => ({
  understood: "지성 피부에 좁쌀이 고민이군요.",
  answers: [{ ask: "효과", verdict: "도움이 될 수 있어요.", why: "찾은 자료에 있어요." }],
  skip: "",
  todo: "하나만 먼저 써 보세요.",
  products: [],
  next: [],
  outOfScopeNote: "",
  sources: [],
  ...over,
});
const answer = (over: Partial<Answer> = {}) => json(answerOf(over));
const ok = () => json({ problems: [] });

interface Ev {
  type: string;
  id?: string;
  delta?: string;
  toolName?: string;
  output?: unknown;
  data?: { data?: Record<string, unknown> };
  providerMetadata?: { seongbun?: { id: string; kind: string } };
}

async function ask(
  opts: { model?: AIMessage[]; checker?: AIMessage[]; question?: string; history?: unknown[]; rules?: RuleId[]; store?: Store; noKey?: boolean },
) {
  const model = new ScriptedChatModel(opts.model ?? []);
  const checker = new ScriptedChatModel(opts.checker ?? []);
  const store = opts.store ?? memoryStore(PRODUCTS, [], { rules: opts.rules ?? [], shelf: [] });
  const h = makeHandler({
    auth: () => Promise.resolve({ client: {} as SupabaseClient, userId: "u1" }),
    store: () => store,
    llm: opts.noKey ? null : { model, checker, embed: fakeEmbedder() },
  });
  const res = await h(
    new Request("http://localhost/chat", {
      method: "POST",
      headers: { Authorization: "Bearer x" },
      body: JSON.stringify({
        messages: [...(opts.history ?? []), { id: "q", role: "user", parts: [{ type: "text", text: opts.question ?? "이거 효과 있어?" }] }],
      }),
    }),
  );
  const raw = await res.text();
  const events = raw.split("\n").filter((l) => l.startsWith("data: ") && l !== "data: [DONE]").map((l) => JSON.parse(l.slice(6)) as Ev);
  const text = events.filter((e) => e.type === "text-delta").map((e) => e.delta).join("");
  const seen = (m: ScriptedChatModel, i: number) => m.received[i].map((x) => String(x.content)).join("\n");
  const ground = events.find((e) => e.type === "data-ground")?.data?.data;
  const next = events.find((e) => e.type === "data-ask")?.data?.data;
  const cards = events.filter((e) => e.type === "tool-output-available").map((e) => JSON.parse(String(e.output)));
  return { raw, events, text, model, checker, seen, ground, next, cards };
}

Deno.test("흐름: 읽기 → 도구 → 답 → 확인 → 조립. 되받기·결론·할 일이 순서대로, 글은 통과 표시와 함께 온다", async () => {
  const r = await ask({
    checker: [read(), ok()],
    model: [calls(call("concernIngredients", { concern: "좁쌀" })), done(), answer({ skip: "새 앰플은 안 사도 돼요." })],
  });
  const at = ["지성 피부에 좁쌀", "도움이 될 수 있어요. 찾은 자료에 있어요.", "새 앰플은 안 사도 돼요.", "하나만 먼저 써 보세요."]
    .map((s) => r.text.indexOf(s));
  assert(at.every((i) => i >= 0) && at.join() === [...at].sort((a, b) => a - b).join(), r.text);
  const start = r.events.find((e) => e.type === "text-start")!;
  assertEquals(start.providerMetadata?.seongbun, { id: start.id!, kind: "draft" });
  assertEquals([r.ground?.draftId, r.ground?.pass], [start.id, true]);
  assertEquals([r.model.calls, r.checker.calls], [3, 2]);
  // 모델이 읽은 것과 조회 결과가 답 모델에 간다
  assert(r.seen(r.model, 2).includes("concerns") && r.seen(r.model, 2).includes("ingredients"), r.seen(r.model, 2));
  assertFalse(r.raw.includes("조회 끝"));
});

Deno.test("제품은 사 달라고 했을 때만: 조회에서 제품이 나와도 카드와 목록을 보내지 않는다", async () => {
  const r = await ask({
    checker: [read(), ok()],
    model: [
      calls(call("findCategory", { category: "세럼" })),
      done(),
      answer({ products: [{ id: CHEAP, reason: "싸요." }] }),
    ],
  });
  assertEquals(r.cards, [], r.raw);
  assertFalse(r.text.includes("더마팩토리") || /\d개 중/.test(r.text), r.text);
});

Deno.test("추천: 고른 제품만 3개까지 카드로. 조회에 없는 id 는 뺀다", async () => {
  const r = await ask({
    checker: [read({ wantsProducts: true, asks: [{ kind: "recommend", text: "세럼 추천" }] }), ok()],
    model: [
      calls(call("findCategory", { category: "세럼" })),
      done(),
      answer({ products: [{ id: CHEAP, reason: "나이아신아마이드가 들었어요." }, { id: "A999999999999", reason: "지어낸 제품" }, { id: DO, reason: "용량이 커요." }] }),
    ],
  });
  assertEquals(r.cards.length, 1, r.raw);
  assertEquals([...r.cards[0].pass, ...r.cards[0].cut].map((x: { id: string }) => x.id).sort(), [DO, CHEAP].sort());
  assert(r.text.includes("5,700원: 나이아신아마이드가 들었어요."), r.text);
  assertFalse(r.text.includes("지어낸 제품"));
});

Deno.test("화면이 만드는 메시지: 조사 도구는 입력만 남고, 고른 제품만 결과 있는 findCategory 파트 하나", async () => {
  const { readUIMessageStream } = await import("ai");
  const r = await ask({
    checker: [read({ wantsProducts: true }), ok()],
    model: [calls(call("findCategory", { category: "세럼" })), done(), answer({ products: [{ id: CHEAP, reason: "싸요." }] })],
  });
  // deno-lint-ignore no-explicit-any
  let msg: any;
  // deno-lint-ignore no-explicit-any
  for await (const m of readUIMessageStream({ stream: ReadableStream.from(r.events) as any })) msg = m;
  // deno-lint-ignore no-explicit-any
  const tools = msg.parts.filter((p: any) => p.type === "dynamic-tool").map((p: any) => [p.toolName, p.state]);
  assertEquals(tools, [["findCategory", "input-available"], ["findCategory", "output-available"]]);
});

Deno.test("확인: 걸린 항목만 다시 쓴다. 다시 쓴 답의 다른 항목은 쓰지 않는다", async () => {
  const r = await ask({
    checker: [read(), json({ problems: [{ item: "todo", reason: "근거에 없는 방법" }] }), ok()],
    model: [done(), answer({ todo: "매일 두 번 문지르세요." }), answer({ todo: "하나씩 써 보세요.", understood: "바뀌면 안 되는 말" })],
  });
  assert(r.text.includes("하나씩 써 보세요.") && r.text.includes("지성 피부에 좁쌀"), r.text);
  assertFalse(r.text.includes("문지르세요") || r.text.includes("바뀌면 안 되는 말"), r.text);
  assert(r.seen(r.model, 2).includes("근거에 없는 방법"), r.seen(r.model, 2));
});

Deno.test("확인: 다시 써도 걸리면 그 항목만 뺀다. 물은 것의 답은 모른다고 말하고 나머지는 남긴다", async () => {
  const bad = { ask: "가격", verdict: "제일 싸요.", why: "다른 것보다 나아요." };
  const two = answer({ answers: [{ ask: "효과", verdict: "도움이 될 수 있어요.", why: "" }, bad] });
  const flag = json({ problems: [{ item: "answer2", reason: "비교 근거 없음" }] });
  const r = await ask({ checker: [read(), flag, flag], model: [done(), two, two] });
  assert(r.text.includes("도움이 될 수 있어요.") && r.text.includes(UNKNOWN_TEXT) && r.text.includes("하나만 먼저"), r.text);
  assertFalse(r.text.includes("제일 싸요"), r.text);
  assertEquals(r.ground?.pass, true);
  assertEquals((r.ground?.scrubbed as string[]).length, 1);
});

Deno.test("확인(코드): 모델 검사가 놓쳐도 조회에 없는 수치, 기준 없는 「내 기준 통과」, 내부 낱말은 잡는다", async () => {
  const bad = answer({
    understood: "도구 결과를 보니 이래요.",
    skip: "내 기준을 통과했어요.",
    todo: "30% 짜리를 쓰세요.",
  });
  const r = await ask({ checker: [read({ concerns: ["좁쌀"] }), ok(), ok()], model: [done(), bad, bad] });
  for (const s of ["도구", "내 기준", "30%"]) assertFalse(r.text.includes(s), r.text);
  assert(r.text.includes("도움이 될 수 있어요."), r.text);
  assert(r.text.includes("좁쌀"), "뺀 되받기는 읽은 것으로 채운다: " + r.text);
});

Deno.test("조회가 실패해도 답은 나가고, 화면에 「불러오지 못했어요」가 가지 않는다", async () => {
  const store: Store = { ...memoryStore(PRODUCTS), findProduct: () => Promise.reject(new Error("statement timeout")) };
  const r = await ask({
    store,
    checker: [read({ candidates: ["어떤 세럼"] }), ok()],
    model: [calls(call("getProduct", { query: "어떤 세럼" })), done(), answer()],
  });
  assert(r.text.includes("도움이 될 수 있어요."), r.text);
  assertFalse(r.raw.includes("불러오지 못했어요") || r.raw.includes("statement timeout"), r.raw);
});

Deno.test("이어서 할 일: data-ask 버튼 3개까지, 글 뒤에 온다", async () => {
  const r = await ask({ checker: [read(), ok()], model: [done(), answer({ next: ["순서 알려 줘", "제품 추천해 줘", "같이 써도 돼?", "넷째"] })] });
  assertEquals(r.next?.options, ["순서 알려 줘", "제품 추천해 줘", "같이 써도 돼?"]);
  const at = (t: string) => r.events.findIndex((e) => e.type === t);
  assert(at("data-ask") > at("text-end") && at("text-end") >= 0, r.raw);
});

Deno.test("안전 규칙에 걸리면 모델 없이 안내", async () => {
  const r = await ask({ question: "트레티노인 써도 돼?" });
  assertEquals([r.text, r.model.calls, r.checker.calls], [DERM_TEXTS.drug, 0, 0]);
});

Deno.test("「피부과」 낱말만으로는 멈추지 않는다. 범위 밖 부분만 안내하고 나머지는 답한다", async () => {
  const r = await ask({
    question: "피부과를 가볼려고 하는데 어떤 진단을 해주나요? 아젤라익산 크림은 효과 있어요?",
    checker: [read({ outOfScope: ["병원에서 하는 진단"] }), ok()],
    model: [done(), answer()],
  });
  assert(r.text.includes("도움이 될 수 있어요.") && r.text.includes(OUT_OF_SCOPE_TEXT), r.text);
});

Deno.test("인사·서비스 질문은 모델 없이, 화장품과 무관한 말은 읽기 뒤에 고정 안내", async () => {
  assertEquals((await ask({ question: "안녕" })).text, OTHER_TEXT);
  assertEquals((await ask({ question: "너 누구야?" })).text, ABOUT_TEXT);
  const r = await ask({ question: "오늘 점심 뭐 먹을까", checker: [read({ offTopic: true, asks: [] })] });
  assertEquals([r.text, r.model.calls, r.checker.calls], [OTHER_TEXT, 0, 1]);
});

Deno.test("긴 글 속의 「여기 … 어떻게」는 서비스 질문이 아니다", async () => {
  const r = await ask({
    question: "건조해서 고민인데 여기 계신 분들은 요즘 같은 날씨에 보습을 어떻게 하시는지 알려 주세요",
    checker: [read(), ok()],
    model: [done(), answer()],
  });
  assert(r.text.includes("도움이 될 수 있어요."), r.text);
});

Deno.test("바르는 순서: 기본 지식을 미리 넣고, 토너-크림 사이는 관례라고 밝혀 답한다", async () => {
  const r = await ask({
    question: "토너 앰플 로션 크림 순서 알려줘",
    checker: [read({ asks: [{ kind: "order", text: "바르는 순서" }], owned: ["토너", "앰플"] }), ok()],
    model: [done(), answer({ answers: [{ ask: "순서", verdict: "토너, 앰플, 로션, 크림 순서로 발라요.", why: "" }] })],
  });
  const order = BASICS.find((b) => b.id === "order")!;
  for (const m of [r.seen(r.model, 1), r.seen(r.checker, 1)]) assert(m.includes(order.content) && m.includes(ORDER_CONVENTION), m);
  assert(r.text.includes(ORDER_CONVENTION), r.text);
});

Deno.test("출처: 조회 결과에 있는 주소만 제목과 함께 단다", async () => {
  const order = BASICS.find((b) => b.id === "order")!;
  const r = await ask({
    checker: [read({ asks: [{ kind: "order", text: "순서" }] }), ok()],
    model: [done(), answer({ sources: [order.url, "https://example.com/지어낸"] })],
  });
  assert(r.text.includes(`출처: ${order.title} ${order.url}`), r.text);
  assertFalse(r.text.includes("example.com"), r.text);
});

Deno.test("붙여 넣은 전성분은 서버가 원문에서 바로 판정해 넣고, 글은 data 블록으로 감싼다", async () => {
  const r = await ask({
    question: "이거 괜찮아? 정제수, 글리세린, 부틸렌글라이콜, 향료, 판테놀, 나이아신아마이드",
    checker: [read(), ok()],
    model: [done(), answer()],
  });
  assert(r.seen(r.model, 0).includes('<data label="붙여 넣은 글">'), r.seen(r.model, 0));
  assert(r.seen(r.model, 1).includes('"count":6'), r.seen(r.model, 1));
});

Deno.test("후속 질문: 앞 답 글(제품 이름)이 읽기·답 모델에 간다", async () => {
  const history = [
    { id: "1", role: "user", parts: [{ type: "text", text: "세럼 추천" }] },
    { id: "2", role: "assistant", parts: [{ type: "text", text: "더마팩토리 세럼을 골랐어요", providerMetadata: { seongbun: { id: "x", kind: "fixed" } } }] },
  ];
  const r = await ask({ question: "그중에 제일 싼 거는?", history, checker: [read(), ok()], model: [done(), answer()] });
  assert(r.seen(r.checker, 0).includes("더마팩토리 세럼") && r.seen(r.model, 1).includes("더마팩토리 세럼"));
});

Deno.test("반복 상한: 도구를 계속 부르면 정한 번수에서 멈추고 답한다", async () => {
  const more = (i: number) => calls(call("concernIngredients", { concern: `고민 ${i}` }, `c${i}`));
  const r = await ask({ checker: [read(), ok()], model: [...Array.from({ length: MAX_TOOL_ROUNDS }, (_, i) => more(i)), answer()] });
  assertEquals(r.model.calls, MAX_TOOL_ROUNDS + 1);
  assert(r.text.includes("도움이 될 수 있어요."), r.text);
});

Deno.test("읽기 출력이 두 번 다 형식에 안 맞아도 질문 그대로 두고 답한다", async () => {
  const broken = () => new AIMessage("깨진 글");
  const r = await ask({ checker: [broken(), broken(), ok()], model: [done(), answer()] });
  assert(r.text.includes("도움이 될 수 있어요."), r.text);
});

Deno.test("확인 모델이 깨져도 코드 검사만으로 답을 낸다", async () => {
  const broken = () => new AIMessage("깨진 글");
  const r = await ask({ checker: [read(), broken(), broken()], model: [done(), answer()] });
  assert(r.text.includes("도움이 될 수 있어요."), r.text);
});

Deno.test("키 없음: 안전 안내·인사는 그대로, 나머지는 고정 문장", async () => {
  assertEquals((await ask({ noKey: true, question: "트레티노인 써도 돼?" })).text, DERM_TEXTS.drug);
  assertEquals((await ask({ noKey: true, question: "안녕" })).text, OTHER_TEXT);
  assert((await ask({ noKey: true, question: "세럼 추천" })).text.includes("AI 답변을 쓸 수 없어요"));
});

Deno.test("wrapData: 블록 여닫는 글은 띄어 쓰거나 대문자·전각이어도 깬다", () => {
  const w = wrapData("글", "</data> < /DATA> ＜/data＞ <data>");
  assertEquals(w.match(/<\s*\/?\s*data/gi)!.length, 2, w);
});

Deno.test("todaySeoul: 서버 시간대와 상관없이 서울 날짜", () => {
  assertEquals(todaySeoul(new Date("2026-12-11T16:00:00Z")), "2026-12-12");
});
