import { ACT, FORM } from "../data/forms.ts";
import { CONCERN } from "../data/concerns.ts";
import { ALIASES } from "../data/ingredients.ts";

const norm = (s: string): string => s.replace(/\s+/g, "").toLowerCase();

const dedupe = (xs: string[]): string[] => [...new Set(xs)];

// 전성분 표기로 알려진 이름: 정규화한 형태 → 원래 표기
const KNOWN = new Map<string, string>();
const addKnown = (name: string) => {
  const k = norm(name);
  if (!KNOWN.has(k)) KNOWN.set(k, name);
};
for (const group of Object.values(FORM)) Object.keys(group).forEach(addKnown);
for (const list of Object.values(ACT)) list.forEach(addKnown);
for (const c of Object.values(CONCERN)) c.ings.forEach(addKnown);
for (const list of Object.values(ALIASES)) list.forEach(addKnown);

const ALIAS_MAP = new Map<string, string[]>();
for (const [k, v] of Object.entries(ALIASES)) ALIAS_MAP.set(norm(k), dedupe(v));

/** 사용자가 쓴 성분 이름을 전성분 표기 목록으로. 모르면 [] (추측하지 않는다). */
export function normalizeIngredient(input: string): string[] {
  const k = norm(input);
  if (!k) return [];
  const known = KNOWN.get(k);
  if (known !== undefined) return [known];
  return [...(ALIAS_MAP.get(k) ?? [])];
}
