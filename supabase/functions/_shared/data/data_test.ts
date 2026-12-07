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
Deno.test("ING 리날룰 설명의 출처는 고시 별표2 이고, 화면에는 「식약처 기준」으로 적는다", async () => {
  const { ING } = await import("./ings.ts");
  assertEquals(ING["리날룰"].source, "식약처 기준");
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

Deno.test("prototype.json 의 화면 글은 덮어쓰는 표로 바꾼다: 낱말은 쉬운 말로, 수치는 그대로", async () => {
  const { EV, COMBO, SOLO } = await import("./combos.ts");
  const { CARE } = await import("./care.ts");
  const { SAFETY, RULES, customRule } = await import("./rules.ts");
  const { TOPIC } = await import("./topics.ts");
  assertEquals([EV.refuted, EV.form], ["흔한 말은 틀림", "만든 형태에 따라 다름"]);
  assertEquals(COMBO.map((c) => c.src), ["비교 연구 없음", "Martin 1998", "업체 시험 44명", "처음 나온 곳 확인 못 함"]);
  assertEquals(COMBO.find((c) => c.id === "bpo-ret")!.claim.startsWith("벤조일퍼옥사이드(BPO)와"), true);
  assertEquals(SOLO.find((c) => c.id === "aha-sun")!.say.startsWith("10% 글라이콜릭애씨드(AHA)를 4주 바른"), true);
  assertEquals(CARE.white.t, "하얀 좁쌀·블랙헤드");
  assertEquals(CARE.red.steps[1][0], "벤조일퍼옥사이드(BPO) 2.5%를 그 자리에만 바르기");
  assertEquals(CARE.deep.doctor!.startsWith("집에서 다루기 어려운 상태예요."), true);
  assertEquals(CARE.popped.asks[0][2], "무작위 시험 280명");
  assertEquals(SAFETY[0].label, "스테로이드 제외");
  assertEquals(RULES.find((r) => r.id === "come")!.sub, "여드름 피부용. 근거가 약해서 제외하지 않고 감점만 해요");
  assertEquals(customRule("x:out:부틸렌글라이콜")!.label, "내가 넣은 성분 제외");
  assertEquals(TOPIC.pdrn.rows.map((r) => [r[2], r[3]]), [
    ["완전히 회복한 사람이 37.3%였어요. 위약은 18.9%였어요", "무작위 시험 216명"],
    ["연구 9개(219명)가 있지만 연구의 질이 낮아요", "Lampridou 2024"],
    ["분자가 커서 피부에 잘 스며들지 못해요. 바르는 제품으로 효과를 본 좋은 연구는 찾지 못했어요", "분자 크기 기준"],
  ]);
  assertEquals(TOPIC.nia.rows[0][2], "2-5%에서 임상시험으로 확인됐어요");
  assertEquals(TOPIC.vc.rows[2][3], "임상시험 31건 묶음 분석");
  assertEquals(TOPIC.bha.caution, "바른 자리가 조금 따가운 사람도 있어요. 국내 화장품에는 0.5%까지만 넣을 수 있고(식약처 화장품 안전기준), 어린이용 제품에는 못 써요.");
  assertEquals(TOPIC.bha.range?.max, 2);
});
