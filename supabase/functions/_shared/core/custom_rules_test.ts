import { assertEquals } from "jsr:@std/assert";
import { judge, judgeInci } from "./judge.ts";
import { activeRules, canonName, customRule, customRuleId, EXTRA_RULES, isRuleId, ruleMatches } from "../data/rules.ts";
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

Deno.test("이름 맞추기: 띄어 쓴 이름도 걸리고, 걸린 성분은 전성분에 적힌 이름 그대로 보여 준다", () => {
  const on = new Set<RuleId>(["frag", "alc", "talc", "phenoxy", "sulfate", "mineral"]);
  const j = judge(p(["정제수", "변성 알코올", "페녹시 에탄올", "소듐 라우릴 설페이트", "미네랄 오일"]), on);
  assertEquals(j.level, "cut");
  assertEquals(
    j.found.map((f) => [f.rule.id, f.items]),
    [["alc", ["변성 알코올"]], ["sulfate", ["소듐 라우릴 설페이트"]], ["mineral", ["미네랄 오일"]], ["phenoxy", ["페녹시 에탄올"]]],
  );
});

Deno.test("이름 맞추기: 옛 표기도 걸린다", () => {
  const on = new Set<RuleId>(["frag", "talc", "silicone", "mineral"]);
  const hit = (name: string) => judge(p(["정제수", name]), on).found.map((f) => f.rule.id);
  assertEquals(hit("디메치콘"), ["silicone"]);
  assertEquals(hit("페트로라툼"), ["mineral"]);
  assertEquals(hit("유동파라핀"), ["mineral"]);
  assertEquals(hit("탈크"), ["talc"]);
  assertEquals(hit("리나룰"), ["frag"]);
  assertEquals(hit("시트로넬롤"), ["frag"]);
  assertEquals(hit("알파-이소메칠이오논"), ["frag"]);
  assertEquals(judge(p(["정제수", "리나룰"]), on).found[0].items, ["리나룰"]);
  // 이름만 비슷한 다른 성분은 안 걸린다
  for (const n of ["탈크릴렌", "티타늄디옥사이드", "소듐하이알루로네이트", "프로필렌글리콜"]) assertEquals(hit(n), [], n);
});

Deno.test("canonName: 공백을 없애고 옛 표기를 표준명으로 바꾼다. 표준명은 그대로 둔다", () => {
  assertEquals(canonName("디메치콘"), "다이메티콘");
  assertEquals(canonName("변성 알코올"), "변성알코올");
  assertEquals(canonName("세틸 알콜"), "세틸알코올");
  assertEquals(canonName("프로필렌글리콜"), "프로필렌글라이콜");
  assertEquals(canonName("트리메칠실록시실리케이트"), "트라이메칠실록시실리케이트");
  for (const n of ["다이메티콘", "정제수", "나이아신아마이드", "알파-아이소메틸아이오논", "티타늄디옥사이드"]) assertEquals(canonName(n), n);
});

Deno.test("내가 고른 성분: 표준명으로 넣어도 옛 표기를, 옛 표기로 넣어도 표준명을 잡는다", () => {
  const mine = (name: string) => new Set<RuleId>([customRuleId(name, "out")]);
  assertEquals(judge(p(["정제수", "디메치콘"]), mine("다이메티콘")).level, "out");
  assertEquals(judge(p(["정제수", "다이메티콘"]), mine("디메치콘")).level, "out");
  assertEquals(judge(p(["정제수", "부틸렌 글라이콜"]), mine("부틸렌글라이콜")).level, "out");
  assertEquals(judge(p(["정제수", "부틸렌글리콜"]), mine("부틸렌글라이콜")).level, "out");
  // 이름이 그 성분으로 시작하는 다른 성분은 안 잡는다(정확히 같은 이름만)
  assertEquals(judge(p(["정제수", "다이메티콘올"]), mine("다이메티콘")).level, "pass");
});

Deno.test("판정 결과는 같은 기준 묶음으로 여러 번 불러도 같다(이름 표를 다시 써도)", () => {
  const on = new Set<RuleId>(["frag", "silicone"]);
  const prod = p(["정제수", "다이메티콘", "향료", "리모넨", "다이메티콘", "나이아신아마이드"]);
  const a = judge(prod, on);
  const b = judge(prod, on);
  assertEquals(a.level, "out");
  assertEquals(a.found.map((f) => [f.rule.id, f.items]), [["frag", ["향료", "리모넨"]], ["silicone", ["다이메티콘"]]]);
  assertEquals(b.found.map((f) => [f.rule.id, f.items]), a.found.map((f) => [f.rule.id, f.items]));
  assertEquals(a.good, ["나이아신아마이드"]);
  // 기준을 바꾸면 결과도 바뀐다
  assertEquals(judge(prod, new Set<RuleId>(["silicone"])).level, "cut");
});
