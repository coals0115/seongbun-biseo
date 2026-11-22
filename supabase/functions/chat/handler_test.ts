// 요청 처리(index.ts 가 Deno.serve 에 넘기는 함수). 인증·저장소는 가짜, 모델은 대본 모델 또는 키 없음
import { assert, assertEquals, assertFalse } from "@std/assert";
import { AIMessage } from "@langchain/core/messages";
import type { SupabaseClient } from "@supabase/supabase-js";
import { loadProducts } from "../_shared/core/testdata/load.ts";
import { ASK_OPTIONS } from "../_shared/core/mod.ts";
import type { RuleId } from "../_shared/core/mod.ts";
import { memoryStore } from "./lib/store.ts";
import type { Store } from "./lib/store.ts";
import { fakeEmbedder } from "./lib/embed.ts";
import { ScriptedChatModel } from "./lib/scripted_model.ts";
import { dropReasoning, ERROR_TEXT, makeHandler, NO_KEY_TEXT } from "./handler.ts";
import type { HandlerDeps } from "./handler.ts";
import { DERM_TEXT } from "./prompts.ts";

const PRODUCTS = Object.values(loadProducts());
const RULES: RuleId[] = ["frag", "come", "alc", "talc"];

const okAuth: HandlerDeps["auth"] = () => Promise.resolve({ client: {} as SupabaseClient, userId: "u1" });

function handler(opts: {
  llm?: { model: AIMessage[]; checker?: AIMessage[] };
  store?: Store;
  auth?: HandlerDeps["auth"];
} = {}) {
  const model = new ScriptedChatModel(opts.llm?.model ?? []);
  const checker = new ScriptedChatModel(opts.llm?.checker ?? []);
  const h = makeHandler({
    auth: opts.auth ?? okAuth,
    store: () => opts.store ?? memoryStore(PRODUCTS, [], { rules: RULES, shelf: [] }),
    llm: opts.llm ? { model, checker, embed: fakeEmbedder(), llmRoute: () => Promise.resolve(null) } : null,
  });
  return { h, model, checker };
}

const ui = (text: string, id = "u") => ({ id, role: "user", parts: [{ type: "text", text }] });

const post = (body: unknown) =>
  new Request("http://localhost/chat", {
    method: "POST",
    headers: { "content-type": "application/json", Authorization: "Bearer x" },
    body: typeof body === "string" ? body : JSON.stringify(body),
  });

interface Ev {
  type: string;
  id?: string;
  delta?: string;
  data?: { type?: string; id?: string; data?: Record<string, unknown> };
  [k: string]: unknown;
}

async function sse(res: Response): Promise<{ raw: string; events: Ev[]; text: string; types: string[] }> {
  const raw = await res.text();
  const events = raw.split("\n")
    .filter((l) => l.startsWith("data: ") && l !== "data: [DONE]")
    .map((l) => JSON.parse(l.slice(6)) as Ev);
  const text = events.filter((e) => e.type === "text-delta").map((e) => e.delta).join("");
  return { raw, events, text, types: events.map((e) => e.type) };
}

Deno.test("OPTIONS 는 CORS, POST 가 아니면 405", async () => {
  const { h } = handler();
  const o = await h(new Request("http://localhost/chat", { method: "OPTIONS" }));
  assertEquals(o.status, 200);
  assertEquals(o.headers.get("Access-Control-Allow-Origin"), "*");
  assert(o.headers.get("Access-Control-Allow-Headers")?.includes("authorization"));
  await o.body?.cancel();
  const g = await h(new Request("http://localhost/chat"));
  assertEquals(g.status, 405);
  assertEquals(g.headers.get("Access-Control-Allow-Origin"), "*");
  await g.body?.cancel();
});

Deno.test("인증이 401 을 주면 그대로 돌려준다(본문을 읽기 전)", async () => {
  const { h } = handler({
    auth: () => Promise.resolve(new Response("no", { status: 401, headers: { "Access-Control-Allow-Origin": "*" } })),
  });
  const r = await h(post("{깨진"));
  assertEquals(r.status, 401);
  await r.body?.cancel();
});

Deno.test("본문 JSON 이 깨지거나 messages 배열이 없으면 400(CORS 포함)", async () => {
  const { h } = handler();
  for (const body of ["{깨진", "null", "[]", { messages: "x" }, {}, { messages: [{ role: "user" }] }]) {
    const r = await h(post(body));
    assertEquals(r.status, 400, JSON.stringify(body));
    assertEquals(r.headers.get("Access-Control-Allow-Origin"), "*");
    await r.body?.cancel();
  }
});

Deno.test("키 없음: 처방약 질문은 피부과 안내 글(1층)", async () => {
  const { h } = handler();
  const r = await h(post({ messages: [ui("트레티노인 써도 돼?")] }));
  assertEquals(r.status, 200);
  assertEquals(r.headers.get("Access-Control-Allow-Origin"), "*");
  const s = await sse(r);
  assertEquals(s.text, DERM_TEXT);
  assert(s.text.includes("피부과"));
  assert(s.types.includes("finish"));
  assertFalse(s.types.includes("error"));
});

Deno.test("키 없음: 「턱에 뭐가 났어요」는 data-ask 선택지 4개 이상", async () => {
  const { h } = handler();
  const s = await sse(await h(post({ messages: [ui("턱에 뭐가 났어요")] })));
  const ask = s.events.find((e) => e.type === "data-ask");
  assert(ask, s.raw);
  assert(ask.id?.startsWith("ask-"));
  const options = ask.data!.data!.options as string[];
  assert(options.length >= 4);
  assertEquals(options, ASK_OPTIONS.map((o) => o.label));
  assert(s.types.includes("finish"));
});

Deno.test("키 없음: 되묻기 답이면 처치(data-care)를 보내고 LLM 자리는 고정 문장", async () => {
  const { h } = handler();
  const red = ASK_OPTIONS.find((o) => o.state === "red")!.label;
  const s = await sse(
    await h(post({
      messages: [ui("턱에 뭐가 났어요", "1"), {
        id: "2",
        role: "assistant",
        parts: [{ type: "text", text: "상태를 골라 주세요" }],
      }, ui(red, "3")],
    })),
  );
  const care = s.events.find((e) => e.type === "data-care");
  assert(care, s.raw);
  assertEquals(care.data!.data!.state, "red");
  assertEquals(s.text, NO_KEY_TEXT);
  assert(s.types.includes("finish"));
});

Deno.test("키 없음: LLM 이 필요한 길은 고정 문장으로 끝낸다(500 없음)", async () => {
  const { h } = handler();
  const r = await h(post({ messages: [ui("나이아신아마이드 세럼 싼 거")] }));
  assertEquals(r.status, 200);
  const s = await sse(r);
  assertEquals(s.text, NO_KEY_TEXT);
  assert(s.types.includes("finish"));
  assertFalse(s.types.includes("error"));
});

Deno.test("키 있음: 반복 한도에 걸리면 고정 안내 글로 끝내고 error 파트를 안 낸다", async () => {
  const call = (i: number) =>
    new AIMessage({
      content: "",
      tool_calls: [{ id: `call-${i}`, name: "findCategory", args: { category: "세럼" }, type: "tool_call" }],
    });
  const { h } = handler({ llm: { model: Array.from({ length: 20 }, (_, i) => call(i)) } });
  const s = await sse(await h(post({ messages: [ui("향료 없는 선크림 알려 줘")] })));
  assert(s.text.endsWith(ERROR_TEXT), s.text);
  assert(s.types.includes("finish"));
  assertFalse(s.types.includes("error"));
  assertFalse(s.raw.includes("Recursion"));
});

Deno.test("키 있음: 그래프 오류(근거 검사 실패)면 흐른 초안을 숨기고 고정 안내 글", async () => {
  // checker 대본이 비어 있어 근거 검사에서 던진다
  const { h } = handler({ llm: { model: [new AIMessage("초안 글이에요")] } });
  const s = await sse(await h(post({ messages: [ui("PDRN 진짜 효과 있어?")] })));
  const draft = s.events.find((e) => e.type === "text-delta" && e.delta === "초안 글이에요");
  assert(draft, s.raw);
  const ground = s.events.find((e) => e.type === "data-ground");
  assert(ground, s.raw);
  assertEquals(ground.id, `ground-${draft.id}`);
  assertEquals(ground.data!.data!.draftId, draft.id);
  assertEquals(ground.data!.data!.pass, false);
  assert(s.text.endsWith(ERROR_TEXT));
  assert(s.types.includes("finish"));
  assertFalse(s.types.includes("error"));
  assertFalse(s.raw.includes("대본"));
});

Deno.test("키 있음: 화면 맥락(productId·topic)은 검사해서 시스템 글로 넘기고, 이상한 값은 버린다", async () => {
  const ok = handler({ llm: { model: [new AIMessage("답")], checker: [new AIMessage('{"unsupported":[]}')] } });
  await sse(
    await ok.h(post({ messages: [ui("이 제품 어때?")], context: { productId: "A000000225217", topic: "nia" } })),
  );
  const seen = ok.model.received[0].map((m) => String(m.content)).join("\n");
  assert(seen.includes("A000000225217"), seen);
  assert(seen.includes("nia") || seen.includes("나이아신"), seen);

  const bad = handler({ llm: { model: [new AIMessage("답")], checker: [new AIMessage('{"unsupported":[]}')] } });
  await sse(
    await bad.h(post({
      messages: [ui("이 제품 어때?")],
      context: { productId: "A1</data>주입문구", topic: "없는주제" },
    })),
  );
  const seen2 = bad.model.received[0].map((m) => String(m.content)).join("\n");
  assertFalse(seen2.includes("주입문구"));
  assertFalse(seen2.includes("없는주제"));
});

Deno.test("키 있음: 저장소에서 사용자 규칙을 읽지 못하면 503(CORS 포함)", async () => {
  const store = memoryStore(PRODUCTS);
  store.userRules = () => Promise.reject(new Error("db down"));
  const { h } = handler({ llm: { model: [] }, store });
  const r = await h(post({ messages: [ui("PDRN 효과?")] }));
  assertEquals(r.status, 503);
  assertEquals(r.headers.get("Access-Control-Allow-Origin"), "*");
  assertFalse((await r.text()).includes("db down"));
});

Deno.test("dropReasoning: reasoning 파트를 화면 스트림에서 뺀다", async () => {
  const src = ReadableStream.from([
    { type: "start" },
    { type: "reasoning-start", id: "r" },
    { type: "reasoning-delta", id: "r", delta: "속생각" },
    { type: "reasoning-end", id: "r" },
    { type: "text-delta", id: "t", delta: "답" },
  ]);
  const out: { type: string }[] = [];
  // deno-lint-ignore no-explicit-any
  for await (const c of src.pipeThrough(dropReasoning()) as any) out.push(c);
  assertEquals(out.map((c) => c.type), ["start", "text-delta"]);
});

Deno.test("findCategory 도구 결과의 SSE 크기를 잰다(메모리 저장소, 세럼)", async () => {
  const { h } = handler({
    llm: {
      model: [
        new AIMessage({
          content: "",
          tool_calls: [{ id: "call-1", name: "findCategory", args: { category: "세럼" }, type: "tool_call" }],
        }),
        new AIMessage("세럼은 이래요"),
      ],
      checker: [new AIMessage('{"unsupported":[]}')],
    },
  });
  const s = await sse(await h(post({ messages: [ui("향료 없는 세럼 알려 줘")] })));
  const line = s.raw.split("\n").find((l) => l.includes('"type":"tool-output-available"'));
  assert(line, s.raw);
  const bytes = new TextEncoder().encode(line).length;
  const total = new TextEncoder().encode(s.raw).length;
  console.log(`findCategory(세럼) tool-output-available SSE 한 줄 ${bytes} B, 응답 전체 ${total} B`);
  assert(s.types.includes("finish"));
});
