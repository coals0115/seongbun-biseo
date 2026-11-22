import { COMBO, SOLO } from "../data/combos.ts";
import type { Combo } from "../data/combos.ts";
import { actsOf } from "./routine.ts";
import type { Product } from "./types.ts";

/**
 * 서로 다른 제품끼리만 조합을 본다. 한 제품 안에 같이 든 건 제조사가 맞춘 배합이라 뺀다.
 * focusId가 있으면 그 제품이 끼는 조합만. w 내림차순, 같은 w면 COMBO가 SOLO보다 앞(안정 정렬).
 */
export function combosFor(
  ps: Product[],
  focusId?: string,
): (Combo & { productIds: string[] })[] {
  // id 순으로 줄 세워 입력 순서와 상관없이 productIds가 같게 나온다
  const uniq = [...new Map(ps.map((p) => [p.id, p])).values()]
    .sort((x, y) => (x.id < y.id ? -1 : x.id > y.id ? 1 : 0));
  const acts = new Map(uniq.map((p) => [p.id, actsOf(p)]));
  const out: (Combo & { productIds: string[] })[] = [];
  for (const c of COMBO) {
    const ids = new Set<string>();
    for (const x of uniq) {
      if (!acts.get(x.id)!.includes(c.a)) continue;
      for (const y of uniq) {
        if (y.id === x.id || !c.b || !acts.get(y.id)!.includes(c.b)) continue;
        if (!focusId || x.id === focusId || y.id === focusId) {
          ids.add(x.id);
          ids.add(y.id);
        }
      }
    }
    if (ids.size) out.push({ ...c, productIds: [...ids].sort() });
  }
  for (const s of SOLO) {
    const ids = uniq
      .filter((x) => acts.get(x.id)!.includes(s.a) && (!focusId || x.id === focusId))
      .map((x) => x.id);
    if (ids.length) out.push({ ...s, productIds: ids });
  }
  return out.sort((x, y) => y.w - x.w);
}
