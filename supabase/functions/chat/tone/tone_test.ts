import { assert, assertEquals } from "jsr:@std/assert@1";
import { AIMessage, HumanMessage } from "@langchain/core/messages";
import { loadProducts } from "../../_shared/core/testdata/load.ts";
import { fakeEmbedder } from "../lib/embed.ts";
import { ScriptedChatModel } from "../lib/scripted_model.ts";
import { memoryStore } from "../lib/store.ts";
import type { ToolCtx } from "../tools.ts";
import { todaySeoul } from "../prompts.ts";
import { TONE_EVIDENCE } from "./evidence.ts";
import { BRANCH_PRODUCT, HISTORY_MESSAGES, isToneTalk, NOT_FOUND_TEXT, pickProducts, retrieve, runTone, toneData } from "./tone.ts";

Deno.test("톤 근거 항목은 임베딩이 실패해도 전부 같은 순서로 넣는다", async () => {
  const broken = { ...ctx(), embed: () => Promise.reject(new Error("시간 초과")) };
  assertEquals((await retrieve(broken, "누런기")).map((s) => s.title), TONE_EVIDENCE.map((e) => e.title));
});

Deno.test("모델에는 최근 5턴과 이번 질문만 간다", async () => {
  const long = Array.from({ length: 21 }, (_, i) => i % 2 ? new AIMessage(`답 ${i}`) : new HumanMessage(`질문 ${i}`));
  const d = deps([answer({})], [plan({}), json({ ok: true, problem: "" })]);
  await runTone(d, long);
  for (const call of [d.checker.received[0], d.model.received[0]]) {
    const talked = call.filter((m) => m.getType() !== "system");
    assertEquals(talked.length, HISTORY_MESSAGES);
    assertEquals(talked.at(-1)!.content, "질문 20");
  }
});

const u = (text: string) => ({ role: "user", text });
const json = (x: unknown) => new AIMessage(JSON.stringify(x));
const plan = (x: Record<string, unknown>) => json({ action: "search", query: "누런기 나이아신아마이드", text: "", question: "", options: [], ...x });
const answer = (x: Record<string, unknown>) => json({ found: "yes", text: "5%를 써 보세요.", sources: [1], branch: "yellow", ...x });
const ctx = (): ToolCtx => ({ store: memoryStore([], [], { rules: [], shelf: [] }), embed: fakeEmbedder(), rules: new Set() });
const talk = [new HumanMessage("누런 느낌이야")];
const deps = (model: AIMessage[], checker: AIMessage[]) => ({ model: new ScriptedChatModel(model), checker: new ScriptedChatModel(checker), ctx: ctx() });

Deno.test("톤 대화 감지: 톤 말이 있으면, 이어지는 답도. 자국·기미를 물으면 아니다", () => {
  assert(isToneTalk([u("칙칙한 피부톤 개선하고 싶어")]));
  assert(isToneTalk([u("하얘지고 싶어"), u("누런 느낌이에요")]));
  assert(!isToneTalk([u("여드름 자국 미백 돼?")]));
  assert(!isToneTalk([u("턱에 뭐가 났어")]));
});

Deno.test("톤 대화 끊기: 제품을 찾아 달라거나 인사한 뒤의 말은 톤 대화가 아니다. 톤 말을 다시 하면 새로 시작한다", () => {
  const dull = u("얼굴이 칙칙해");
  assert(!isToneTalk([dull, u("향료 없는 선크림 2만원 이하로 찾아 줘")]));
  assert(!isToneTalk([dull, u("향료 없는 선크림 2만원 이하로 찾아 줘"), u("그중에 제일 싼 거는?")]));
  assert(!isToneTalk([dull, u("누런 느낌이에요"), u("그중에 제일 싼 거는?")]));
  assert(!isToneTalk([dull, u("안녕"), u("하루에 몇 번 발라?")]));
  assert(isToneTalk([dull, u("안녕"), u("얼굴 톤 얘기 다시 할래")]));
  assert(isToneTalk([u("칙칙한데 세럼 추천해 줘")]));
});

Deno.test("톤 대화 끊기: 평가 대화의 후속 질문은 모두 톤 대화로 이어진다", async () => {
  const cases = JSON.parse(await Deno.readTextFile(new URL("../../../../scripts/eval/tone-cases.json", import.meta.url)));
  for (const talk of cases.slice(0, 4).concat([cases[5]]) as { q: string }[][]) {
    for (let i = 0; i < talk.length; i++) assert(isToneTalk(talk.slice(0, i + 1).map((t) => u(t.q))), talk[i].q);
  }
});

Deno.test("다른 대화 뒤에 톤 고민을 처음 말하면 앞 답이 있어도 되묻는다", async () => {
  const d = deps([], [plan({ action: "ask", text: "원인에 따라 달라요.", question: "어느 쪽?", options: ["a", "b", "c"] })]);
  const r = await runTone(d, [new HumanMessage("안녕"), new AIMessage("이렇게 물어보세요."), new HumanMessage("칙칙해")]);
  assertEquals(r?.action, "ask");
});

Deno.test("handoff 면 null, ask 면 선택지를 주고 답 모델을 부르지 않는다", async () => {
  assertEquals(await runTone(deps([], [plan({ action: "handoff" })]), talk), null);
  const d = deps([], [plan({ action: "ask", text: "원인에 따라 달라요.", question: "어느 쪽?", options: ["a", "b", "c"] })]);
  const r = await runTone(d, talk);
  assert(r?.action === "ask");
  assertEquals(r.options.length, 3);
  assertEquals(d.model.calls, 0);
});

Deno.test("갈래 답을 한 뒤에는 모델이 되묻겠다고 해도 검색해서 답한다", async () => {
  const d = deps([answer({ branch: "none" })], [plan({ action: "ask", text: "저녁에 한 번만 바르세요.", question: "써 봤어요?" }), json({ ok: true, problem: "" })]);
  const r = await runTone(d, [new HumanMessage("누런 느낌"), new AIMessage("5%를 써 보세요."), new HumanMessage("하루에 몇 번 발라?")]);
  assertEquals(r?.action, "answer");
});

Deno.test("검색 → 답 → 대조 통과: 없는 근거 번호는 버린다", async () => {
  const r = await runTone(deps([answer({ sources: [1, 99] })], [plan({}), json({ ok: true, problem: "" })]), talk);
  assert(r?.action === "answer");
  assertEquals(r.sources.length, 1);
  assertEquals(r.branch, "yellow");
});

Deno.test("대조를 두 번 못 넘으면 지어낸 답 대신 못 찾았다고 한다", async () => {
  const d = deps([answer({}), answer({})], [plan({}), json({ ok: false, problem: "빈도는 근거에 없어요" }), json({ ok: false, problem: "여전히" })]);
  const r = await runTone(d, talk);
  assert(r?.action === "answer");
  assertEquals(r.text, NOT_FOUND_TEXT);
  assertEquals(r.sources, []);
  assertEquals(d.model.calls, 2);
});

Deno.test("근거 보기는 답이 쓴 근거만, 강도 한 줄은 headline 일 때만", () => {
  const out = {
    action: "answer" as const,
    text: "x",
    branch: "yellow" as const,
    sources: [{ title: "t", content: "c", strength: "보통" as const, caveat: "회사 연구", detail: "d", url: "https://example.org" }],
  };
  assertEquals(toneData(out).card?.strength, "보통");
  assertEquals(toneData(out, undefined, false).card?.strength, undefined);
  assertEquals(toneData(out).card?.links.length, 1);
});

Deno.test("제품: 5% 이상이 적힌 것과 기능성 표시만 있는 것을 나눠 ml당 싼 순서로", () => {
  const p = pickProducts(Object.values(loadProducts()), BRANCH_PRODUCT.yellow!, new Set());
  assert(p.confirmed.every((r) => Number(r.amount!.slice(0, -1)) >= 5));
  assert(p.functional.every((r) => r.amount!.startsWith("기능성")));
  const order = (list: typeof p.confirmed) => list.map((r) => [Number(r.outOfRange), r.perMl!] as const);
  for (const list of [p.confirmed, p.functional]) {
    assertEquals(order(list), order(list).toSorted((a, b) => a[0] - b[0] || a[1] - b[1]));
  }
});

Deno.test("toneData 는 trace(버린 초안 포함)를 브라우저로 보내지 않는다", () => {
  const trace = ["초안(yes, 1): 검사 전 글", "버림: 근거에 없어요"];
  const source = { title: "t", content: "c" };
  for (const sources of [[source], []]) {
    const data = toneData({ action: "answer", text: "x", branch: "none", sources, trace });
    assertEquals("trace" in data, false);
    assert(!JSON.stringify(data).includes("검사 전 글"));
  }
});

Deno.test("톤 답 프롬프트에 오늘 날짜(Asia/Seoul)를 넣는다", async () => {
  const d = deps([answer({})], [plan({}), json({ ok: true, problem: "" })]);
  const before = todaySeoul(new Date());
  await runTone(d, talk);
  const sys = String(d.model.received[0][0].content);
  assert([before, todaySeoul(new Date())].some((day) => sys.includes(`오늘은 ${day}(Asia/Seoul)`)), sys.slice(-300));
});
