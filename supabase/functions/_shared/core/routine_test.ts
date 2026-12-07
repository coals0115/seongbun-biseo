import { assertEquals } from "jsr:@std/assert";
import { loadProducts } from "./testdata/load.ts";
import { actsOf, routine, slotOf, weekPlan, whyOf } from "./routine.ts";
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
// AHA 가 전성분 앞쪽에 든 세럼(뒤쪽에 조금 든 것은 AHA 제품으로 보지 않는다)
const aha = { ...ret, id: "AHA", name: "각질 세럼", pa: null, inci: ["정제수", "글라이콜릭애씨드", "글리세린", "판테놀", "알란토인"] };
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

// ── 활성 제품 판단: 종류와 전성분 위치 ──
const base = { ...ret, name: "아무 제품", pa: null };
const front = ["정제수", "글라이콜릭애씨드", "글리세린", "판테놀", "알란토인"];
Deno.test("메이크업·립·바디·클렌저·선케어는 성분 이름이 있어도 활성 제품이 아니다", () => {
  for (const cat of ["쿠션", "립", "바디·미스트", "기타", "클렌저", "베이스메이크업", "바디워시", "샴푸", "클렌징폼", "선크림", "필링"]) {
    assertEquals(actsOf({ ...base, cat, inci: ["레티놀", ...front] }), [], cat);
  }
});
Deno.test("AHA 가 든 바디워시는 저녁 전용이 아니고 요일표도 만들지 않는다", () => {
  const wash = { ...base, id: "W", cat: "바디워시", inci: front };
  assertEquals(slotOf(wash), "both");
  assertEquals(weekPlan([wash]), null);
});
Deno.test("전성분 뒤쪽에 조금 든 비타민C는 아침 전용으로 보지 않는다", () => {
  // 한율 달빛유자 수면팩: 아스코빅애씨드가 50개 중 35번째
  const pack = Object.values(P).find((p) => p.displayName.startsWith("한율 달빛유자 수면팩"))!;
  assertEquals(actsOf(pack).includes("vc"), false);
  assertEquals(slotOf(pack), "both");
});
Deno.test("뒤쪽에 있어도 제품이 그 성분을 내세우면 활성 제품이다", () => {
  const tail = ["정제수", "글리세린", "판테놀", "알란토인", "아스코빅애씨드"];
  assertEquals(actsOf({ ...base, inci: tail }), []);
  assertEquals(actsOf({ ...base, pa: "vc", inci: tail }), ["vc"]);
  assertEquals(actsOf({ ...base, name: "청귤 비타C 세럼", inci: tail }), ["vc"]);
});
Deno.test("레티놀은 전성분 맨 뒤에 있어도 레티놀 제품이다", () => {
  assertEquals(actsOf({ ...base, inci: ["정제수", "글리세린", "판테놀", "알란토인", "레티놀"] }), ["ret"]);
});
Deno.test("레티날과 락틱애씨드가 같이 든 제품은 레티놀 제품으로만 본다", () => {
  const both = { ...base, id: "B", inci: ["정제수", "락틱애씨드", "레티날"] };
  assertEquals(actsOf(both), ["ret"]);
  assertEquals(routine([both], "pm")[0].days, "월·수·금만");
});
// ── 요일표 ──
Deno.test("레티놀과 AHA 가 둘 다 있으면 사이에 쉬는 날을 둔다: 레티놀 월·목, AHA 화·금", () => {
  const w = weekPlan([ret, aha])!;
  assertEquals(w, ["ret", "aha", "", "ret", "aha", "", ""]);
  const r = routine([ret, aha], "pm");
  assertEquals(r.map((x) => [x.product.id, x.days]), [[ret.id, "월·목만"], ["AHA", "화·금만"]]);
});
// ── 순서와 루틴에서 빼는 종류 ──
Deno.test("옛 종류 이름 클렌저는 맨 앞, 선크림은 맨 뒤", () => {
  const mk = (id: string, cat: string) => ({ ...base, id, cat, inci: ["정제수"] });
  const r = routine([mk("S", "선크림"), mk("K", "기타"), mk("C", "클렌저"), mk("T", "토너")], "am");
  assertEquals(r.map((x) => x.product.id), ["C", "T", "K", "S"]);
  assertEquals(r[0].why, "세안");
});
Deno.test("메이크업·립·바디·헤어는 루틴 목록에 넣지 않는다", () => {
  const mk = (id: string, cat: string) => ({ ...base, id, cat, inci: ["정제수"] });
  const ps = ["쿠션", "립", "바디·미스트", "베이스메이크업", "바디로션", "샴푸", "헤어에센스"].map((c, i) => mk("X" + i, c));
  assertEquals(routine([...ps, mk("T", "토너")], "am").map((x) => x.product.id), ["T"]);
  assertEquals(routine([...ps, mk("T", "토너")], "pm").map((x) => x.product.id), ["T"]);
});

Deno.test("저녁 루틴: 같은 토너끼리는 「세안 직후」 토너가 레티놀 토너보다 먼저", () => {
  // id 순으로는 레티놀 토너(A)가 앞이지만, 세안 직후에 바르는 토너(Z)를 먼저 둔다
  const retToner = { ...ret, id: "A", cat: "토너" };
  const bha = { ...ret, id: "Z", cat: "토너", pa: null, name: "각질 토너", inci: ["정제수", "살리실릭애씨드"] };
  const r = routine([retToner, bha], "pm");
  assertEquals(r.map((x) => [x.product.id, x.why]), [["Z", "세안 직후"], ["A", "빛에 분해돼서 저녁에"]]);
});
