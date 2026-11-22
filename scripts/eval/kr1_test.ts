import { assertAlmostEquals, assertEquals } from "jsr:@std/assert@1";
import { reasonEvidence, scoreKr1 } from "./kr1.ts";

Deno.test("scoreKr1 은 정답(행)×판정(열) 혼동표와 정확도를 낸다", () => {
  const s = scoreKr1([
    { expected: "out", actual: "out" },
    { expected: "out", actual: "pass" },
    { expected: "cut", actual: "cut" },
    { expected: "cut", actual: "pass" },
    { expected: "pass", actual: "pass" },
  ]);
  assertEquals(s.n, 5);
  assertEquals(s.correct, 3);
  assertAlmostEquals(s.accuracy, 0.6);
  assertEquals(s.confusion, {
    pass: { pass: 1, cut: 0, out: 0 },
    cut: { pass: 1, cut: 1, out: 0 },
    out: { pass: 1, cut: 0, out: 1 },
  });
});

Deno.test("빈 목록이면 정확도 0", () => {
  const s = scoreKr1([]);
  assertEquals([s.n, s.correct, s.accuracy], [0, 0, 0]);
});

Deno.test("reasonEvidence 는 사유 칸 성분이 전성분에 있는지 본다", () => {
  const ev = reasonEvidence("쿨링: 멘톨 / 면포 감점: 에틸헥실팔미테이트 ⚠전성분 표시 못찾음", ["멘톨", "정제수"]);
  assertEquals(ev, [{ name: "멘톨", inInci: true }, { name: "에틸헥실팔미테이트", inInci: false }]);
  assertEquals(reasonEvidence("향 성분 없음", []), []);
});
