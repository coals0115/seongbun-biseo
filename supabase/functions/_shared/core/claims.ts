import type { Product } from "./types.ts";
import { CLAIM_RULES, SALES } from "../data/claims.ts";
import type { ClaimResult, ClaimRule } from "../data/claims.ts";

export type ClaimCheck = ClaimResult & { tag: string };

/** 제품 꼬리표 중 효능을 내세우는 말을 규칙에 맞춰 본다. 판매 문구는 거르고, 같은 규칙은 한 번만 */
export function claimsOf(p: Product): ClaimCheck[] {
  const out: ClaimCheck[] = [];
  const used = new Set<ClaimRule>();
  for (const tag of p.tags ?? []) {
    if (SALES.test(tag)) continue;
    const rule = CLAIM_RULES.find((c) => c.re.test(tag));
    if (rule && !used.has(rule)) {
      used.add(rule);
      out.push({ tag, ...rule.result(p) });
    }
  }
  return out;
}
