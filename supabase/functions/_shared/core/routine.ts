import { ACT, DAYS, ORD } from "../data/forms.ts";
import type { Act, Product } from "./types.ts";

export type Slot = "am" | "pm" | "both";

/** 제품에 든 활성 성분. ACT 순서, 중복 없음 */
export function actsOf(p: Product): Act[] {
  return (Object.keys(ACT) as Act[]).filter((a) => p.inci.some((i) => ACT[a].includes(i)));
}

export function slotOf(p: Product): Slot {
  const a = actsOf(p);
  if (p.cat === "선크림") return "am";
  if (a.some((x) => x === "ret" || x === "aha" || x === "bpo")) return "pm";
  if (a.includes("vc")) return "am";
  return "both";
}

const CAT_WHY: Record<string, string> = {
  토너: "세안 직후",
  에센스: "토너 다음",
  세럼: "토너 다음",
  크림: "마지막 보습",
};

export function whyOf(p: Product): string {
  const a = actsOf(p);
  if (p.cat === "선크림") return "마지막 단계 · 매일";
  if (a.includes("ret")) return "빛에 분해돼서 저녁에";
  if (a.includes("aha")) return "햇빛에 민감해져서 저녁에";
  if (a.includes("bpo")) return "그 자리에만 얇게";
  if (a.includes("vc")) return "아침에 (예시 기준)";
  return CAT_WHY[p.cat] ?? "";
}

/** 레티놀·AHA는 저녁에 날을 나눈다. 처음 2주 이틀에 한 번은 예시 기준 */
export function weekPlan(ps: Product[]): (Act | "")[] | null {
  const r = ps.some((p) => actsOf(p).includes("ret"));
  const a = ps.some((p) => actsOf(p).includes("aha"));
  if (r && a) return ["ret", "aha", "ret", "", "ret", "aha", ""];
  if (r) return ["ret", "", "ret", "", "ret", "", ""];
  if (a) return ["", "aha", "", "", "", "aha", ""];
  return null;
}

export function routine(
  ps: Product[],
  slot: "am" | "pm",
): { product: Product; why: string; days: string }[] {
  const w = weekPlan(ps);
  return ps
    .filter((p) => {
      const s = slotOf(p);
      return s === slot || s === "both";
    })
    .sort((x, y) =>
      (ORD[x.cat] ?? 9) - (ORD[y.cat] ?? 9) || (x.id < y.id ? -1 : x.id > y.id ? 1 : 0)
    )
    .map((p) => {
      const a = actsOf(p);
      const d = slot === "pm" && w
        ? DAYS.filter((_, i) => w[i] && a.includes(w[i] as Act)).join("·")
        : "";
      return { product: p, why: whyOf(p), days: d ? d + "만" : "" };
    });
}
