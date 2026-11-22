import { FORM, GOSI } from "../data/forms.ts";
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
  let fn: string | null = null;
  if (raw.fnFlag && raw.pa) {
    const forms = FORM[raw.pa];
    const f = inci.find((i) => i in forms);
    if (f && GOSI[f]) fn = f;
  }
  return {
    id,
    name: raw.name,
    displayName,
    brand: raw.brand,
    price: raw.price,
    ml: raw.ml,
    cat: raw.cat,
    kind: raw.kind,
    fnAny: raw.fnFlag,
    fn,
    pa: raw.pa,
    pct: raw.pct,
    inci,
    tags,
    url: raw.url,
  };
}
