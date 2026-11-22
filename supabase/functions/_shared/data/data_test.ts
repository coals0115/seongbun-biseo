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
Deno.test("향료 규칙은 고시 별표 2의 알레르기 유발성분 25종과 향료를 다 가진다", async () => {
  const { FRAG_ALLERGENS } = await import("./rules.ts");
  assertEquals(FRAG_ALLERGENS.length, 25);
  for (const n of ["향료", ...FRAG_ALLERGENS]) assertEquals(RULES[0].hits.includes(n), true, n);
  assertEquals(RULES[0].hits.includes("메틸2-옥티노에이트"), true);
});
Deno.test("향료 규칙은 판정표가 에센셜오일로 적은 이름을 가진다", () => {
  for (const n of ["라벤더오일", "다마스크장미꽃오일", "베르가모트오일"]) assertEquals(RULES[0].hits.includes(n), true, n);
});
Deno.test("면포 규칙은 이소·아이소, 에틸·에칠 표기를 둘 다 찾는다", () => {
  const come = RULES.find((r) => r.id === "come")!.hits;
  for (const n of ["아이소프로필미리스테이트", "이소프로필미리스테이트", "에틸헥실팔미테이트", "에칠헥실팔미테이트", "아이소세틸스테아레이트", "라놀린"]) {
    assertEquals(come.includes(n), true, n);
  }
});
Deno.test("표기 변형은 이소↔아이소·에틸↔에칠·메틸↔메칠·띄어쓰기를 만든다", async () => {
  const { spellingVariants } = await import("./rules.ts");
  assertEquals(spellingVariants("아이소프로필미리스테이트").sort(), ["아이소프로필미리스테이트", "이소프로필미리스테이트"]);
  assertEquals(spellingVariants("메틸 2-옥티노에이트").includes("메칠2-옥티노에이트"), true);
});
Deno.test("향료 규칙 이름은 에센셜오일까지 말하고 「25종」만이라고 하지 않는다", () => {
  const frag = RULES.find((r) => r.id === "frag")!;
  assertEquals(frag.label, "향료·착향제·에센셜오일 제외");
  assertEquals(frag.label.includes("25종"), false);
});
