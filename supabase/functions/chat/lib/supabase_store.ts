import type { SupabaseClient } from "@supabase/supabase-js";
import type { Drug, Product } from "../../_shared/core/mod.ts";
import {
  PRODUCT_COLS,
  type ProductRow,
  rowToProduct,
} from "../../_shared/core/row.ts";
import type { DocHit, Store } from "./store.ts";
import { byId, goodsNoOf, nameKey, NAMES_MAX, toRuleIds } from "./store.ts";

const COLS = PRODUCT_COLS;
const PAGE = 1000;
const toProduct = rowToProduct;

/**
 * 사용자 JWT 를 실은 클라이언트로 만든다. 개인 표(profiles·shelf_items)는 RLS 가 본인 행만 돌려준다
 */
export function supabaseStore(client: SupabaseClient): Store {
  /** match_documents·hybrid_documents 는 돌려주는 열이 같다 */
  const docRpc = async (name: string, args: Record<string, unknown>): Promise<DocHit[]> => {
    const { data, error } = await client.rpc(name, args);
    if (error) throw new Error(`${name} 실패: ${error.message}`);
    return ((data ?? []) as {
      id: string;
      doc_id: string;
      kind: string;
      title: string;
      url: string;
      content: string;
      similarity: number;
    }[]).map((r): DocHit => ({
      id: r.id,
      docId: r.doc_id,
      kind: r.kind,
      title: r.title,
      url: r.url,
      content: r.content,
      similarity: Number(r.similarity),
    }));
  };

  const products = async (filter?: { cat?: string; limit?: number }): Promise<Product[]> => {
    // limit 가 있으면 인기순으로 그만큼만 읽는다(제품이 수천 개라 종류 하나를 다 읽지 않는다)
    if (filter?.limit != null) {
      let q = client.from("products").select(COLS).order("rank", { ascending: true, nullsFirst: false }).order("id");
      if (filter.cat) q = q.eq("cat", filter.cat);
      const { data, error } = await q.limit(filter.limit);
      if (error) throw new Error(`products 읽기 실패: ${error.message}`);
      return ((data ?? []) as unknown as ProductRow[]).map(toProduct);
    }
    const out: Product[] = [];
    for (let from = 0;; from += PAGE) {
      let q = client.from("products").select(COLS).order("id");
      if (filter?.cat) q = q.eq("cat", filter.cat);
      const { data, error } = await q.range(from, from + PAGE - 1);
      if (error) throw new Error(`products 읽기 실패: ${error.message}`);
      const rows = (data ?? []) as unknown as ProductRow[];
      out.push(...rows.map(toProduct));
      if (rows.length < PAGE) break;
    }
    return out;
  };

  return {
    products,
    async productsWithInci(incis, cat) {
      if (!incis.length) return [];
      const out: Product[] = [];
      for (let from = 0;; from += PAGE) {
        let q = client.from("products").select(COLS).overlaps("inci", incis).order("id");
        if (cat) q = q.eq("cat", cat);
        const { data, error } = await q.range(from, from + PAGE - 1);
        if (error) throw new Error(`products 읽기 실패: ${error.message}`);
        const rows = (data ?? []) as unknown as ProductRow[];
        out.push(...rows.map(toProduct));
        if (rows.length < PAGE) break;
      }
      return out;
    },
    async ingredientNames(q) {
      const k = nameKey(q);
      if (!k) return [];
      // 성분 사전(ingredients 표, 2만 5천여 개)에서 이름이 같은 것, 없으면 그 낱말을 포함하는 이름 중 짧은 것부터
      const exact = await client.from("ingredients").select("name").eq("name", k).limit(1);
      if (exact.error) throw new Error(`ingredients 읽기 실패: ${exact.error.message}`);
      if (exact.data?.length) return [(exact.data[0] as { name: string }).name];
      const { data, error } = await client.from("ingredients").select("name").ilike("name", `%${k}%`).limit(200);
      if (error) throw new Error(`ingredients 읽기 실패: ${error.message}`);
      return ((data ?? []) as { name: string }[]).map((r) => r.name)
        .sort((x, y) => x.length - y.length || x.localeCompare(y, "ko"))
        .slice(0, NAMES_MAX);
    },
    async productsByIds(ids) {
      const want = [...new Set(ids)];
      if (!want.length) return [];
      const { data, error } = await client.from("products").select(COLS).in(
        "id",
        want,
      ).order("id");
      if (error) throw new Error(`products 읽기 실패: ${error.message}`);
      return ((data ?? []) as unknown as ProductRow[]).map(toProduct).sort(
        byId,
      );
    },
    async findProduct(query) {
      const no = goodsNoOf(query);
      if (no) {
        const { data, error } = await client.from("products").select(COLS).eq(
          "id",
          no,
        ).maybeSingle();
        if (error) throw new Error(`products 읽기 실패: ${error.message}`);
        return data ? toProduct(data as unknown as ProductRow) : null;
      }
      // 낱말이 모두 브랜드·이름에 든 제품 중 인기순 첫 번째(search_products RPC).
      // 없는 이름은 제품 표를 끝까지 훑는데, DB 가 식어 있으면 첫 번이 DB 시간 제한(57014)에 걸린다(2026-12-11 운영에서 재현).
      // 그때 읽은 것이 메모리에 남아 두 번째는 0.2초라 한 번만 다시 부른다
      const search = () => client.rpc("search_products", { q: query, lim: 1 });
      let { data, error } = await search();
      if (error?.code === "57014") ({ data, error } = await search());
      if (error) throw new Error(`search_products 실패: ${error.message}`);
      const rows = (data ?? []) as unknown as ProductRow[];
      return rows.length ? toProduct(rows[0]) : null;
    },
    searchDocs(vec, k, kinds) {
      return docRpc("match_documents", { query_embedding: JSON.stringify(vec), k, kinds: kinds?.length ? kinds : null });
    },
    searchHybrid(query, vec, k, kinds) {
      return docRpc("hybrid_documents", {
        query_text: query,
        query_embedding: JSON.stringify(vec),
        k,
        kinds: kinds?.length ? kinds : null,
      });
    },
    async userRules() {
      const { data, error } = await client.from("profiles").select("rules")
        .maybeSingle();
      if (error) throw new Error(`profiles 읽기 실패: ${error.message}`);
      return toRuleIds((data as { rules: string[] } | null)?.rules);
    },
    async shelfIds() {
      const { data, error } = await client.from("shelf_items").select(
        "product_id",
      ).order("product_id");
      if (error) throw new Error(`shelf_items 읽기 실패: ${error.message}`);
      return ((data ?? []) as { product_id: string }[]).map((r) =>
        r.product_id
      );
    },
    async askTick() {
      const { data, error } = await client.rpc("ask_tick");
      if (error) throw new Error(`ask_tick 실패: ${error.message}`);
      const row = (Array.isArray(data) ? data[0] : data) as { recent?: number; day?: number } | null;
      return { recent: Number(row?.recent ?? 0), day: Number(row?.day ?? 0) };
    },
    async tokensToday() {
      // 답보다 먼저 부르므로 DB 가 느리면 기다리지 않는다(부르는 쪽이 0 으로 본다)
      const { data, error } = await client.rpc("my_chat_tokens").abortSignal(AbortSignal.timeout(500));
      if (error) throw new Error(`my_chat_tokens 실패: ${error.message}`);
      return Number(data ?? 0);
    },
    async drugs() {
      const { data, error } = await client.from("drugs").select(
        "id, name, company, ingredients, efficacy, class",
      ).order("name").limit(2000);
      if (error) throw new Error(`drugs 읽기 실패: ${error.message}`);
      return (data ?? []) as Drug[];
    },
  };
}
