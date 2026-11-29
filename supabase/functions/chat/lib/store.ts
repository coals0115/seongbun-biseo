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
  products(filter?: { cat?: string }): Promise<Product[]>;
  productsByIds(ids: string[]): Promise<Product[]>;
  findProduct(query: string): Promise<Product | null>;
  searchDocs(vec: number[], k: number, kinds?: string[]): Promise<DocHit[]>;
  userRules(): Promise<RuleId[]>;
  shelfIds(): Promise<string[]>;
  /** 식약처 허가 일반의약품 외용제(drugs 표) */
  drugs(): Promise<Drug[]>;
}

export const byId = (
  x: { id: string },
  y: { id: string },
): number => (x.id < y.id ? -1 : x.id > y.id ? 1 : 0);

const RULE_IDS: ReadonlySet<string> = new Set<RuleId>([
  "frag",
  "come",
  "alc",
  "talc",
  "ster",
]);
/** DB·입력에서 온 규칙 이름 중 아는 것만, 중복 없이 */
export const toRuleIds = (xs: readonly string[] | null | undefined): RuleId[] =>
  [...new Set((xs ?? []).filter((x) => RULE_IDS.has(x)))] as RuleId[];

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
  return {
    products: (filter) =>
      Promise.resolve(
        filter?.cat ? all.filter((p) => p.cat === filter.cat) : [...all],
      ),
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
    searchDocs: (vec, k, kinds) =>
      Promise.resolve(
        docs
          .filter((d) => !kinds || kinds.includes(d.kind))
          .map(({ vec: v, ...d }) => ({ ...d, similarity: cosine(vec, v) }))
          .sort((x, y) => y.similarity - x.similarity || byId(x, y))
          .slice(0, k),
      ),
    userRules: () => Promise.resolve(toRuleIds(user.rules)),
    shelfIds: () => Promise.resolve([...user.shelf]),
    drugs: () => Promise.resolve([...drugs]),
  };
}
