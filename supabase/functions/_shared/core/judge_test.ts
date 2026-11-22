import { assertEquals } from "jsr:@std/assert";
import { loadProducts } from "./testdata/load.ts";
import { judge } from "./judge.ts";
import type { RuleId } from "../data/rules.ts";

const P = loadProducts();
const ALL = new Set<RuleId>(["frag", "come", "alc", "talc"]);
Deno.test("착향제가 있으면 제외", () => {
  const j = judge(P["A000000246297"], ALL); // 라벤더오일(에센셜오일)·리날룰
  assertEquals(j.level, "out");
  assertEquals(j.found.map((f) => [f.rule.id, f.items]), [["frag", ["라벤더오일", "리날룰"]]]);
});
Deno.test("변성알코올은 감점", () => assertEquals(judge(P["A000000239660"], ALL).level, "cut"));
Deno.test("걸린 성분이 없으면 통과", () => assertEquals(judge(P["A000000225217"], ALL).level, "pass"));
Deno.test("규칙을 다 끄면 착향제 제품도 통과", () => assertEquals(judge(P["A000000246297"], new Set()).level, "pass"));
Deno.test("스테로이드는 규칙을 다 꺼도 제외", () => {
  const p = { ...P["A000000225217"], inci: ["히드로코르티손", "정제수"] };
  assertEquals(judge(p, new Set()).level, "out");
});
Deno.test("같은 성분이 여러 번 나와도 한 번만 센다", () => {
  const p = { ...P["A000000246297"], inci: ["리날룰", "정제수", "리날룰"] };
  assertEquals(judge(p, ALL).found[0].items, ["리날룰"]);
});
Deno.test("제외와 감점이 같이 걸리면 제외", () => {
  const j = judge({ ...P["A000000225217"], inci: ["변성알코올", "리날룰"] }, ALL);
  assertEquals(j.level, "out");
  assertEquals(j.found.map((f) => f.rule.id).sort(), ["alc", "frag"]);
});
Deno.test("통과 성분 목록(good)을 돌려준다", () => {
  assertEquals(judge(P["A000000225217"], new Set()).good, ["나이아신아마이드"]);
});
