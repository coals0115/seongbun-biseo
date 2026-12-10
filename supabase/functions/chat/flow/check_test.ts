// check 단계의 코드 검사: 잡아야 할 것과, 흔한 말이라 잡으면 안 되는 것
import { assertEquals } from "@std/assert";
import type { Answer } from "./answer.ts";
import { codeProblems } from "./check.ts";
import { shape } from "./answer.ts";
import type { Read } from "./read.ts";

const answer = (todo: string): Answer => ({
  understood: "",
  answers: [],
  skip: "",
  todo,
  products: [],
  next: [],
  outOfScopeNote: "",
  sources: [],
});
const flagged = (text: string, pool = "", hasRules = false) => codeProblems(answer(text), { pool, hasRules }).length > 0;

Deno.test("코드 검사: 잡는 것", () => {
  for (
    const t of [
      "도구 결과를 보면 그래요.",
      "findCategory 로 찾았어요.",
      "감점으로 판정했어요.",
      "40명이 써 본 시험이 있어요.",
      "1338개 중 5개를 골랐어요.",
      "내 기준에 맞아요.",
      "안전 규칙을 통과했어요.",
      "이건 사도 돼요.",
      "10% 를 쓰세요.",
      "2019년 연구예요.",
      "9,900원이에요.",
    ]
  ) assertEquals(flagged(t, "5% 5700"), true, t);
});

Deno.test("코드 검사: 잡지 않는 것", () => {
  for (
    const t of [
      "면도 도구를 깨끗이 말려 주세요.",
      "분자가 커서 피부를 통과하지 못해요.",
      "새 앰플은 안 사도 돼요.",
      "의사도 괜찮다고 하면 이어 쓰세요.",
      "5개 중에서는 첫 번째를 골라요.",
      "5% 면 5,700원이에요.",
    ]
  ) assertEquals(flagged(t, "5% 5700"), false, t);
  assertEquals(flagged("내 기준을 통과했어요.", "", true), false);
});

Deno.test("shape: 「조회 결과」는 지우지 않고 「자료」로 바꾸고, 비서가 할 일을 적은 todo 는 뺀다", () => {
  const read = { wantsProducts: false, asks: [] } as unknown as Read;
  const a = { ...answer("모공 성분이 든 제품을 다시 조회해 추천해요."), answers: [{ ask: "x", verdict: "조회 결과에는 없어요.", why: "" }] };
  const out = shape(a, read, new Map(), "모름");
  assertEquals(out.answers[0].verdict, "자료에는 없어요.");
  assertEquals(out.todo, "");
  assertEquals(shape(answer("오늘 밤에는 보습제만 발라 보세요."), read, new Map(), "모름").todo, "오늘 밤에는 보습제만 발라 보세요.");
});

Deno.test("shape: 한 칸에 다음 칸까지 쏟은 글은 앞부분만 남기고, 글자가 없는 되받기는 비운다", () => {
  const read = { wantsProducts: false, asks: [] } as unknown as Read;
  const leak = { ...answer(""), understood: '독도 토너가 궁금한 거죠.\\n\\nanswers: [{"ask": "x"', next: ["전성분을 볼래?\n\nsources: []"] };
  const out = shape(leak, read, new Map(), "모름");
  assertEquals([out.understood, out.next], ["독도 토너가 궁금한 거죠.", ["전성분을 볼래?"]]);
  assertEquals(shape({ ...answer(""), understood: "." }, read, new Map(), "모름").understood, "");
});
