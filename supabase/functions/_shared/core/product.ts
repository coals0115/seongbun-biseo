import { GOSI } from "../data/forms.ts";
import { formOf } from "./amount.ts";
import type { Product, RawProduct } from "./types.ts";
import { cleanInci } from "./inci.ts";

export function fromRaw(id: string, raw: RawProduct): Product {
  const displayName = raw.name.replace(/^(\s*\[[^\]]*\]\s*)+/, "").trim();
  const tags: string[] = [];
  for (const m of raw.name.matchAll(/\[([^\]]*)\]/g)) {
    for (const t of m[1].split(/[\/,]/)) {
      const s = t.trim();
      if (s) tags.push(s);
    }
  }
  const amount = displayName.match(/\d+(\.\d+)? ?%|고함량|순수/);
  if (amount) tags.push(amount[0]);

  const inci = cleanInci(raw.inci);
  const p: Product = {
    id,
    name: raw.name,
    displayName,
    brand: raw.brand,
    price: raw.price,
    ml: raw.ml,
    cat: raw.cat,
    kind: raw.kind,
    fnAny: raw.fnFlag,
    fn: null,
    pa: raw.pa,
    pct: raw.pct,
    inci,
    tags,
    url: raw.url,
  };
  // fn: 기능성 심사필이고, 비교에 쓰는 주 성분(formOf와 같은 선택)이 고시 원료일 때
  if (raw.fnFlag && raw.pa) {
    const f = formOf(p, raw.pa);
    if (f && GOSI[f.ing]) p.fn = f.ing;
  }
  return p;
}
