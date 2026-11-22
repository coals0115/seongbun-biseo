import type { Product } from "./types.ts";
import { CLAIM_RULES, CLAIM_TEXT, SALES } from "../data/claims.ts";
import type { ClaimId, ClaimResult } from "../data/claims.ts";
import { RANGE } from "../data/forms.ts";
import { formOf, pctFor, primaryAct, rangeOf } from "./amount.ts";

export type ClaimCheck = ClaimResult & { tag: string };

/** 함량 주장: 주 성분 함량을 근거 범위와 견준다. 범위 밖은 높은지·낮은지 나눠 말한다 */
function amountClaim(p: Product): ClaimResult {
  const T = CLAIM_TEXT.amount;
  const pa = primaryAct(p);
  const f = pa ? formOf(p, pa) : null;
  const pc = f ? pctFor(p, f.ing) : null;
  if (f && pc != null) {
    const rg = RANGE[f.ing];
    const inRange = rangeOf(p, f.ing)?.inRange;
    if (!rg || inRange == null) return T.noRange(pc, f.form);
    if (inRange) return T.inRange(pc, rg[2]);
    return pc > rg[1] ? T.above(pc, rg[0], rg[1], rg[2]) : T.below(pc, rg[0], rg[1]);
  }
  if (f && f.form === "순수 비타민C") return T.pureVc;
  return T.unknown;
}

function resultOf(id: ClaimId, p: Product): ClaimResult {
  switch (id) {
    case "whiten":
      return p.fnAny ? CLAIM_TEXT.whiten.fn : CLAIM_TEXT.whiten.notFn;
    case "wrinkle":
      return p.fnAny ? CLAIM_TEXT.wrinkle.fn : CLAIM_TEXT.wrinkle.notFn;
    case "amount":
      return amountClaim(p);
    default:
      return CLAIM_TEXT[id];
  }
}

/** 제품 꼬리표 중 효능을 내세우는 말을 규칙에 맞춰 본다. 판매 문구는 거르고, 같은 규칙은 한 번만 */
export function claimsOf(p: Product): ClaimCheck[] {
  const out: ClaimCheck[] = [];
  const used = new Set<ClaimId>();
  for (const tag of p.tags ?? []) {
    if (SALES.test(tag)) continue;
    const rule = CLAIM_RULES.find((c) => c.re.test(tag));
    if (rule && !used.has(rule.id)) {
      used.add(rule.id);
      out.push({ tag, ...resultOf(rule.id, p) });
    }
  }
  return out;
}
