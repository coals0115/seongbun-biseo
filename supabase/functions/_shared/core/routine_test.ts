import { assertEquals } from "jsr:@std/assert";
import { loadProducts } from "./testdata/load.ts";
import { routine, slotOf, weekPlan, whyOf } from "./routine.ts";
import { combosFor } from "./combos.ts";

const P = loadProducts();
const ret = P["A000000149966"], vc = P["A000000235051"];
Deno.test("레티놀은 저녁, 비타민C는 아침", () => assertEquals([slotOf(ret), slotOf(vc)], ["pm", "am"]));
Deno.test("레티놀만 있으면 이틀에 한 번", () => assertEquals(weekPlan([ret, vc]), ["ret", "", "ret", "", "ret", "", ""]));
Deno.test("레티놀+비타민C 조합과 레티놀 단독 항목", () => {
  assertEquals(combosFor([ret, vc]).map(c => c.id), ["ret-vc", "ret-sun"]);
});
Deno.test("한 제품 안의 레티놀+AHA는 조합 경고를 내지 않는다", () => {
  const both = { ...ret, id: "B", inci: ["레티놀", "글라이콜릭애씨드"] };
  assertEquals(combosFor([both]).some(c => c.id === "ret-aha"), false);
});
Deno.test("실데이터 표기 「레틴알」 제품도 레티노이드라 저녁", () => {
  assertEquals(slotOf(P["A000000254656"]), "pm"); // 아렌시아 레틴알 부스터 샷
});
Deno.test("「레틴알」 제품도 레티놀 조합 경고를 받는다", () => {
  assertEquals(combosFor([P["A000000254656"], vc]).map(c => c.id).includes("ret-vc"), true);
});
Deno.test("조합의 제품 id는 입력 순서와 상관없이 id 순", () => {
  const ret2 = P["A000000149970"]; // 디오디너리 레티놀 1%
  const a = combosFor([vc, ret2, ret]);
  const b = combosFor([ret, ret2, vc]);
  assertEquals(a, b);
  for (const c of a) assertEquals(c.productIds, [...c.productIds].sort());
});
Deno.test("저녁 루틴: 종류 순서(토너→세럼→크림), 레티놀은 월·수·금만", () => {
  const toner = { ...ret, id: "T", cat: "토너", inci: ["정제수"] };
  const cream = { ...ret, id: "C", cat: "크림", inci: ["정제수"] };
  const r = routine([cream, ret, toner], "pm");
  assertEquals(r.map((x) => [x.product.id, x.days]), [["T", ""], [ret.id, "월·수·금만"], ["C", ""]]);
});
Deno.test("레티놀은 「빛에 분해돼서 저녁에」", () => assertEquals(whyOf(ret), "빛에 분해돼서 저녁에"));
const aha = { ...ret, id: "AHA", inci: ["정제수", "글라이콜릭애씨드"] };
Deno.test("서로 다른 제품의 레티놀+AHA는 두 제품 id로 ret-aha", () => {
  const c = combosFor([aha, ret]).find((x) => x.id === "ret-aha")!;
  assertEquals(c.productIds, ["A000000149966", "AHA"]);
});
Deno.test("focusId가 있으면 그 제품이 끼는 조합만", () => {
  const cs = combosFor([ret, vc, aha], "AHA");
  assertEquals(cs.some((c) => c.id === "ret-aha"), true);
  assertEquals(cs.some((c) => c.id === "ret-vc"), false);
  for (const c of cs) assertEquals(c.productIds.includes("AHA"), true);
});

Deno.test("같은 종류 둘은 입력 순서와 상관없이 id 순", () => {
  const s1 = { ...ret, id: "S1", cat: "세럼", inci: ["정제수"] };
  const s2 = { ...ret, id: "S2", cat: "세럼", inci: ["정제수"] };
  const ids = (ps: typeof P[string][]) => routine(ps, "pm").map((r) => r.product.id);
  assertEquals(ids([s2, s1]), ["S1", "S2"]);
  assertEquals(ids([s1, s2]), ["S1", "S2"]);
});
