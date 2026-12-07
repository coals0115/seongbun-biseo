import type { Product } from "./types.ts";

/** products 표의 읽기용 칸. 서버(Deno)와 웹이 같이 쓴다 */
export const PRODUCT_COLS =
  "id,name,display_name,brand,price,ml,cat,kind,fn_any,fn,pa,pct,inci,tags,url,image_url,rank,collected_at";

export interface ProductRow {
  id: string;
  name: string;
  display_name: string;
  brand: string;
  price: number | string;
  ml: number | string | null;
  cat: string;
  kind: string;
  fn_any: boolean;
  fn: string | null;
  pa: string | null;
  pct: number | string | null;
  inci: string[] | null;
  tags: string[] | null;
  url: string;
  image_url?: string | null;
  rank?: number | null;
  collected_at?: string | null;
}

/** 받은 시각(UTC ISO)을 한국 날짜(YYYY-MM-DD)로 */
function koreaDate(iso: string): string | null {
  const t = Date.parse(iso);
  return Number.isNaN(t) ? null : new Date(t + 9 * 3600 * 1000).toISOString().slice(0, 10);
}

const num = (x: number | string | null): number | null => (x == null ? null : Number(x));

/** DB 행 → Product. fn 은 다시 계산하지 않고 행 값을 쓴다 */
export function rowToProduct(r: ProductRow): Product {
  return {
    id: r.id,
    name: r.name,
    displayName: r.display_name,
    brand: r.brand,
    price: Number(r.price),
    ml: num(r.ml),
    cat: r.cat,
    kind: r.kind,
    fnAny: r.fn_any,
    fn: r.fn,
    pa: r.pa === "vc" || r.pa === "ret" || r.pa === "nia" ? r.pa : null,
    pct: num(r.pct),
    inci: r.inci ?? [],
    tags: r.tags ?? [],
    url: r.url,
    // 사진·인기순은 값이 있는 행에만 붙인다(없는 제품은 칸 자체가 없다)
    ...(r.image_url ? { img: r.image_url } : {}),
    ...(r.rank != null ? { rank: Number(r.rank) } : {}),
    ...(r.collected_at && koreaDate(r.collected_at) ? { asOf: koreaDate(r.collected_at)! } : {}),
  };
}
