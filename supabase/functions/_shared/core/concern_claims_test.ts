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
const pctClaim = (p: typeof P[string]) => claimsOf(p).find((c) => /%/.test(c.tag))!;
Deno.test("근거 범위보다 낮은 함량은 「범위 안」이라고 하지 않는다", () => {
  const c = pctClaim({ ...P["A000000225217"], pct: 1, tags: ["1%"] }); // 나이아신아마이드 1%, 범위 2-5%
  assertEquals(c.verdict, "none");
  assertEquals(c.title, "1%는 연구에서 확인된 함량(2-5%)보다 낮아요");
  assertEquals(c.body, "이 함량으로 시험한 연구가 없다는 뜻이고, 효과가 없다는 뜻은 아니에요");
});
Deno.test("근거 범위보다 높은 함량은 더 좋다는 근거가 없다고 한다", () => {
  const c = pctClaim(P["A000000225217"]); // 20%
  assertEquals([c.verdict, c.title], ["none", "20%는 근거 범위(2-5%)보다 높아요"]);
});
Deno.test("근거 범위 안이면 yes", () => {
  const c = pctClaim({ ...P["A000000225217"], pct: 5, tags: ["5%"] });
  assertEquals([c.verdict, c.title], ["yes", "5%는 근거 범위 안이에요"]);
});
Deno.test("힐그리즈 레티노이드 0.1%: 다른 성분 범위를 붙이지 않고, 범위 표가 없는 형태라고 한다", () => {
  const c = pctClaim(P["A000000251856"]); // 주 성분은 하이드록시피나콜론레티노에이트(기타 레티노이드)
  assertEquals(c.verdict, "none");
  assertEquals(c.title, "0.1%는 확인했지만, 이 성분(기타 레티노이드)은 근거 함량 범위를 정리하지 않았어요");
});
