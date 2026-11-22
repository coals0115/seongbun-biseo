import { assertEquals } from "jsr:@std/assert";
import { loadProducts } from "./testdata/load.ts";
import { slotOf, weekPlan } from "./routine.ts";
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
