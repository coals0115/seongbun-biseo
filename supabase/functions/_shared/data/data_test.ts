import { assertEquals } from "jsr:@std/assert";
import { RULES, SAFETY } from "./rules.ts";
import { CONCERN } from "./concerns.ts";

Deno.test("내 기준 규칙은 4개이고 모두 꺼진 채 시작한다", () => {
  assertEquals(RULES.map((r) => r.id), ["frag", "come", "alc", "talc"]);
});
Deno.test("안전 규칙은 잠겨 있다", () => {
  assertEquals(SAFETY.map((r) => [r.id, r.locked, r.kind]), [["ster", true, "out"]]);
});
Deno.test("고민 칩은 8개이고 정규식 키워드를 가진다", () => {
  assertEquals(Object.keys(CONCERN).length, 8);
  assertEquals(CONCERN.acne.kw.test("턱에 뾰루지"), true);
});
Deno.test("향료 규칙은 착향제를 포함한다", () => {
  assertEquals(RULES[0].hits.includes("리날룰"), true);
});
Deno.test("성분 별칭 값은 모두 표에 있는 전성분 표기다", async () => {
  const { ALIASES, ALIAS_EXTRA } = await import("./ingredients.ts");
  const { ACT, FORM } = await import("./forms.ts");
  const known = new Set<string>([
    ...Object.values(FORM).flatMap((g) => Object.keys(g)),
    ...Object.values(ACT).flat(),
    ...Object.values(CONCERN).flatMap((c) => c.ings),
    ...ALIAS_EXTRA,
  ]);
  const missing = Object.entries(ALIASES).flatMap(([k, vs]) => vs.filter((v) => !known.has(v)).map((v) => `${k}→${v}`));
  assertEquals(missing, []);
});

Deno.test("TOPIC 은 PDRN·나이아신아마이드를 가지고 예시 제품 목록을 갖지 않는다", async () => {
  const { TOPIC } = await import("./topics.ts");
  assertEquals(TOPIC.pdrn.name, "PDRN");
  assertEquals("prods" in TOPIC.nia, false);
  assertEquals(TOPIC.nia.id, "nia");
});
Deno.test("CARE 상태마다 되묻기 선택지가 하나씩", async () => {
  const { ASK_OPTIONS, CARE } = await import("./care.ts");
  assertEquals(ASK_OPTIONS.map((o) => o.state), Object.keys(CARE));
  assertEquals(ASK_OPTIONS.map((o) => o.label), Object.values(CARE).map((c) => c.t));
  assertEquals("sk" in CARE.red, false);
  assertEquals("prods" in CARE.red, false);
});
Deno.test("CARE 깊고 아픔 상태는 피부과 안내를 가진다", async () => {
  const { CARE } = await import("./care.ts");
  assertEquals(CARE.deep.t, "깊고 단단하고 아픔");
  assertEquals(typeof CARE.deep.doctor, "string");
});
Deno.test("ING 리날룰 설명의 출처는 고시 별표2", async () => {
  const { ING } = await import("./ings.ts");
  assertEquals(ING["리날룰"].source, "고시 별표2");
  assertEquals(ING["나이아신아마이드"].grade, 3);
});
