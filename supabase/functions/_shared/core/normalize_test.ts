import { assertEquals } from "jsr:@std/assert";
import { normalizeIngredient } from "./normalize.ts";

Deno.test("오타·줄임말을 전성분 표기로", () => {
  assertEquals(normalizeIngredient("니아신아마이드"), ["나이아신아마이드"]);
  assertEquals(normalizeIngredient("나이아신"), ["나이아신아마이드"]);
  assertEquals(normalizeIngredient("Retinol"), ["레티놀"]);
});
Deno.test("비타민C는 순수형과 유도체를 다 돌려준다", () => {
  const r = normalizeIngredient("비타민 C");
  assertEquals(r[0], "아스코빅애씨드");
  assertEquals(r.includes("에틸아스코빌에텔"), true);
});
Deno.test("전성분 표기는 그대로", () => assertEquals(normalizeIngredient("아젤라익산"), ["아젤라익산"]));
Deno.test("모르는 이름은 추측하지 않는다", () => assertEquals(normalizeIngredient("유니콘추출물"), []));
