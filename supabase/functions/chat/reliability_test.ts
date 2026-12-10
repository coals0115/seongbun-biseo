// 12주차 실패 처리: 호출 상한 → 부분 답, 중복 도구 호출 차단, 형식 오류 되먹임, 최근 5턴
import { assert, assertEquals, assertFalse, assertThrows } from "@std/assert";
import { AIMessage, HumanMessage } from "@langchain/core/messages";
import type { BaseMessage } from "@langchain/core/messages";
import type { SupabaseClient } from "@supabase/supabase-js";
import { loadProducts } from "../_shared/core/testdata/load.ts";
import { ERROR_TEXT, makeHandler } from "./handler.ts";
import { BudgetError, CallBudget, LLM_CALL_BUDGET } from "./lib/budget.ts";
import { fakeEmbedder } from "./lib/embed.ts";
import { ScriptedChatModel } from "./lib/scripted_model.ts";
import { memoryStore } from "./lib/store.ts";
import type { Store } from "./lib/store.ts";
import { buildGraph } from "./graph.ts";
import { HISTORY_MESSAGES, runTone } from "./tone/tone.ts";
import { makeTools } from "./tools.ts";
import type { ToolCtx } from "./tools.ts";

const PRODUCTS = Object.values(loadProducts());
const embed = fakeEmbedder();
const [vec] = await embed(["PDRN"], "passage");
const DOCS = [{ id: "D1#0", docId: "D1", kind: "paper", title: "PDRN 연구", url: "https://example.org", content: "PDRN", similarity: 0, vec }];
const store = (): Store => memoryStore(PRODUCTS, DOCS, { rules: [], shelf: [] });
const ctx = (): ToolCtx => ({ store: store(), embed, rules: new Set() });
const json = (x: unknown) => new AIMessage(JSON.stringify(x));
const call = (id: string, name: string, args: Record<string, unknown>) => ({ id, name, args, type: "tool_call" as const });
const calls = (...c: ReturnType<typeof call>[]) => new AIMessage({ content: "", tool_calls: c });

async function ask(model: AIMessage[], checker: AIMessage[], question = "PDRN 진짜 효과 있어?") {
  const m = new ScriptedChatModel(model);
  const c = new ScriptedChatModel(checker);
  const h = makeHandler({
    auth: () => Promise.resolve({ client: {} as SupabaseClient, userId: "u1" }),
    store,
    llm: { model: m, checker: c, embed, llmRoute: () => Promise.resolve(null) },
  });
  const res = await h(
    new Request("http://localhost/chat", {
      method: "POST",
      headers: { Authorization: "Bearer x" },
      body: JSON.stringify({ messages: [{ id: "u", role: "user", parts: [{ type: "text", text: question }] }] }),
    }),
  );
  const raw = await res.text();
  const events = raw.split("\n").filter((l) => l.startsWith("data: ") && l !== "data: [DONE]").map((l) => JSON.parse(l.slice(6)));
  const text = events.filter((e) => e.type === "text-delta").map((e) => e.delta).join("");
  return { raw, events, text, model: m, checker: c };
}

Deno.test("CallBudget: 14번까지, 15번째 직전에 BudgetError", () => {
  const b = new CallBudget();
  for (let i = 0; i < LLM_CALL_BUDGET; i++) b.take("agent");
  assertThrows(() => b.take("agent"), BudgetError);
  assertEquals([LLM_CALL_BUDGET, b.used], [14, 14]);
});

Deno.test("호출 상한: 15번째 모델 호출은 하지 않고, 찾은 출처 제목을 담은 부분 답을 고정 글로 낸다", async () => {
  // 에이전트 1 + 리랭킹 13 = 14번. 다음 에이전트 호출이 15번째
  const many = calls(...Array.from({ length: 13 }, (_, i) => call(`c${i}`, "searchEvidence", { query: `PDRN ${i}` })));
  const r = await ask([many, new AIMessage("나가면 안 되는 답")], Array.from({ length: 13 }, () => json({ ranking: [1] })));
  assertEquals([r.model.calls, r.checker.calls], [1, 13]);
  assert(r.text.includes("여기까지만 확인했어요"), r.text);
  assert(r.text.includes("PDRN 연구"), r.text);
  const start = r.events.find((e) => e.type === "text-start");
  assertEquals(start.providerMetadata.seongbun.kind, "fixed");
  assertFalse(r.raw.includes("나가면 안 되는 답"));
});

Deno.test("그래프 오류도 같은 부분 답(근거 검사가 깨져도 찾은 출처는 보여 준다)", async () => {
  const r = await ask([calls(call("c1", "searchEvidence", { query: "PDRN" })), new AIMessage("초안")], [json({ ranking: [1] })]);
  assert(r.text.includes("PDRN 연구") && r.text.endsWith(ERROR_TEXT), r.text);
  assertFalse(r.raw.includes("초안"));
});

Deno.test("중복 도구 호출: 같은 이름 + 같은 인자(순서 무관)는 실행하지 않고 안내를 돌려준다", async () => {
  let searched = 0;
  const base = ctx();
  const counting: ToolCtx = {
    ...base,
    seen: new Set(),
    store: { ...base.store, products: (f) => (searched++, base.store.products(f)) },
  };
  const tool = () => makeTools(counting).find((t) => t.name === "findCategory")!;
  const first = String(await tool().invoke({ category: "세럼", maxPrice: 90000 }));
  const after = searched;
  const again = String(await tool().invoke({ maxPrice: 90000, category: "세럼" }));
  assertEquals(searched, after);
  assert(again.includes("이미 같은 인자로 호출했어요"), again);
  assertFalse(first.includes("이미 같은 인자"));
  assertFalse(String(await tool().invoke({ category: "토너" })).includes("이미 같은 인자"));
});

Deno.test("중복 도구 호출의 안내는 화면에 도구 결과 카드로 보내지 않는다", async () => {
  const twice = (id: string) => calls(call(id, "findCategory", { category: "세럼" }));
  const r = await ask([twice("c1"), twice("c2"), new AIMessage("골라 봤어요.")], [json({ unsupported: [] })], "향료 없는 세럼 알려 줘");
  const outputs = r.events.filter((e) => e.type === "tool-output-available");
  assertEquals(outputs.map((e) => e.toolCallId), ["c1"], r.raw);
  assert(r.model.received[2].some((m) => String(m.content).includes("이미 같은 인자")));
});

Deno.test("없는 도구는 오류 글이 결과로 모델에 돌아간다", async () => {
  const r = await ask([calls(call("c1", "noSuchTool", {})), new AIMessage("다시 답해요.")], [json({ unsupported: [] })]);
  assert(r.model.received[1].some((m) => m.getType() === "tool" && String(m.content).includes("noSuchTool")), r.raw);
});

Deno.test("구조화 출력이 깨지면 무엇이 틀렸는지 덧붙여 한 번 다시 요청한다(근거 검사)", async () => {
  const r = await ask(
    [calls(call("c1", "findCategory", { category: "세럼" })), new AIMessage("골라 봤어요.")],
    [new AIMessage("JSON 이 아닌 글"), json({ unsupported: [] })],
    "향료 없는 세럼 알려 줘",
  );
  assertEquals(r.checker.calls, 2);
  assert(String(r.checker.received[1].at(-1)!.content).includes("형식"));
  assert(r.text.includes("골라 봤어요."), r.raw);
});

Deno.test("구조화 출력 재요청은 한 번뿐(톤 계획·답·대조도 같다)", async () => {
  const broken = () => new AIMessage("깨진 글");
  const plan = json({ action: "search", query: "누런기", text: "", question: "", options: [] });
  const answer = json({ found: "yes", text: "5%를 써 보세요.", sources: [1], branch: "yellow" });
  const model = new ScriptedChatModel([broken(), answer]);
  const checker = new ScriptedChatModel([broken(), plan, broken(), json({ ok: true, problem: "" })]);
  const out = await runTone({ model, checker, ctx: ctx() }, [new HumanMessage("누런 느낌이야")]);
  assertEquals([out?.action, model.calls, checker.calls], ["answer", 2, 4]);
  const never = new ScriptedChatModel([broken(), broken(), broken()]);
  await runTone({ model, checker: never, ctx: ctx() }, [new HumanMessage("누런 느낌")]).catch(() => {});
  assertEquals(never.calls, 2);
});

Deno.test("일반 길: 모델에는 앞 5턴과 이번 질문(11개), 도구 메시지 짝은 그대로", async () => {
  const model = new ScriptedChatModel([calls(call("c1", "findCategory", { category: "세럼" })), new AIMessage("골라 봤어요.")]);
  const graph = buildGraph({
    model,
    checker: new ScriptedChatModel([json({ unsupported: [] })]),
    ctx: ctx(),
    route: (msgs) => (assertEquals(msgs.length, 21), Promise.resolve({ route: "category", layer: 1 })),
  });
  const history: BaseMessage[] = Array.from({ length: 21 }, (_, i) => i % 2 ? new AIMessage(`답 ${i}`) : new HumanMessage(`질문 ${i}`));
  await graph.invoke({ messages: history });
  const talk = (i: number) => model.received[i].filter((m) => m.getType() !== "system");
  assertEquals(talk(0).length, HISTORY_MESSAGES);
  assertEquals(talk(0)[0].content, "질문 10");
  assertEquals(talk(1).slice(HISTORY_MESSAGES).map((m) => m.getType()), ["ai", "tool"]);
});
