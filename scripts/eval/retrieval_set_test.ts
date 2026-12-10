// 평가셋 검사: 구성 비율이 계획대로이고, 모든 정답이 근거 DB 를 만드는 원자료 조각에 실제로 있는가
import { assert, assertEquals } from "@std/assert";
import { localChunks } from "./lib/corpus.ts";
import { type EvalCase, matches, norm } from "./lib/retrieval_metrics.ts";

const cases = JSON.parse(await Deno.readTextFile(new URL("./retrieval-set.json", import.meta.url))) as EvalCase[];
const TYPES = ["직접", "표현 바꿈", "식별자", "다중 근거", "대화 의존", "답 없음"];

Deno.test("40문항 이상, dev 28 / test 12, 유형 6개가 두 묶음에 모두 있고 답 없음이 15% 이상", () => {
  assert(cases.length >= 40, String(cases.length));
  assertEquals(new Set(cases.map((c) => c.id)).size, cases.length);
  assertEquals(cases.filter((c) => c.split === "dev").length, 28);
  assertEquals(cases.filter((c) => c.split === "test").length, 12);
  for (const split of ["dev", "test"]) {
    const types = new Set(cases.filter((c) => c.split === split).map((c) => c.type));
    assertEquals([...types].sort(), [...TYPES].sort(), split);
  }
  assert(cases.filter((c) => c.type === "답 없음").length / cases.length >= 0.15);
});

Deno.test("유형마다 필요한 칸: 답 없음은 정답 없음, 다중 근거는 근거 2개, 대화 의존은 앞 질문", () => {
  for (const c of cases) {
    if (c.type === "답 없음") assertEquals(c.gold, [], c.id);
    else assert(c.gold.length >= 1 && c.gold.every((need) => need.length >= 1), c.id);
    if (c.type === "다중 근거") assert(c.gold.length >= 2, c.id);
    assertEquals(!!c.history?.length, c.type === "대화 의존", c.id);
  }
});

Deno.test("정답은 본문 구절(10-30자)이나 문서 제목이고, 원자료 조각에 실제로 있다", async () => {
  const chunks = await localChunks();
  assert(chunks.length > 100, String(chunks.length));
  for (const c of cases) {
    for (const m of c.gold.flat()) {
      assertEquals(Object.keys(m).length, 1, c.id);
      if ("phrase" in m) assert(m.phrase.length >= 10 && m.phrase.length <= 30, `${c.id} ${m.phrase} (${m.phrase.length}자)`);
      const found = chunks.filter((h) => matches(h, m));
      assert(found.length > 0, `${c.id} 원자료에 없다: ${JSON.stringify(m)}`);
      // 제목 정답은 한 제목만 가리켜야 한다(넓은 낱말로 아무 문서나 맞추지 않게)
      if ("title" in m) assertEquals(new Set(found.map((h) => norm(h.title))).size, 1, `${c.id} ${m.title}`);
    }
  }
});
