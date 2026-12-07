import data from "./prototype.json" with { type: "json" };
import extra from "./topics_extra.json" with { type: "json" };

export type Grade = 1 | 2 | 3;
export interface Topic {
  id: string;
  name: string;
  alias: string;
  line: string;
  home: [Grade, string];
  q: string;
  rows: [string, Grade, string, string][];
  sum: string;
  /** 가성비 비교에 쓰는 활성 성분. PDRN 에는 없다 */
  act?: "vc" | "ret" | "nia";
  /** 이 주제에 해당하는 전성분 표기. 「이 성분이 든 제품」을 찾을 때 쓴다 */
  inci?: string[];
  /** 연구로 확인된 농도 범위 */
  range?: { min: number; max: number; unit: string; note: string } | null;
  /** 쓸 때 지킬 것 */
  caution?: string | null;
}

// 프로토타입의 prods(예시 제품 키)는 추출 스크립트가 버린다
const BASE = Object.fromEntries(
  Object.entries(data.TOPIC).map(([id, t]) => [id, { id, ...t }]),
) as unknown as Record<string, Topic>;
// 처음 주제 가운데 가성비 비교가 없는 PDRN 은 전성분 표기로 제품을 찾는다
if (BASE.pdrn) BASE.pdrn.inci = ["소듐디엔에이"];

/**
 * 2026-12 에 더한 주제(topics_extra.json). PubMed 초록을 받아 확인한 논문만 출처로 쓴다.
 * 논문 목록은 scripts/data/topics_extra_papers.json
 */
const EXTRA = Object.fromEntries((extra as unknown as Topic[]).map((t) => [t.id, t])) as Record<string, Topic>;

export const TOPIC: Record<string, Topic> = { ...BASE, ...EXTRA };

/** 전성분 표기 하나가 속한 주제 id(가성비 비교 주제는 formIndex 로 따로 찾는다) */
export function topicOfInci(name: string): string | undefined {
  return Object.keys(TOPIC).find((k) => TOPIC[k].inci?.includes(name));
}
