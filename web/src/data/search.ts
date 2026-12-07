// 제품 검색. 읽어 둔 제품 전체에서 브라우저가 바로 찾는다(서버 왕복 없음).
// 검색어를 띄어쓰기로 나눠, 모든 낱말이 「브랜드·이름」이나 「종류」나 「전성분」 중 하나에 맞아야 한다
import { normalizeIngredient, type Product } from "@core/mod.ts";

const norm = (s: string): string => s.normalize("NFC").toLowerCase();
const squash = (s: string): string => norm(s).replace(/\s+/g, "");

interface Keys {
  /** 브랜드 + 이름, 공백 없이 */
  name: string;
  cat: string;
}

const keys = new WeakMap<Product, Keys>();
function keysOf(p: Product): Keys {
  let k = keys.get(p);
  if (!k) {
    k = { name: squash(`${p.brand} ${p.displayName}`), cat: squash(p.cat) };
    keys.set(p, k);
  }
  return k;
}

/** 사용자가 쓰는 종류 이름 → 제품 종류 */
const CAT_WORDS: Record<string, string[]> = {
  "스킨": ["토너"],
  "토너": ["토너"],
  "앰플": ["세럼"],
  "에센스": ["세럼"],
  "세럼": ["세럼"],
  "수분크림": ["크림"],
  "선크림": ["선크림"],
  "썬크림": ["선크림"],
  "선블록": ["선크림"],
  "자외선차단제": ["선크림"],
  "클렌징": ["클렌저"],
  "클렌저": ["클렌저"],
  "세안제": ["클렌저"],
  "팩": ["마스크"],
  "마스크팩": ["마스크"],
};

export interface Hit {
  p: Product;
  /** 모든 낱말이 브랜드·이름에 있다(성분·종류로 맞은 낱말이 없다) */
  byName: boolean;
}

export interface SearchResult {
  hits: Hit[];
  /** 검색어 중 성분으로 읽은 낱말 → 전성분 표기 */
  ingredients: string[];
}

/**
 * 낱말마다: 브랜드·이름에 있나 → 종류 이름인가 → 성분 이름인가(별칭·정확한 표기 먼저, 그다음 전성분 표기에 글자가 든 것).
 * 성분 이름 맞추기는 낱말이 2글자 이상일 때만 한다
 */
export function searchProducts(products: Product[], query: string): SearchResult {
  const tokens = norm(query).split(/\s+/).filter(Boolean);
  if (!tokens.length) return { hits: [], ingredients: [] };
  const whole = squash(query);
  const ingredients = new Set<string>();
  const plan = tokens.map((t) => {
    const alias = normalizeIngredient(t);
    for (const a of alias) ingredients.add(a);
    return { t, cats: CAT_WORDS[t] ?? null, alias: new Set(alias) };
  });
  const hits: Hit[] = [];
  for (const p of products) {
    const k = keysOf(p);
    // 띄어쓰기를 다르게 쓴 검색어(「독도토너」 ↔ 「독도 토너」)는 붙여서 한 번 더 본다
    if (tokens.length > 1 && k.name.includes(whole)) {
      hits.push({ p, byName: true });
      continue;
    }
    let ok = true;
    let byName = true;
    for (const { t, cats, alias } of plan) {
      if (k.name.includes(t)) continue;
      byName = false;
      if (k.cat === t || cats?.includes(p.cat)) continue;
      if (alias.size && p.inci.some((i) => alias.has(i))) continue;
      if (t.length >= 2 && p.inci.some((i) => i.toLowerCase().includes(t))) continue;
      ok = false;
      break;
    }
    if (ok) hits.push({ p, byName });
  }
  return { hits, ingredients: [...ingredients] };
}

export type SortKey = "best" | "price" | "perMl";

const rankOf = (p: Product): number => p.rank ?? 1e9;
const perMl = (p: Product): number => (p.ml ? p.price / p.ml : Infinity);

/** 추천순: 이름에 맞은 것 → 판정(통과·감점·제외) → 인기순. 가격순·ml당 가격순은 제외 판정만 뒤로 */
export function sortHits<T extends { p: Product; byName: boolean; level: "pass" | "cut" | "out" }>(rows: T[], key: SortKey): T[] {
  const lv = { pass: 0, cut: 1, out: 2 } as const;
  const out = [...rows];
  if (key === "price") {
    return out.sort((a, b) => Number(a.level === "out") - Number(b.level === "out") || a.p.price - b.p.price || rankOf(a.p) - rankOf(b.p));
  }
  if (key === "perMl") {
    return out.sort((a, b) => Number(a.level === "out") - Number(b.level === "out") || perMl(a.p) - perMl(b.p) || rankOf(a.p) - rankOf(b.p));
  }
  return out.sort((a, b) =>
    Number(b.byName) - Number(a.byName) || lv[a.level] - lv[b.level] || rankOf(a.p) - rankOf(b.p) || a.p.price - b.p.price
  );
}
