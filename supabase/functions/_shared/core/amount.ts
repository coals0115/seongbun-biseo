import type { Product } from "./types.ts";
import { FORM, GOSI, RANGE } from "../data/forms.ts";

type FormAct = "vc" | "ret" | "nia";
const FORM_ACTS: FormAct[] = ["vc", "ret", "nia"];

/** 전성분에서 그 활성 형태에 해당하는 첫 성분을 찾는다 */
export function formOf(p: Product, a: FormAct): { ing: string; form: string } | null {
  if (!p.inci) return null;
  for (const i of p.inci) {
    if (FORM[a][i]) return { ing: i, form: FORM[a][i] };
  }
  return null;
}

/** 주 성분: 제품명에 나온 성분(p.pa)을 먼저, 그 형태가 전성분에 없으면 전성분에서 찾는다 */
export function primaryAct(p: Product): FormAct | null {
  if (p.pa && formOf(p, p.pa)) return p.pa;
  return FORM_ACTS.find((a) => formOf(p, a)) ?? null;
}

/**
 * 표시 함량(pct)은 제품명에 나온 성분(p.pa)의 함량이다. 주 성분이 다른 성분으로 넘어가면
 * 그 함량이 아니므로 null. 0.01% 미만은 깨진 값으로 보고 null
 */
export function pctFor(p: Product, ing: string): number | null {
  const pa = primaryAct(p);
  if (!pa || pa !== p.pa || formOf(p, pa)!.ing !== ing) return null;
  if (p.pct != null && p.pct < 0.01) return null;
  return p.pct;
}

export function isKnown(p: Product, ing: string): boolean {
  return !!p.ml && (pctFor(p, ing) != null || p.fn === ing);
}

export function rangeOf(
  p: Product,
  ing: string,
): { inRange: boolean; label: "근거 범위 안" | "이 함량 연구 없음" } | null {
  const r = RANGE[ing];
  const pc = pctFor(p, ing);
  if (pc == null) return p.fn === ing ? { inRange: true, label: "근거 범위 안" } : null;
  if (!r) return null;
  return pc < r[0] || pc > r[1]
    ? { inRange: false, label: "이 함량 연구 없음" }
    : { inRange: true, label: "근거 범위 안" };
}

export function amountText(p: Product, ing: string): string {
  const pc = pctFor(p, ing);
  return pc != null ? `${pc}%` : p.fn === ing ? `기능성(${GOSI[ing]})` : "함량 모름";
}
