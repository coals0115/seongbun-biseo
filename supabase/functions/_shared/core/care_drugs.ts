// 처치 상태별로 drugs 표(식약처 의약품 허가정보에서 거른 일반의약품 외용제)에서 보여 줄 약을 고른다.
// 처치 화면(web Care)과 careFor 도구가 같이 쓴다. 고르는 기준은 판정표(CARE)의 「약국에서 물어볼 것」을 따른다
import type { CareState } from "../data/care.ts";

export interface Drug {
  id: string;
  name: string;
  company: string;
  ingredients: string;
  efficacy: string;
  class: "일반의약품" | "의약외품" | "의료기기";
}

const ACNE = /여드름/;
// 성분 칸(쉼표로 이은 이름)에 살리실산·과산화벤조일(가수과산화벤조일)이 한 항목으로 있다. 「살리실산글리콜」 같은 다른 성분은 아니다
const SA_BPO = /(^|,\s*)(살리실산|(가수)?과산화벤조일)\s*(\(|,|$)/;

/** null 이면 그 상태에서는 약 목록을 보여 주지 않는다 */
const PICK: Record<CareState, ((d: Drug) => boolean) | null> = {
  // 좁쌀: 판정표는 처방 아다팔렌을 권한다. 처방 없이 살 수 있는 여드름 외용제(살리실산·과산화벤조일)만 같이 보인다.
  // 효능 글에 「여드름」이 있다는 것만으로 고르면 항생제 연고(퓨시드산)·흉터 겔(헤파린)이 섞인다(2026-12-07 점검)
  white: (d) => SA_BPO.test(d.ingredients.trim()) && ACNE.test(d.efficacy),
  // 빨갛게 올라옴: 판정표 「BPO 2.5% 겔」
  red: (d) => /과산화벤조일/.test(d.ingredients) && ACNE.test(d.efficacy),
  // 고름: 판정표는 하이드로콜로이드 패치. 패치는 의료기기라 이 데이터(의약품 허가정보)에 없다
  pus: null,
  // 깊고 아픔: 피부과
  deep: null,
  // 이미 짰음: 판정표 「센텔라 단일 연고」(복합은 스테로이드) 와 감염 징후가 있을 때 「퓨시드산」
  popped: (d) => d.ingredients.trim() === "센텔라정량추출물" || /^퓨시드산/.test(d.ingredients.trim()),
};

/** 그 상태에서 고를 약 이름 순으로 limit 개까지. 같은 이름은 하나만 */
export function drugsForCare(state: CareState, drugs: readonly Drug[], limit = 8): Drug[] {
  const pick = PICK[state];
  if (!pick) return [];
  const seen = new Set<string>();
  return drugs
    .filter(pick)
    .sort((a, b) => a.name.localeCompare(b.name, "ko"))
    .filter((d) => (seen.has(d.name) ? false : (seen.add(d.name), true)))
    .slice(0, limit);
}

/** 약 목록이 비는 상태에서 화면에 적을 이유 */
export const CARE_DRUG_NOTE: Partial<Record<CareState, string>> = {
  pus: "하이드로콜로이드 패치는 의료기기라 이 약 목록에는 없어요. 약국에서 여드름 패치를 찾아보세요.",
};
