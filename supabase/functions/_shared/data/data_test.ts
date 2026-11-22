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
