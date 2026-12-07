import type { Level, Product } from "./types.ts";
import { activeRules, GOOD, ruleMatches } from "../data/rules.ts";
import type { Rule, RuleId } from "../data/rules.ts";

export interface Judgement {
  level: Level;
  found: { rule: Rule; items: string[] }[];
  good: string[];
}

/** 전성분 목록을 기준 목록으로 판정한다. out이 cut보다 앞선다 */
export function judgeInci(inci: readonly string[], rules: readonly Rule[]): Judgement {
  const found: Judgement["found"] = [];
  for (const rule of rules) {
    const items = [...new Set(inci.filter((i) => ruleMatches(rule, i)))];
    if (items.length) found.push({ rule, items });
  }
  const level: Level = found.some((f) => f.rule.kind === "out") ? "out" : found.length ? "cut" : "pass";
  return { level, found, good: inci.filter((i) => GOOD.includes(i)) };
}

// 같은 기준 묶음(Set)으로 제품 수천 개를 판정하므로, 묶음마다 기준 목록을 한 번만 만든다
const cache = new Map<string, Rule[]>();
function rulesFor(on: ReadonlySet<RuleId>): Rule[] {
  const key = [...on].join("\n");
  let rules = cache.get(key);
  if (!rules) {
    if (cache.size > 50) cache.clear();
    rules = activeRules(on);
    cache.set(key, rules);
  }
  return rules;
}

/** 내 기준 판정. SAFETY는 `on`과 상관없이 늘 적용한다. out이 cut보다 앞선다. */
export function judge(p: Product, on: ReadonlySet<RuleId>): Judgement {
  return judgeInci(p.inci, rulesFor(on));
}
