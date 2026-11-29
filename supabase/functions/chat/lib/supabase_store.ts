import type { SupabaseClient } from "@supabase/supabase-js";
import type { Drug, Product } from "../../_shared/core/mod.ts";
import {
  PRODUCT_COLS,
  type ProductRow,
  rowToProduct,
} from "../../_shared/core/row.ts";
import type { DocHit, Store } from "./store.ts";
import { byId, goodsNoOf, matchByName, toRuleIds } from "./store.ts";

const COLS = PRODUCT_COLS;
const PAGE = 1000;
const toProduct = rowToProduct;

/**
 * 사용자 JWT 를 실은 클라이언트로 만든다. 개인 표(profiles·shelf_items)는 RLS 가 본인 행만 돌려준다
 */
export function supabaseStore(client: SupabaseClient): Store {
  const products = async (filter?: { cat?: string }): Promise<Product[]> => {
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
      // 메모리 저장소와 같은 규칙(글자 포함)으로 고른다. 제품이 수백 개라 다 읽어도 된다
      return matchByName(await products(), query);
    },
    async searchDocs(vec, k, kinds) {
      const { data, error } = await client.rpc("match_documents", {
        query_embedding: JSON.stringify(vec),
        k,
        kinds: kinds?.length ? kinds : null,
      });
      if (error) throw new Error(`match_documents 실패: ${error.message}`);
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
    async drugs() {
      const { data, error } = await client.from("drugs").select(
        "id, name, company, ingredients, efficacy, class",
      ).order("name").limit(2000);
      if (error) throw new Error(`drugs 읽기 실패: ${error.message}`);
      return (data ?? []) as Drug[];
    },
  };
}
