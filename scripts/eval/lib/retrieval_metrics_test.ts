// 실행: deno test --allow-all --config supabase/functions/chat/deno.json scripts/eval/
import { assert, assertAlmostEquals, assertEquals } from "@std/assert";
import {
  allNeedsAtK,
  distribution,
  hitAtK,
  matches,
  mrr,
  rankOf,
  relevance,
  summarize,
  thresholdSweep,
} from "./retrieval_metrics.ts";

const hit = (title: string, content: string) => ({ title, content });

Deno.test("hitAtK: 위에서 k 개 안에 정답이 하나라도 있는 질문의 비율", () => {
  const ranks = [1, 3, 4, null];
  assertEquals(hitAtK(ranks, 1), 0.25);
  assertEquals(hitAtK(ranks, 3), 0.5);
  assertEquals(hitAtK(ranks, 5), 0.75);
  assertEquals(hitAtK([], 5), 0);
});

Deno.test("mrr: 첫 정답 순위의 역수 평균, 못 찾으면 0", () => {
  assertAlmostEquals(mrr([1, 2, 4, null]), (1 + 0.5 + 0.25) / 4);
  assertEquals(mrr([null]), 0);
  assertEquals(mrr([]), 0);
});

Deno.test("matches: 본문 구절은 content 에서, 제목은 title 에서. 공백·NFD·대소문자를 맞춘다", () => {
  const h = hit("The Effect of 2% Niacinamide", "17 리날룰\n78-70-6, 18 벤질벤조에이트");
  assert(matches(h, { title: "effect of 2% niacinamide" }));
  assert(matches(h, { phrase: "17 리날룰 78-70-6" }));
  assert(matches(h, { phrase: "17 리날룰 78-70-6".normalize("NFD") }));
  assert(!matches(h, { phrase: "niacinamide" }));
  assert(!matches(h, { title: "리날룰" }));
});

Deno.test("rankOf·allNeedsAtK: 순위는 첫 정답 조각, 다중 근거는 필요한 근거가 모두 k 안에 있어야 한다", () => {
  const hits = [hit("x", "무관"), hit("A 문서", "a"), hit("y", "무관"), hit("B 문서", "b")];
  const gold = [[{ title: "A 문서" }, { title: "없는 문서" }], [{ title: "B 문서" }]];
  assertEquals(relevance(hits, gold), [false, true, false, true]);
  assertEquals(rankOf(hits, gold), 2);
  assertEquals(allNeedsAtK(hits, gold, 3), false);
  assertEquals(allNeedsAtK(hits, gold, 5), true);
  assertEquals(rankOf(hits, [[{ title: "C 문서" }]]), null);
});

Deno.test("summarize: 답 없음 문항은 Hit·MRR 에서 빼고, 다중 근거만 모두 찾음 비율을 낸다", () => {
  const row = (type: string, rank: number | null, ms: number, all?: boolean) => ({ type, rank, ms, allAt5: all });
  const s = summarize([
    row("직접", 1, 100),
    row("다중 근거", 2, 300, false),
    row("다중 근거", 1, 200, true),
    row("답 없음", null, 400),
  ]);
  assertEquals(s.n, 3);
  assertAlmostEquals(s.hit1, 2 / 3);
  assertEquals(s.hit5, 1);
  assertAlmostEquals(s.mrr, (1 + 0.5 + 1) / 3);
  assertEquals(s.multiN, 2);
  assertEquals(s.multiAll5, 0.5);
  assertEquals(s.avgMs, 250);
});

Deno.test("distribution: 최소·중앙값·최대", () => {
  assertEquals(distribution([0.5, 0.1, 0.3]), { n: 3, min: 0.1, median: 0.3, max: 0.5 });
  assertEquals(distribution([0.4, 0.2]), { n: 2, min: 0.2, median: 0.30000000000000004, max: 0.4 });
  assertEquals(distribution([]), null);
});

Deno.test("thresholdSweep: 후보 임계값마다 답 있는 질문을 살린 비율과 답 없는 질문을 막은 비율", () => {
  const rows = thresholdSweep([0.6, 0.4], [0.2, 0.5]);
  const at = (t: number) => rows.find((r) => Math.abs(r.threshold - t) < 1e-9)!;
  // 후보는 관측값 그대로. 점수 < 임계값이면 「답 없음」으로 본다
  assertEquals(rows.map((r) => r.threshold), [0.2, 0.4, 0.5, 0.6]);
  assertEquals([at(0.2).keptAnswerable, at(0.2).blockedUnanswerable], [1, 0]);
  assertEquals([at(0.4).keptAnswerable, at(0.4).blockedUnanswerable], [1, 0.5]);
  assertEquals([at(0.6).keptAnswerable, at(0.6).blockedUnanswerable], [0.5, 1]);
});
