import type { Level, Product } from "./types.ts";
import { activeRules, GOOD, ruleMatches } from "../data/rules.ts";
import type { Rule, RuleId } from "../data/rules.ts";

export interface Judgement {
  level: Level;
  found: { rule: Rule; items: string[] }[];
  good: string[];
}

const GOOD_SET: ReadonlySet<string> = new Set(GOOD);
const NONE: readonly number[] = [];

// 성분 이름 하나가 어떤 기준에 걸리는지는 기준 목록마다 한 번만 계산한다(이름 → 걸린 기준의 순번).
// 제품은 수천~수만 개여도 성분 이름은 수천 개뿐이라, 두 번째 제품부터는 거의 표에서 찾기만 한다.
// 이름 맞추기(공백 없애기·옛 표기 → 표준명)는 ruleMatches 가 한다. 그래야 전성분 글자 색·성분 설명 시트와 판정이 같다
const hitMemo = new WeakMap<readonly Rule[], Map<string, readonly number[]>>();

function hitsOf(rules: readonly Rule[], memo: Map<string, readonly number[]>, name: string): readonly number[] {
  let hits = memo.get(name);
  if (!hits) {
    const ix: number[] = [];
    for (let r = 0; r < rules.length; r++) if (ruleMatches(rules[r], name)) ix.push(r);
    hits = ix.length ? ix : NONE;
    // 붙여 넣은 글에서 온 이름이 끝없이 쌓이지 않게 한다
    if (memo.size > 20000) memo.clear();
    memo.set(name, hits);
  }
  return hits;
}

/**
 * 전성분 목록을 기준 목록으로 판정한다. out이 cut보다 앞선다.
 * 띄어 쓴 이름(「변성 알코올」)과 옛 표기(「디메치콘」)도 걸리고, `found.items` 에는 전성분에 적힌 이름을 그대로 담는다
 */
export function judgeInci(inci: readonly string[], rules: readonly Rule[]): Judgement {
  let memo = hitMemo.get(rules);
  if (!memo) {
    memo = new Map();
    hitMemo.set(rules, memo);
  }
  // 기준 순번 → 걸린 성분(전성분에 나온 순서, 중복 없음)
  let byRule: Map<number, string[]> | null = null;
  const good: string[] = [];
  for (const name of inci) {
    if (GOOD_SET.has(name)) good.push(name);
    const hits = hitsOf(rules, memo, name);
    if (hits === NONE) continue;
    byRule ??= new Map();
    for (const r of hits) {
      const items = byRule.get(r);
      if (!items) byRule.set(r, [name]);
      else if (!items.includes(name)) items.push(name);
    }
  }
  const found: Judgement["found"] = byRule
    ? [...byRule].sort((a, b) => a[0] - b[0]).map(([r, items]) => ({ rule: rules[r], items }))
    : [];
  const level: Level = found.some((f) => f.rule.kind === "out") ? "out" : found.length ? "cut" : "pass";
  return { level, found, good };
}

// 같은 기준 묶음(Set)으로 제품 수천 개를 판정하므로, 묶음마다 기준 목록을 한 번만 만든다.
// 목록이 같은 배열이어야 위의 이름 표(hitMemo)도 묶음마다 하나로 남는다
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
