// products 표 전체를 제품 색인(products-index.json)으로 묶어 Supabase Storage 공개 버킷 `app` 에 올린다.
// 웹은 이 파일 하나로 제품 전체를 읽는다(없으면 표를 쪽 단위로 읽는다). 제품을 넣거나 고친 뒤에 돌린다.
//   python3 scripts/withkeys.py deno run -A scripts/build-index.ts [--dry]
import { encodeIndex } from "../supabase/functions/_shared/core/index_codec.ts";
import { PRODUCT_COLS, type ProductRow, rowToProduct } from "../supabase/functions/_shared/core/row.ts";
import { supabaseAdmin } from "./lib/env.ts";

export const INDEX_BUCKET = "app";
export const INDEX_PATH = "products-index.json";

const db = supabaseAdmin();
const PAGE = 1000;
const rows: ProductRow[] = [];
for (let from = 0;; from += PAGE) {
  const { data, error } = await db.from("products").select(PRODUCT_COLS).order("rank", { ascending: true, nullsFirst: false }).order("id")
    .range(from, from + PAGE - 1);
  if (error) throw new Error(`products 읽기 실패: ${error.message}`);
  rows.push(...((data ?? []) as unknown as ProductRow[]));
  if ((data ?? []).length < PAGE) break;
}
const index = encodeIndex(rows.map(rowToProduct));
const body = JSON.stringify(index);
console.log(`제품 ${rows.length}개 · 성분 이름 ${index.names.length}개 · 색인 ${(body.length / 1e6).toFixed(2)}MB(글자 수)`);
if (Deno.args.includes("--dry")) Deno.exit(0);

const { error: be } = await db.storage.createBucket(INDEX_BUCKET, { public: true });
if (be && !/already exists/i.test(be.message)) throw new Error(`버킷 만들기 실패: ${be.message}`);
const { error } = await db.storage.from(INDEX_BUCKET).upload(INDEX_PATH, new Blob([body], { type: "application/json" }), {
  upsert: true,
  contentType: "application/json; charset=utf-8",
  cacheControl: "300",
});
if (error) throw new Error(`색인 올리기 실패: ${error.message}`);
console.log(`올림: storage/v1/object/public/${INDEX_BUCKET}/${INDEX_PATH}`);
