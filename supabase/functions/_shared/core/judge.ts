import type { Level, Product } from "./types.ts";
import { GOOD, RULES, SAFETY } from "../data/rules.ts";
import type { Rule, RuleId } from "../data/rules.ts";

export interface Judgement {
  level: Level;
  found: { rule: Rule; items: string[] }[];
  good: string[];
}

/** 내 기준 판정. SAFETY는 `on`과 상관없이 늘 적용한다. out이 cut보다 앞선다. */
export function judge(p: Product, on: ReadonlySet<RuleId>): Judgement {
  const found: Judgement["found"] = [];
  for (const rule of [...SAFETY, ...RULES]) {
    if (!rule.locked && !on.has(rule.id)) continue;
    const items = [...new Set(p.inci.filter((i) => rule.hits.includes(i)))];
    if (items.length) found.push({ rule, items });
  }
  const level: Level = found.some((f) => f.rule.kind === "out") ? "out" : found.length ? "cut" : "pass";
  return { level, found, good: p.inci.filter((i) => GOOD.includes(i)) };
}
