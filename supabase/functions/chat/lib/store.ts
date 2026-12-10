import { isRuleId } from "../../_shared/core/mod.ts";
import type { Drug, Product, RuleId } from "../../_shared/core/mod.ts";

export interface DocHit {
  id: string;
  docId: string;
  kind: string;
  title: string;
  url: string;
  content: string;
  similarity: number;
}

/** 도구가 쓰는 저장소. 테스트는 memoryStore, 함수는 supabaseStore(사용자 JWT 클라이언트) */
export interface Store {
  /** 제품 목록. limit 를 주면 인기순으로 그만큼만 */
  products(filter?: { cat?: string; limit?: number }): Promise<Product[]>;
  /** 전성분에 이 이름 중 하나라도 든 제품(종류로 좁힐 수 있다) */
  productsWithInci(incis: string[], cat?: string): Promise<Product[]>;
  /**
   * 사용자가 쓴 성분 이름 q 와 같거나 q 를 포함하는 전성분 표기 몇 개(같은 이름이 있으면 그것만).
   * 별칭 표(normalizeIngredient)가 모르는 성분을 찾을 때 쓴다. 없으면 []
   */
  ingredientNames(q: string): Promise<string[]>;
  productsByIds(ids: string[]): Promise<Product[]>;
  findProduct(query: string): Promise<Product | null>;
  searchDocs(vec: number[], k: number, kinds?: string[]): Promise<DocHit[]>;
  /** 벡터 순위와 낱말 순위를 RRF 로 합친 검색. similarity 는 searchDocs 처럼 코사인 값이다 */
  searchHybrid(query: string, vec: number[], k: number, kinds?: string[]): Promise<DocHit[]>;
  userRules(): Promise<RuleId[]>;
  shelfIds(): Promise<string[]>;
  /** 식약처 허가 일반의약품 외용제(drugs 표) */
  drugs(): Promise<Drug[]>;
  /** 질문 하나를 기록하고 최근 10분·24시간 질문 수(방금 것 포함)를 돌려준다 */
  askTick(): Promise<{ recent: number; day: number }>;
  /** 지난 24시간 내 물어보기가 쓴 토큰 합(하루 토큰 예산) */
  tokensToday(): Promise<number>;
}

/** ingredientNames 가 돌려주는 이름 수 */
export const NAMES_MAX = 8;

/** 성분 이름 질의를 검색 키로: NFC, 공백 제거, LIKE 특수 문자·괄호·쉼표 제거. 2자 미만이면 "" */
export function nameKey(q: string): string {
  const k = q.normalize("NFC").replace(/\s+/g, "").replace(/[%_\\,()*'"]/g, "").replace(/(성분|추출물)$/, "");
  return k.length >= 2 && k.length <= 40 ? k : "";
}

export const byId = (
  x: { id: string },
  y: { id: string },
): number => (x.id < y.id ? -1 : x.id > y.id ? 1 : 0);

/** DB·입력에서 온 규칙 이름 중 아는 것만(스위치 기준·안전 규칙·내가 고른 성분), 중복 없이 */
export const toRuleIds = (xs: readonly string[] | null | undefined): RuleId[] =>
  [...new Set((xs ?? []).filter(isRuleId))].slice(0, 200) as RuleId[];

/** 올리브영 링크(또는 `goodsNo=` 가 든 글)면 그 상품 번호 */
export function goodsNoOf(query: string): string | null {
  return query.match(/goodsNo=([A-Za-z0-9]+)/)?.[1] ?? null;
}

/**
 * 링크가 아닌 질의: 공백을 뺀 질의 글자가 displayName 에 모두 들어간 첫 제품(id 순).
 * 대소문자는 가리지 않는다
 */
export function matchByName(
  products: Product[],
  query: string,
): Product | null {
  const chars = [
    ...new Set([...query.normalize("NFC").toLowerCase().replace(/\s+/g, "")]),
  ];
  if (!chars.length) return null;
  return [...products].sort(byId).find((p) => {
    const name = p.displayName.normalize("NFC").toLowerCase();
    return chars.every((c) => name.includes(c));
  }) ?? null;
}

function cosine(a: number[], b: number[]): number {
  let dot = 0, na = 0, nb = 0;
  for (let i = 0; i < a.length; i++) {
    dot += a[i] * b[i];
    na += a[i] * a[i];
    nb += b[i] * b[i];
  }
  return na && nb ? dot / Math.sqrt(na * nb) : 0;
}

export function memoryStore(
  products: Product[],
  docs: (DocHit & { vec: number[] })[] = [],
  user: { rules: RuleId[]; shelf: string[] } = { rules: [], shelf: [] },
  drugs: Drug[] = [],
): Store {
  const all = [...new Map(products.map((p) => [p.id, p])).values()].sort(byId);
  const ix = new Map(all.map((p) => [p.id, p]));
  const nearest = (vec: number[], kinds?: string[]): DocHit[] =>
    docs
      .filter((d) => !kinds || kinds.includes(d.kind))
      .map(({ vec: v, ...d }) => ({ ...d, similarity: cosine(vec, v) }))
      .sort((x, y) => y.similarity - x.similarity || byId(x, y));
  return {
    products: (filter) => {
      const list = filter?.cat ? all.filter((p) => p.cat === filter.cat) : [...all];
      if (filter?.limit == null) return Promise.resolve(list);
      const rank = (p: Product) => p.rank ?? 1e9;
      return Promise.resolve([...list].sort((x, y) => rank(x) - rank(y) || byId(x, y)).slice(0, filter.limit));
    },
    productsWithInci: (incis, cat) => {
      const want = new Set(incis);
      return Promise.resolve(all.filter((p) => (!cat || p.cat === cat) && p.inci.some((i) => want.has(i))));
    },
    ingredientNames: (q) => {
      const k = nameKey(q);
      if (!k) return Promise.resolve([]);
      const count = new Map<string, number>();
      for (const p of all) for (const i of new Set(p.inci)) count.set(i, (count.get(i) ?? 0) + 1);
      if (count.has(k)) return Promise.resolve([k]);
      const low = k.toLowerCase();
      const hits = [...count.entries()].filter(([name]) => name.toLowerCase().includes(low))
        .sort((x, y) => y[1] - x[1] || x[0].localeCompare(y[0], "ko"));
      return Promise.resolve(hits.slice(0, NAMES_MAX).map(([name]) => name));
    },
    productsByIds: (ids) =>
      Promise.resolve(
        [...new Set(ids)].map((id) => ix.get(id)).filter((p): p is Product =>
          !!p
        ).sort(byId),
      ),
    findProduct: (query) => {
      const no = goodsNoOf(query);
      return Promise.resolve(no ? ix.get(no) ?? null : matchByName(all, query));
    },
    searchDocs: (vec, k, kinds) => Promise.resolve(nearest(vec, kinds).slice(0, k)),
    // 테스트용 간단한 흉내(낱말 수만 센다). 실제 규칙은 마이그레이션 20261211010000_hybrid.sql
    searchHybrid: (query, vec, k, kinds) => {
      const byVec = nearest(vec, kinds);
      const words = query.normalize("NFC").toLowerCase().split(/\s+/).filter((w) => w.length >= 2);
      const score = (d: DocHit) => words.filter((w) => `${d.title} ${d.content}`.toLowerCase().includes(w)).length;
      const byWord = byVec.filter((d) => score(d) > 0).sort((x, y) => score(y) - score(x));
      const rrf = (d: DocHit) =>
        [byVec, byWord].reduce((s, list) => s + (list.includes(d) ? 1 / (61 + list.indexOf(d)) : 0), 0);
      return Promise.resolve([...byVec].sort((x, y) => rrf(y) - rrf(x)).slice(0, k));
    },
    userRules: () => Promise.resolve(toRuleIds(user.rules)),
    shelfIds: () => Promise.resolve([...user.shelf]),
    drugs: () => Promise.resolve([...drugs]),
    askTick: () => Promise.resolve({ recent: 1, day: 1 }),
    tokensToday: () => Promise.resolve(0),
  };
}
