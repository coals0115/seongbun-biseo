import { assertEquals } from "jsr:@std/assert";
import { loadProducts } from "./testdata/load.ts";
import { formIndex, productsWith } from "./lookup.ts";
import { normalizeIngredient } from "./normalize.ts";

const P = loadProducts();

Deno.test("전성분 표기에서 활성 성분과 형태를 찾는다", () => {
  assertEquals(formIndex("레티놀"), { act: "ret", form: "레티놀" });
  assertEquals(formIndex("레틴알"), { act: "ret", form: "레티날" });
  assertEquals(formIndex("에칠아스코빌에텔"), { act: "vc", form: "유도체" });
  assertEquals(formIndex("나이아신아마이드"), { act: "nia", form: "나이아신아마이드" });
});
Deno.test("형태 표에 없는 성분은 null (AHA·PDRN·아젤라익산·판테놀은 판정만)", () => {
  for (const i of ["글라이콜릭애씨드", "소듐디엔에이", "아젤라익산", "판테놀", ""]) assertEquals(formIndex(i), null);
});
Deno.test("성분 중 하나라도 든 제품을 중복 없이 id 순으로", () => {
  const ret = P["A000000149966"], vc = P["A000000235051"];
  assertEquals(productsWith([vc, ret, ret], ["레티놀"]).map((p) => p.id), ["A000000149966"]);
  assertEquals(productsWith([ret, vc], ["레티놀", "아스코빅애씨드"]).map((p) => p.id), ["A000000149966", "A000000235051"]);
  assertEquals(productsWith([ret, vc], []), []);
});
Deno.test("사용자 말 「레티날」로 실데이터 「레틴알」 제품을 찾는다", () => {
  const ids = productsWith(Object.values(P), normalizeIngredient("레티날")).map((p) => p.id);
  assertEquals(ids.includes("A000000254656"), true);
  assertEquals(ids, [...ids].sort());
});
