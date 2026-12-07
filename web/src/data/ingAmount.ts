// 제품 한 줄에 적을 「이 성분이 얼마나 들었나」. 아는 함량만 숫자로 쓰고, 모르면 모른다고 쓴다
import { ALIASES, amountText, commonNameOf, formIndex, normalizeIngredient, spellingVariants, type Product } from "@core/mod.ts";

const esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/** 제품 이름에서 이 성분을 부르는 말: 전성분 표기, 흔한 이름, 이 성분 하나만 가리키는 한글 별칭 */
function namesOf(ing: string): string[] {
  const out = new Set([ing]);
  const common = commonNameOf(ing);
  if (common) out.add(common);
  for (const [k, v] of Object.entries(ALIASES)) if (v.length === 1 && v[0] === ing && /[가-힣]/.test(k)) out.add(k);
  return [...out];
}

/**
 * 제품 이름에 「트라넥삼산 6%」, 「2% 바쿠치올」처럼 성분 이름과 붙여 적은 함량. 없으면 null.
 * 「나이아신 트라넥삼산 13%」처럼 앞에 다른 성분 이름이 이어지면 누구의 함량인지 알 수 없어 읽지 않는다
 */
export function pctInName(displayName: string, ing: string): number | null {
  for (const name of namesOf(ing)) {
    // 앞 낱말이 다른 성분 이름이면 그 성분의 함량일 수 있다
    const prevIsIng = (at: number) => {
      const prev = displayName.slice(0, at).trim().split(/\s+/).pop() ?? "";
      return !!prev && normalizeIngredient(prev).length > 0;
    };
    const after = new RegExp(`${esc(name)} ?(\\d+(?:\\.\\d+)?) ?%`).exec(displayName);
    if (after) {
      if (prevIsIng(after.index)) continue;
      return Number(after[1]);
    }
    const before = new RegExp(`(\\d+(?:\\.\\d+)?) ?% ?${esc(name)}`).exec(displayName);
    if (before && !prevIsIng(before.index)) return Number(before[1]);
  }
  return null;
}

/**
 * 이 성분들 가운데 제품 전성분에 가장 먼저 나오는 것의 함량과 전성분 자리.
 * 함량은 표시 함량·기능성 고시·제품 이름에 적힌 것만 쓴다. 전성분은 많이 든 순서라(1% 이하는 순서 없음) 자리를 같이 적는다
 */
export function ingAmountLine(p: Product, ings: readonly string[]): string | null {
  let at = -1;
  let ing = "";
  for (const want of ings) {
    const vs = new Set(spellingVariants(want));
    const i = p.inci.findIndex((x) => vs.has(x));
    if (i >= 0 && (at < 0 || i < at)) {
      at = i;
      ing = p.inci[i];
    }
  }
  if (at < 0) return null;
  let amount = formIndex(ing) ? amountText(p, ing) : "함량 모름";
  if (amount === "함량 모름") {
    const pct = pctInName(p.displayName, ing);
    if (pct != null) amount = `${pct}%`;
  }
  return `${amount} · ${ings.length > 1 ? ing : "전성분"} ${at + 1}번째`;
}
