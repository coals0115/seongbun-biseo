// 읽어 둔 제품의 전성분에서 만든 성분 이름 목록. 성분 검색·내가 고른 성분 자동 완성에 쓴다
import type { Product } from "@core/mod.ts";

export interface IngEntry {
  name: string;
  /** 이 성분이 든 제품 수 */
  n: number;
  /** 비교용: 공백 없는 소문자 */
  key: string;
}

export const ingKey = (s: string): string => s.normalize("NFC").replace(/\s+/g, "").toLowerCase();

const cache = new WeakMap<Product[], IngEntry[]>();

/** 많이 쓰이는 순 */
export function ingIndex(products: Product[]): IngEntry[] {
  let out = cache.get(products);
  if (out) return out;
  const m = new Map<string, number>();
  for (const p of products) for (const i of p.inci) m.set(i, (m.get(i) ?? 0) + 1);
  out = [...m].map(([name, n]) => ({ name, n, key: ingKey(name) })).sort((a, b) => b.n - a.n || (a.name < b.name ? -1 : 1));
  cache.set(products, out);
  return out;
}

/** 이름에 글자가 든 성분. 앞에서 시작하는 것 먼저, 그다음 많이 쓰이는 순 */
export function suggestIngredients(index: IngEntry[], q: string, limit = 8): IngEntry[] {
  const k = ingKey(q);
  if (!k) return [];
  const starts: IngEntry[] = [];
  const has: IngEntry[] = [];
  for (const e of index) {
    if (e.key.startsWith(k)) starts.push(e);
    else if (e.key.includes(k)) has.push(e);
    if (starts.length >= limit) break;
  }
  return [...starts, ...has].slice(0, limit);
}
