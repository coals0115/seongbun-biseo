import { assertEquals } from "jsr:@std/assert";
import { loadProducts } from "./testdata/load.ts";
import { amountText, formOf, pctFor, rangeOf } from "./amount.ts";

const P = loadProducts();

Deno.test("더마팩토리 20%는 함량 확인, 근거 범위 밖", () => {
  const p = P["A000000225217"];
  assertEquals(pctFor(p, "나이아신아마이드"), 20);
  assertEquals(rangeOf(p, "나이아신아마이드"), { inRange: false, label: "이 함량으로 한 연구 없음" });
  assertEquals(amountText(p, "나이아신아마이드"), "20%");
});
Deno.test("디오디너리 레티놀 0.5%는 레티놀 형태, 범위(0.025-0.25%) 밖", () => {
  const p = P["A000000149966"];
  assertEquals(formOf(p, "ret"), { ing: "레티놀", form: "레티놀" });
  assertEquals(rangeOf(p, "레티놀")?.inRange, false);
});
Deno.test("0.01% 미만 함량은 깨진 값으로 보고 함량 모름", () => {
  const p = P["A000000254661"]; // pct 0.001
  const ing = formOf(p, "vc")!.ing;
  assertEquals(pctFor(p, ing), null);
  assertEquals(amountText(p, ing), "함량 모름");
});
Deno.test("제품명 성분(pa)과 다른 성분으로 넘어가면 그 함량을 붙이지 않는다", () => {
  // 이름은 레티노이드 0.1%인데 전성분에 레티노이드 형태가 없으면, 나이아신아마이드에 0.1%를 붙이면 안 된다
  const p = { ...P["A000000251856"], inci: ["정제수", "나이아신아마이드"] };
  assertEquals(pctFor(p, "나이아신아마이드"), null);
  assertEquals(amountText(p, "나이아신아마이드"), "함량 모름");
  assertEquals(rangeOf(p, "나이아신아마이드"), null);
});
Deno.test("실데이터 표기 「레틴알」·「하이드록시피나콜론레티노에이트」도 레티노이드 형태", () => {
  assertEquals(formOf(P["A000000254656"], "ret"), { ing: "레틴알", form: "레티날" });
  assertEquals(formOf(P["A000000251856"], "ret"), { ing: "하이드록시피나콜론레티노에이트", form: "기타 레티노이드" });
});
Deno.test("함량은 모르지만 기능성 고시 원료면 고시 함량으로 「연구로 확인된 함량」", () => {
  const p = P["A000000268189"]; // 이니스프리 비타민C 그린티 엔자임 세럼, pct 없음
  assertEquals(p.fn, "아스코빌테트라이소팔미테이트");
  assertEquals(rangeOf(p, p.fn!), { inRange: true, label: "연구로 확인된 함량" });
  assertEquals(amountText(p, p.fn!), "기능성 화장품 기준 2%");
});
Deno.test("제품명에 나온 형태를 전성분 순서보다 먼저 고른다 (HPR이 앞에 있어도 레티놀 제품은 레티놀)", async () => {
  const { isKnown } = await import("./amount.ts");
  for (const id of ["A000000268162", "A000000234085", "A000000269434"]) { // 269434는 머리말 [입문 레티놀]에만 나온다
    const p = P[id];
    assertEquals([id, formOf(p, "ret")], [id, { ing: "레티놀", form: "레티놀" }]);
    assertEquals([id, p.fn, isKnown(p, "레티놀")], [id, "레티놀", true]);
  }
});
Deno.test("이름에 어느 형태도 없으면 전성분 순서 그대로", () => {
  const p = { ...P["A000000268162"], name: "슈퍼바운스 세럼", displayName: "슈퍼바운스 세럼" };
  assertEquals(formOf(p, "ret")!.ing, "하이드록시피나콜론레티노에이트");
});
Deno.test("이름의 「레티날」은 전성분 표기 「레틴알」과 같은 것으로 본다", () => {
  const p = { ...P["A000000254656"], name: "레티날 세럼", displayName: "레티날 세럼", inci: ["레티놀", "레틴알"] };
  assertEquals(formOf(p, "ret"), { ing: "레틴알", form: "레티날" });
});
