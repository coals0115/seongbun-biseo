import { assertEquals } from "jsr:@std/assert";
import { loadProducts } from "./testdata/load.ts";

Deno.test("머리말을 뗀 이름과 머리말 꼬리표를 만든다", () => {
  const P = loadProducts();
  const p = P["A000000269535"];
  assertEquals(p.displayName.startsWith("이니스프리 레티놀"), true);
  assertEquals(p.tags.slice(0, 2), ["11월 올영픽", "저자극레티놀앰플"]);
});
Deno.test("제품명의 함량 표현을 꼬리표에 더한다", () => {
  assertEquals(loadProducts()["A000000225217"].tags.includes("20%"), true);
});
Deno.test("fn은 기능성 심사필이고 주 성분이 고시 원료일 때만 채운다", () => {
  const p = loadProducts()["A000000225217"];
  assertEquals(p.fn, null);
});
Deno.test("283개를 모두 변환한다", () => {
  assertEquals(Object.keys(loadProducts()).length, 283);
});
