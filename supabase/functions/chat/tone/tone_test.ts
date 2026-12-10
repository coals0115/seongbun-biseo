import { assert, assertEquals } from "jsr:@std/assert@1";
import { AIMessage, HumanMessage } from "@langchain/core/messages";
import { loadProducts } from "../../_shared/core/testdata/load.ts";
import { ScriptedChatModel } from "../lib/scripted_model.ts";
import { TONE_CARDS } from "./cards.ts";
import { badSentences, isToneTalk, pickProducts, runTone, toneData } from "./tone.ts";

const u = (text: string) => ({ role: "user", text });
const out = (x: Record<string, unknown>) =>
  new AIMessage(JSON.stringify({ action: "answer", text: "", question: "", options: [], card: "none", ...x }));

Deno.test("톤 대화 감지: 톤 말이 있으면, 이어지는 답도. 자국·기미를 물으면 아니다", () => {
  assert(isToneTalk([u("칙칙한 피부톤 개선하고 싶어")]));
  assert(isToneTalk([u("하얘지고 싶어"), u("누런 느낌이에요")]));
  assert(!isToneTalk([u("여드름 자국 미백 돼?")]));
  assert(!isToneTalk([u("턱에 뭐가 났어")]));
});

Deno.test("연구 설명과 카드에 없는 수치는 걸리고, 카드의 5%·12주는 통과한다", () => {
  assertEquals(badSentences("나이아신아마이드 5%를 써 보세요. 12주는 지켜봐야 해요.", ""), []);
  assertEquals(badSentences("여성 50명이 발랐어요.", "").length, 1);
  assertEquals(badSentences("10%가 5%보다 더 좋은지는 직접 비교한 근거를 찾지 못했어요.", ""), []);
  assertEquals(badSentences("얼굴 반쪽씩 비교한 연구에서 더 줄었어요.", "").length, 1);
  assertEquals(badSentences("확인된 성분은 나이아신아마이드뿐이에요.", "").length, 1);
  assertEquals(badSentences("10%를 4주만 쓰면 돼요.", "").length, 1);
});

Deno.test("pass 면 null, 나쁜 문장은 다시 시키고 남으면 지운다", async () => {
  assertEquals(await runTone(new ScriptedChatModel([out({ action: "pass" })]), [new HumanMessage("날씨")]), null);
  const model = new ScriptedChatModel([
    out({ text: "여성 50명이 발랐어요. 나이아신아마이드 5%를 써 보세요.", card: "yellow" }),
    out({ text: "여성 50명이 발랐어요. 나이아신아마이드 5%를 써 보세요.", card: "yellow" }),
  ]);
  const r = await runTone(model, [new HumanMessage("누런 느낌이야")]);
  assertEquals(model.calls, 2);
  assertEquals(r?.text, "나이아신아마이드 5%를 써 보세요.");
});

Deno.test("answer 의 카드는 근거를 붙이고 ask 는 선택지만 붙인다", () => {
  const answer = toneData({ action: "answer", text: "x", question: "", options: [], card: "yellow" });
  assertEquals(answer.card?.strength, "보통");
  const ask = toneData({ action: "ask", text: "x", question: "어느 쪽?", options: ["a", "b", "c"], card: "none" });
  assertEquals(ask.card, undefined);
  assertEquals(ask.options.length, 3);
});

Deno.test("제품: 5% 이상이 적힌 것과 기능성 표시만 있는 것을 나눠 ml당 싼 순서로", () => {
  const p = pickProducts(Object.values(loadProducts()), TONE_CARDS.yellow, new Set());
  assert(p.confirmed.every((r) => Number(r.amount!.slice(0, -1)) >= 5));
  assert(p.functional.every((r) => r.amount!.startsWith("기능성")));
  const order = (list: typeof p.confirmed) => list.map((r) => [Number(r.outOfRange), r.perMl!] as const);
  for (const list of [p.confirmed, p.functional]) {
    assertEquals(order(list), order(list).toSorted((a, b) => a[0] - b[0] || a[1] - b[1]));
  }
});
