import { assertAlmostEquals, assertEquals, assertStringIncludes } from "jsr:@std/assert@1";
import { RULES } from "../../supabase/functions/_shared/data/rules.ts";
import { classRatio, KR1_CAVEAT, modelPrompt, reasonEvidence, scoreKr1 } from "./kr1.ts";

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

Deno.test("classRatio 는 표본 판정 비율과 판정표 전체 비율을 같이 낸다", () => {
  const r = classRatio(
    [
      { cat: "립", expected: "pass" },
      { cat: "립", expected: "out" },
      { cat: "쿠션", expected: "out" },
      { cat: "쿠션", expected: "cut" },
    ],
    {
      립: { tableDist: { all: { pass: 10, cut: 20, out: 70 }, eligible: { pass: 10, cut: 8, out: 70 } } },
      쿠션: { tableDist: { all: { pass: 0, cut: 5, out: 15 }, eligible: { pass: 0, cut: 2, out: 15 } } },
    },
  );
  assertEquals(r.sample.all, { n: 4, pass: 1, cut: 1, out: 2 });
  assertEquals(r.sample.byCat["쿠션"], { n: 2, pass: 0, cut: 1, out: 1 });
  assertEquals(r.table["립"].all, { pass: 10, cut: 20, out: 70 });
  assertEquals(r.table["쿠션"].eligible, { pass: 0, cut: 2, out: 15 });
});

Deno.test("결과에 넣는 caveat 는 판정표가 judge_ingredients.py 로 만들어졌다는 것과 100% 의 뜻을 말한다", () => {
  assertStringIncludes(KR1_CAVEAT, "judge_ingredients.py");
  assertStringIncludes(KR1_CAVEAT, "독립");
});

Deno.test("모델 프롬프트의 면포 예시는 전부 코어 면포 목록에 있다", () => {
  const come = RULES.find((r) => r.id === "come")!.hits;
  const p = modelPrompt("x", ["정제수"]);
  const line = p.split("\n").find((l) => l.startsWith("- cut:"))!;
  const examples = line.slice(line.indexOf("(") + 1, line.indexOf(")")).replace(/\s*등$/, "").split("·");
  assertEquals(examples.length >= 3, true);
  for (const e of examples) assertEquals(come.includes(e), true, e);
  assertEquals(p.includes("코코넛오일"), false);
});
