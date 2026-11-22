import { assertEquals } from "jsr:@std/assert";
import { loadProducts } from "./testdata/load.ts";
import { concernsFromText } from "./concern.ts";
import { claimsOf } from "./claims.ts";

const P = loadProducts();

Deno.test("턱 트러블은 여드름 고민, 갈래는 턱·입가 반복", () => {
  assertEquals(concernsFromText("턱에 트러블 계속 나요"), [{ id: "acne", ref: "턱·입가에 반복" }]);
});
Deno.test("기능성이 아닌데 미백을 내세우면 화장품법 제13조①2호", () => {
  const p = { ...P["A000000225217"], fnAny: false, tags: ["흔적미백"] };
  const c = claimsOf(p)[0];
  assertEquals([c.verdict, c.source], ["law", "화장품법 제13조①2호"]);
});
Deno.test("치료 표현은 제13조①1호", () => {
  const p = { ...P["A000000225217"], tags: ["여드름치료"] };
  assertEquals(claimsOf(p)[0].source, "화장품법 제13조①1호");
});
Deno.test("판매 문구 꼬리표는 확인하지 않는다", () => {
  assertEquals(claimsOf({ ...P["A000000225217"], tags: ["11월 올영픽", "1+1"] }), []);
});
