import { assertEquals } from "jsr:@std/assert";
import { loadProducts } from "./testdata/load.ts";
import { concernsFromText } from "./concern.ts";
import { claimsOf } from "./claims.ts";

const P = loadProducts();

Deno.test("턱 트러블은 여드름 고민, 갈래는 턱·입가 반복", () => {
  assertEquals(concernsFromText("턱에 트러블 계속 나요"), [{ id: "acne", ref: "턱·입가에 반복" }]);
});
Deno.test("「기미도 올라오는」은 여드름이 아니라 자국·톤", () => {
  assertEquals(concernsFromText("요즘 기미도 올라오는 것 같아요").map((c) => c.id), ["tone"]);
});
Deno.test("무엇이 올라오는지 적은 말은 여드름", () => {
  for (const t of ["턱에 뭐가 올라와요", "뾰루지가 올라와요", "볼에 빨갛게 올라와요"]) {
    assertEquals(concernsFromText(t).map((c) => c.id), ["acne"], t);
  }
});
Deno.test("「여드름 흉터가 남았어요」는 자국·톤(지금 나는 여드름이 아니다)", () => {
  assertEquals(concernsFromText("여드름 흉터가 남았어요").map((c) => c.id), ["tone"]);
});
Deno.test("「가려워요」는 민감, 「안 가려져요」는 아니다", () => {
  assertEquals(concernsFromText("볼이 가려워요").map((c) => c.id), ["sens"]);
  assertEquals(concernsFromText("컨실러로도 안 가려져요"), []);
});
Deno.test("다크서클·아토피·임신은 아직 못 알아듣는다", () => {
  for (const t of ["다크서클", "아토피", "임신"]) assertEquals(concernsFromText(t), [], t);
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
  assertEquals(c.title, "1%는 연구로 확인된 함량(2-5%)보다 낮아요");
  assertEquals(c.body, "이 함량으로 시험한 연구가 없다는 뜻이고, 효과가 없다는 뜻은 아니에요");
});
Deno.test("근거 범위보다 높은 함량은 더 좋다는 근거가 없다고 한다", () => {
  const c = pctClaim(P["A000000225217"]); // 20%
  assertEquals([c.verdict, c.title], ["none", "20%는 연구로 확인된 함량(2-5%)보다 높아요"]);
});
Deno.test("근거 범위 안이면 yes", () => {
  const c = pctClaim({ ...P["A000000225217"], pct: 5, tags: ["5%"] });
  assertEquals([c.verdict, c.title], ["yes", "5%는 연구로 확인된 함량 안이에요"]);
});
Deno.test("힐그리즈 레티노이드 0.1%: 다른 성분 범위를 붙이지 않고, 범위 표가 없는 형태라고 한다", () => {
  const c = pctClaim(P["A000000251856"]); // 주 성분은 하이드록시피나콜론레티노에이트(기타 레티노이드)
  assertEquals(c.verdict, "none");
  assertEquals(c.title, "0.1%라고 적혀 있지만, 이 성분(기타 레티노이드)은 아직 연구로 확인된 함량을 정리하지 않았어요");
});
import { CONCERN } from "../data/concerns.ts";
import type { ConcernId } from "../data/concerns.ts";

Deno.test("고민 8개 키워드가 각각 예시 말을 알아듣는다", () => {
  const sample: Record<ConcernId, string> = {
    acne: "턱에 뾰루지", dry: "세안 후 당김", sens: "바르면 따가워요", tone: "기미가 있어요",
    oil: "개기름이 많아요", red: "홍조가 심해요", pore: "모공이 커요", wrinkle: "눈가 주름",
  };
  for (const [id, text] of Object.entries(sample) as [ConcernId, string][]) {
    assertEquals([id, CONCERN[id].kw.test(text)], [id, true]);
  }
});
Deno.test("갈래 키워드: 고민마다 하나씩", () => {
  const refOf = (text: string, id: ConcernId) => concernsFromText(text).find((c) => c.id === id)?.ref;
  assertEquals(refOf("고름 잡힌 여드름", "acne"), "고름이 잡힘");
  assertEquals(refOf("겉은 번들거리는데 속은 당겨요", "dry"), "겉은 번들, 속은 당김");
  assertEquals(refOf("새 제품 쓰면 따가워요", "sens"), "새 제품 쓸 때만");
  assertEquals(refOf("갈색 자국이 남아요", "tone"), "갈색 자국");
});
