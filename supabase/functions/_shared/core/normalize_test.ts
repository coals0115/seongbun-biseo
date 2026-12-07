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
Deno.test("전성분 표기는 그대로", () => assertEquals(normalizeIngredient("아젤라익애씨드"), ["아젤라익애씨드"]));
Deno.test("옛 이름·줄임말은 표준명으로", () => {
  assertEquals(normalizeIngredient("아젤라익산"), ["아젤라익애씨드"]);
  assertEquals(normalizeIngredient("BHA"), ["살리실릭애씨드"]);
  assertEquals(normalizeIngredient("히알루론산").includes("소듐하이알루로네이트"), true);
});
Deno.test("모르는 이름은 추측하지 않는다", () => assertEquals(normalizeIngredient("유니콘추출물"), []));
Deno.test("레티날은 실데이터 표기 「레틴알」까지 돌려준다", () => {
  assertEquals(normalizeIngredient("레틴알").includes("레티날"), true);
  assertEquals(normalizeIngredient("레티날").includes("레틴알"), true);
  assertEquals(normalizeIngredient("retinal").includes("레틴알"), true);
  assertEquals(normalizeIngredient("레티노이드").includes("레틴알"), true);
});
Deno.test("묶음 별칭: 무기자차·유기자차·콜라겐·펩타이드·어성초·티트리·글루타치온", () => {
  assertEquals(normalizeIngredient("무기자차"), ["징크옥사이드", "티타늄디옥사이드"]);
  assertEquals(normalizeIngredient("유기자차").includes("에칠헥실메톡시신나메이트"), true);
  assertEquals(normalizeIngredient("징크옥사이드"), ["징크옥사이드"]);
  assertEquals(normalizeIngredient("콜라겐")[0], "하이드롤라이즈드콜라겐");
  assertEquals(normalizeIngredient("펩타이드").includes("아세틸헥사펩타이드-8"), true);
  assertEquals(normalizeIngredient("어성초")[0], "약모밀추출물");
  assertEquals(normalizeIngredient("티트리").includes("티트리잎오일"), true);
  assertEquals(normalizeIngredient("글루타치온"), ["글루타티온"]);
  assertEquals(normalizeIngredient("스쿠알란")[0], "스쿠알란");
});
Deno.test("뒤에 붙은 「성분」·「추출물」은 떼고 찾는다", () => {
  assertEquals(normalizeIngredient("징크옥사이드 성분"), ["징크옥사이드"]);
  assertEquals(normalizeIngredient("어성초 추출물")[0], "약모밀추출물");
  assertEquals(normalizeIngredient("병풀추출물"), ["병풀추출물"]);
});
Deno.test("「비타민씨」도 비타민C로", () => assertEquals(normalizeIngredient("비타민씨")[0], "아스코빅애씨드"));
Deno.test("자모가 풀린(NFD) 입력도 알아듣는다", () => {
  assertEquals(normalizeIngredient("니아신아마이드".normalize("NFD")), ["나이아신아마이드"]);
  assertEquals(normalizeIngredient("레티놀".normalize("NFD")), ["레티놀"]);
});
