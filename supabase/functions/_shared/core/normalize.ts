import { ACT, FORM } from "../data/forms.ts";
import { CONCERN } from "../data/concerns.ts";
import { ALIASES } from "../data/ingredients.ts";

/** 자모가 풀린(NFD) 입력도 같은 키가 되게 NFC로 맞춘 뒤 공백 제거·소문자 */
const norm = (s: string): string => s.normalize("NFC").replace(/\s+/g, "").toLowerCase();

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

/**
 * 사용자가 쓴 성분 이름을 전성분 표기 목록으로. 모르면 [] (추측하지 않는다).
 * 별칭을 먼저 본다: 「레티날」처럼 표기가 둘인 성분은 전성분 표기여도 두 표기를 다 돌려준다
 */
export function normalizeIngredient(input: string): string[] {
  const k = norm(input);
  if (!k) return [];
  // 「징크옥사이드 성분」, 「어성초 추출물」처럼 뒤에 붙는 말은 떼고 한 번 더 본다
  for (const key of new Set([k, k.replace(/(성분|추출물)$/, "")])) {
    if (!key) continue;
    const alias = ALIAS_MAP.get(key);
    if (alias) return [...alias];
    const known = KNOWN.get(key);
    if (known !== undefined) return [known];
  }
  return [];
}
