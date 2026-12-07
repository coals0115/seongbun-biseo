import { cleanInci, fromRaw } from "../../supabase/functions/_shared/core/mod.ts";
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
  rank?: number | null;
  source_cat?: string | null;
  collected_at: string;
}

/** 수집본에만 있는 값: 사진 주소, 인기순 자리, 올리브영 카테고리 */
export interface RowExtra {
  img?: string | null;
  rank?: number | null;
  sourceCat?: string | null;
}

/**
 * 원본 inciPct 키(`아스코빅애씨드**`, `3) 비타민C:수크로오스` 같은 날것)를 정리된 전성분 이름으로 바꾼다.
 * 정리 결과가 이름 하나이고 그 이름이 전성분에 있을 때만 남긴다. 같은 이름이 겹치면 첫 값을 남긴다.
 */
function cleanInciPct(raw: Record<string, number> | undefined, inci: string[]): Record<string, number> {
  const out: Record<string, number> = {};
  for (const [k, v] of Object.entries(raw ?? {})) {
    const names = cleanInci([k]);
    if (names.length !== 1 || !inci.includes(names[0])) continue;
    if (!(names[0] in out)) out[names[0]] = v;
  }
  return out;
}

export function toProductRow(id: string, raw: RawProduct, collectedAt: string, extra: RowExtra = {}): ProductRow {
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
    inci_pct: cleanInciPct(raw.inciPct, p.inci),
    tags: p.tags,
    url: p.url,
    image_url: extra.img ?? null,
    ...(extra.rank != null ? { rank: extra.rank } : {}),
    ...(extra.sourceCat ? { source_cat: extra.sourceCat } : {}),
    collected_at: collectedAt,
  };
}
