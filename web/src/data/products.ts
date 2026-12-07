import { useCallback, useEffect, useState } from "react";
import type { Product } from "@core/mod.ts";
import { PRODUCT_COLS, rowToProduct, type ProductRow } from "./rowToProduct";
import { decodeIndex, type ProductIndex } from "@core/index_codec.ts";
import { supabase, supabaseUrl } from "../lib/supabase";

const PAGE = 1000;

// 같은 cat 은 한 번만 읽는다(진행 중인 읽기도 공유). 실패하면 캐시에서 뺀다.
const cache = new Map<string, Promise<Product[]>>();

/** 제품 전체를 한 파일로 묶은 색인(scripts/build-index.ts 가 Storage 에 올린다). 없거나 못 읽으면 null */
async function fetchIndex(): Promise<Product[] | null> {
  try {
    // no-cache: 바뀌지 않았으면 서버가 304 로 답해 다시 받지 않는다
    const res = await fetch(`${supabaseUrl}/storage/v1/object/public/app/products-index.json`, { cache: "no-cache" });
    if (!res.ok) return null;
    const list = decodeIndex(await res.json() as ProductIndex);
    return list.length ? list : null;
  } catch {
    return null;
  }
}

async function fetchAll(cat?: string): Promise<Product[]> {
  if (!cat) {
    const fromIndex = await fetchIndex();
    if (fromIndex) return fromIndex;
  }
  const out: Product[] = [];
  for (let from = 0;; from += PAGE) {
    let q = supabase.from("products").select(PRODUCT_COLS).order("id");
    if (cat) q = q.eq("cat", cat);
    const { data, error } = await q.range(from, from + PAGE - 1);
    if (error) throw new Error(`products 읽기 실패: ${error.message}`);
    const rows = (data ?? []) as unknown as ProductRow[];
    out.push(...rows.map(rowToProduct));
    if (rows.length < PAGE) break;
  }
  return out;
}

export function loadProducts(filter?: { cat?: string }): Promise<Product[]> {
  const key = filter?.cat ?? "";
  let p = cache.get(key);
  if (!p) {
    p = fetchAll(filter?.cat);
    cache.set(key, p);
    p.catch(() => cache.delete(key));
  }
  return p;
}

/** 테스트용 */
export function clearProductCache(): void {
  cache.clear();
}

export function useProducts(filter?: { cat?: string }): {
  products: Product[];
  loading: boolean;
  error: string | null;
  /** 실패한 읽기를 다시 한다(실패한 읽기는 캐시에 남지 않는다) */
  reload(): void;
} {
  const cat = filter?.cat;
  const [nonce, setNonce] = useState(0);
  const [state, setState] = useState<{ products: Product[]; loading: boolean; error: string | null }>({
    products: [],
    loading: true,
    error: null,
  });
  useEffect(() => {
    let alive = true;
    setState((s) => ({ ...s, loading: true, error: null }));
    loadProducts({ cat }).then(
      (products) => alive && setState({ products, loading: false, error: null }),
      (e: Error) => alive && setState({ products: [], loading: false, error: e.message }),
    );
    return () => {
      alive = false;
    };
  }, [cat, nonce]);
  const reload = useCallback(() => setNonce((n) => n + 1), []);
  return { ...state, reload };
}

export function useProduct(id: string): {
  product: Product | null;
  loading: boolean;
  error: string | null;
} {
  const [state, setState] = useState<{ product: Product | null; loading: boolean; error: string | null }>({
    product: null,
    loading: true,
    error: null,
  });
  useEffect(() => {
    let alive = true;
    setState({ product: null, loading: true, error: null });
    (async () => {
      // 전체 목록이 이미 있으면 거기서 찾는다
      const all = cache.get("");
      if (all) {
        const hit = (await all.catch(() => [] as Product[])).find((p) => p.id === id);
        if (hit) return hit;
      }
      const { data, error } = await supabase.from("products").select(PRODUCT_COLS).eq("id", id)
        .maybeSingle();
      if (error) throw new Error(`products 읽기 실패: ${error.message}`);
      return data ? rowToProduct(data as unknown as ProductRow) : null;
    })().then(
      (product) => alive && setState({ product, loading: false, error: null }),
      (e: Error) => alive && setState({ product: null, loading: false, error: e.message }),
    );
    return () => {
      alive = false;
    };
  }, [id]);
  return state;
}

/** 올리브영 링크(또는 `goodsNo=` 가 든 글)면 그 상품 번호 */
export const goodsNoOf = (q: string): string | null =>
  q.match(/goodsNo=([A-Za-z0-9]+)/)?.[1] ?? null;

/** 이름·브랜드 부분 일치(대소문자 무시). 올리브영 링크면 상품 번호로 찾는다 */
export async function searchProducts(q: string, limit = 50): Promise<Product[]> {
  const text = q.trim();
  if (!text) return [];
  const no = goodsNoOf(text);
  if (no) {
    const { data, error } = await supabase.from("products").select(PRODUCT_COLS).eq("id", no);
    if (error) throw new Error(`products 검색 실패: ${error.message}`);
    return ((data ?? []) as unknown as ProductRow[]).map(rowToProduct);
  }
  // or() 문법을 깨는 글자와 ilike 와일드카드는 뺀다
  const safe = text.replace(/[,()%*_\\"]/g, " ").replace(/\s+/g, " ").trim();
  if (!safe) return [];
  const { data, error } = await supabase.from("products").select(PRODUCT_COLS)
    .or(`name.ilike.%${safe}%,brand.ilike.%${safe}%`).order("id").limit(limit);
  if (error) throw new Error(`products 검색 실패: ${error.message}`);
  return ((data ?? []) as unknown as ProductRow[]).map(rowToProduct);
}
