import { fromRaw } from "../../supabase/functions/_shared/core/mod.ts";
import type { RawProduct } from "../../supabase/functions/_shared/core/mod.ts";

/** products 표의 한 행. 열 이름은 마이그레이션 그대로(snake_case). */
export interface ProductRow {
  id: string;
  name: string;
  display_name: string;
  brand: string;
  price: number;
  ml: number | null;
  cat: string;
  kind: string;
  fn_any: boolean;
  fn: string | null;
  pa: string | null;
  pct: number | null;
  inci: string[];
  inci_pct: Record<string, number>;
  tags: string[];
  url: string;
  image_url: string | null;
  collected_at: string;
}

export function toProductRow(id: string, raw: RawProduct, collectedAt: string): ProductRow {
  const p = fromRaw(id, raw);
  return {
    id: p.id,
    name: p.name,
    display_name: p.displayName,
    brand: p.brand,
    price: p.price,
    ml: p.ml,
    cat: p.cat,
    kind: p.kind,
    fn_any: p.fnAny,
    fn: p.fn,
    pa: p.pa,
    pct: p.pct,
    inci: p.inci,
    inci_pct: raw.inciPct,
    tags: p.tags,
    url: p.url,
    image_url: null,
    collected_at: collectedAt,
  };
}
