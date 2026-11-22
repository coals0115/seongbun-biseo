import { assertEquals } from "jsr:@std/assert";
import { loadProducts } from "./testdata/load.ts";
import { compareValue } from "./value.ts";
import { formOf } from "./amount.ts";
import type { RuleId } from "../data/rules.ts";

const P = loadProducts();
const ALL = new Set<RuleId>(["frag", "come", "alc", "talc"]);
Deno.test("나이아신아마이드 세럼: 사용자 노트와 같은 순서", () => {
  const r = compareValue(Object.values(P), "nia", { cat: "세럼", on: ALL, passOnly: true, inRangeOnly: false });
  assertEquals(r.known.slice(0, 3).map(x => [x.product.id, x.perMl]),
    [["A000000225217", 190], ["A000000188065", 241], ["A000000158615", 262]]);
  assertEquals(r.known[0].outOfRange, true);
});
Deno.test("레티놀 세럼 상위 셋 (같은 ml당 가격·같은 가격이면 id 순)", () => {
  // A000000258877·A000000269535 둘 다 26900원/60ml(448원/ml)이라 id로 가른다
  const r = compareValue(Object.values(P), "ret", { cat: "세럼", form: "레티놀", on: ALL, passOnly: true, inRangeOnly: false });
  assertEquals(r.known.slice(0, 3).map(x => x.product.id), ["A000000258877", "A000000269535", "A000000149966"]);
});
Deno.test("입력 순서를 뒤집어도 결과가 같다", () => {
  const ids = (ps: typeof P[string][], a: "vc" | "ret" | "nia", cat: string, form?: string) => {
    const r = compareValue(ps, a, { cat, form, on: ALL, passOnly: false, inRangeOnly: false });
    return [r.forms, r.form, r.known.map(x => x.product.id), r.unknown.map(x => x.product.id), r.hidden];
  };
  const ps = Object.values(P);
  const rev = [...ps].reverse();
  for (const [a, cat, form] of [["ret", "세럼", "레티놀"], ["ret", "크림", "레티놀"], ["nia", "세럼"], ["vc", "세럼", "유도체"]] as const) {
    assertEquals(ids(rev, a, cat, form), ids(ps, a, cat, form));
  }
});
Deno.test("순수 비타민C 세럼 통과 제품은 코스알엑스 둘뿐(닥터디퍼런트 CEQ는 살비아오일로 제외)", () => {
  const r = compareValue(Object.values(P), "vc", { cat: "세럼", form: "순수 비타민C", on: ALL, passOnly: true, inRangeOnly: false });
  assertEquals(r.known.map(x => x.product.id), ["A000000235050", "A000000235051"]);
});
Deno.test("다른 종류(토너)는 섞이지 않는다", () => {
  const r = compareValue(Object.values(P), "nia", { cat: "세럼", on: ALL, passOnly: false, inRangeOnly: false });
  assertEquals(r.known.every(x => x.product.cat === "세럼"), true);
});
Deno.test("근거 범위 안만: 범위 정보가 없는 제품도 뺀다", () => {
  const p = P["A000000203126"];
  const form = formOf(p, "ret")!.form;
  const base = { cat: p.cat, form, on: ALL, passOnly: false };
  assertEquals(compareValue(Object.values(P), "ret", { ...base, inRangeOnly: false }).known.some(x => x.product.id === p.id), true);
  const r = compareValue(Object.values(P), "ret", { ...base, inRangeOnly: true });
  assertEquals(r.known.some(x => x.product.id === p.id), false);
  assertEquals(r.hidden >= 1, true);
});
Deno.test("용량이 없는 제품은 함량 확인에서 빠지고 ml당 가격이 null", () => {
  const p = { ...P["A000000225217"], id: "X", ml: null };
  const r = compareValue([p], "nia", { cat: "세럼", on: ALL, passOnly: false, inRangeOnly: false });
  assertEquals([r.known.length, r.unknown[0].perMl], [0, null]);
});
Deno.test("「레틴알」 제품도 레티날 형태로 가성비 비교에 나온다", () => {
  const r = compareValue(Object.values(P), "ret", { cat: "세럼", form: "레티날", on: ALL, passOnly: false, inRangeOnly: false });
  assertEquals(r.form, "레티날");
  assertEquals([...r.known, ...r.unknown].some(x => x.product.id === "A000000254656"), true);
});
