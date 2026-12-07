import type { Product } from "./types.ts";
import { FORM, GOSI, RANGE, SPELLING } from "../data/forms.ts";

type FormAct = "vc" | "ret" | "nia";
const FORM_ACTS: FormAct[] = ["vc", "ret", "nia"];

/** 성분 이름과 그 다른 표기(레틴알↔레티날, 피나콜론↔피나코론) */
function spellingsOf(a: FormAct, ing: string): string[] {
  const m = SPELLING[a];
  const key = m[ing] ?? ing;
  return [key, ...Object.keys(m).filter((v) => m[v] === key)];
}

/**
 * 전성분에서 그 활성 형태에 해당하는 성분을 고른다. 제품명(머리말 뺀 이름, 그다음 머리말 포함 전체 이름)에
 * 이름이 나온 성분을 먼저 고르고, 없으면 전성분 순서의 첫 성분. 「레티놀」 제품인데 전성분에 HPR이 먼저
 * 나와도 레티놀로 비교해야 사용자가 고른 제품이 비교에서 빠지지 않는다
 */
export function formOf(p: Product, a: FormAct): { ing: string; form: string } | null {
  if (!p.inci) return null;
  const present = p.inci.filter((i) => FORM[a][i]);
  if (!present.length) return null;
  const named = (text: string | undefined) =>
    text ? present.find((i) => spellingsOf(a, i).some((s) => text.includes(s))) : undefined;
  const ing = named(p.displayName) ?? named(p.name) ?? present[0];
  return { ing, form: FORM[a][ing] };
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
): { inRange: boolean; label: "연구로 확인된 함량" | "이 함량으로 한 연구 없음" } | null {
  const r = RANGE[ing];
  const pc = pctFor(p, ing);
  if (pc == null) return p.fn === ing ? { inRange: true, label: "연구로 확인된 함량" } : null;
  if (!r) return null;
  return pc < r[0] || pc > r[1]
    ? { inRange: false, label: "이 함량으로 한 연구 없음" }
    : { inRange: true, label: "연구로 확인된 함량" };
}

export function amountText(p: Product, ing: string): string {
  const pc = pctFor(p, ing);
  return pc != null ? `${pc}%` : p.fn === ing ? `기능성 화장품 기준 ${GOSI[ing]}` : "함량 모름";
}
