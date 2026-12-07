import { assertEquals } from "jsr:@std/assert";
import { judge, judgeInci } from "./judge.ts";
import { activeRules, customRule, customRuleId, isRuleId, EXTRA_RULES, ruleMatches } from "../data/rules.ts";
import type { RuleId } from "../data/rules.ts";
import type { Product } from "./types.ts";

const p = (inci: string[]): Product => ({
  id: "X",
  name: "x",
  displayName: "x",
  brand: "b",
  price: 1,
  ml: null,
  cat: "세럼",
  kind: "화장품",
  fnAny: false,
  fn: null,
  pa: null,
  pct: null,
  inci,
  tags: [],
  url: "",
});

Deno.test("내가 고른 성분: 제외로 넣으면 그 성분이 든 제품이 제외", () => {
  const on = new Set<RuleId>([customRuleId("부틸렌글라이콜", "out")]);
  const j = judge(p(["정제수", "부틸렌글라이콜"]), on);
  assertEquals(j.level, "out");
  assertEquals(j.found[0].items, ["부틸렌글라이콜"]);
  assertEquals(j.found[0].rule.sub, "부틸렌글라이콜");
  assertEquals(judge(p(["정제수", "글리세린"]), on).level, "pass");
});

Deno.test("내가 고른 성분: 감점으로 넣으면 감점, 표기가 다른 같은 성분(에틸/에칠)도 잡는다", () => {
  const on = new Set<RuleId>([customRuleId("에틸헥실글리세린", "cut")]);
  assertEquals(judge(p(["에칠헥실글리세린"]), on).level, "cut");
});

Deno.test("기준 id 검사: 스위치 기준·안전 규칙·내가 고른 성분만 안다", () => {
  for (const id of ["frag", "ster", "paraben", "x:out:향료", "x:cut:탤크"]) assertEquals(isRuleId(id), true, id);
  for (const id of ["", "x:out:", "x:bad:향료", "drop table"]) assertEquals(isRuleId(id), false, id);
  assertEquals(customRule("x:out:  "), null);
});

Deno.test("골라 켜는 기준: 이름 목록과 정규식으로 묶음을 잡는다", () => {
  const by = (id: string) => EXTRA_RULES.find((r) => r.id === id)!;
  assertEquals(ruleMatches(by("paraben"), "에칠파라벤"), true);
  assertEquals(ruleMatches(by("silicone"), "다이메티콘/비닐다이메티콘크로스폴리머"), true);
  assertEquals(ruleMatches(by("peg"), "피이지-100스테아레이트"), true);
  assertEquals(ruleMatches(by("peg"), "피이지"), false);
  assertEquals(ruleMatches(by("dye"), "적색 227호"), true);
  assertEquals(ruleMatches(by("sulfate"), "소듐라우레스설페이트"), true);
  assertEquals(ruleMatches(by("sulfate"), "마그네슘설페이트"), false);
  assertEquals(ruleMatches(by("etoh"), "페녹시에탄올"), false);
  assertEquals(ruleMatches(by("mineral"), "미네랄오일"), true);
});

Deno.test("골라 켜는 기준은 켰을 때만, 감점으로 적용된다", () => {
  const prod = p(["정제수", "다이메티콘", "메틸파라벤"]);
  assertEquals(judge(prod, new Set<RuleId>()).level, "pass");
  const j = judge(prod, new Set<RuleId>(["silicone", "paraben"]));
  assertEquals(j.level, "cut");
  assertEquals(j.found.map((f) => f.rule.id).sort(), ["paraben", "silicone"]);
});

Deno.test("judgeInci: 전성분 목록만으로 판정한다(붙여 넣은 전성분용)", () => {
  const j = judgeInci(["정제수", "향료"], activeRules(new Set<RuleId>(["frag"])));
  assertEquals(j.level, "out");
});
