import { assertEquals } from "jsr:@std/assert@1";
import { cosmeticIngsForCare, evidenceIngsFor } from "./care_cosmetics.ts";
import { commonNameOf } from "./lookup.ts";

Deno.test("여드름 고민: 근거 정리에 여드름 줄이 근거 있음인 성분은 살리실릭애씨드뿐", () => {
  assertEquals(evidenceIngsFor("acne"), [{ inci: "살리실릭애씨드", name: "살리실산", topicId: "bha" }]);
});

Deno.test("처치 상태: 좁쌀·블랙헤드만 화장품 성분으로 잇는다", () => {
  assertEquals(cosmeticIngsForCare("white").map((x) => x.inci), ["살리실릭애씨드"]);
  for (const s of ["red", "pus", "deep", "popped"] as const) assertEquals(cosmeticIngsForCare(s), []);
});

Deno.test("흔히 부르는 이름: 근거 정리 이름이 전성분 표기와 다를 때만", () => {
  assertEquals(commonNameOf("살리실릭애씨드"), "살리실산");
  assertEquals(commonNameOf("소듐하이알루로네이트"), "히알루론산");
  assertEquals(commonNameOf("소듐디엔에이"), "PDRN");
  assertEquals(commonNameOf("아스코빅애씨드"), "비타민C");
  // 이름이 같거나, 형태가 다른 성분(레티닐팔미테이트는 레티놀이 아니다)에는 붙이지 않는다
  assertEquals(commonNameOf("레티놀"), null);
  assertEquals(commonNameOf("나이아신아마이드"), null);
  assertEquals(commonNameOf("레티닐팔미테이트"), null);
  assertEquals(commonNameOf("판테놀"), null);
  assertEquals(commonNameOf("정제수"), null);
});
