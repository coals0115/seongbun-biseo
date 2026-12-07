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
  /** 연구로 확인된 함량 범위 */
  range?: { min: number; max: number; unit: string; note: string } | null;
  /** 쓸 때 지킬 것 */
  caution?: string | null;
}

/**
 * prototype.json 근거 표의 화면 글을 바꾼다(원본은 손으로 고치지 않는다). `주제 id/쓰임새` → [설명, 출처]. 없는 칸은 원본 그대로.
 * 수치와 사실은 그대로 두고, 개조식을 해요체로 풀고 출처 칸의 줄임말(RCT, 달톤 규칙)을 쉬운 말로 바꾼다
 */
const ROW_TEXT: Record<string, [string?, string?]> = {
  "pdrn/주사 · 상처 회복": ["완전히 회복한 사람이 37.3%였어요. 위약은 18.9%였어요", "무작위 시험 216명"],
  "pdrn/주사 · 주름·탄력": ["연구 9개(219명)가 있지만 연구의 질이 낮아요"],
  "pdrn/바르는 제품": [
    "분자가 커서 피부에 잘 스며들지 못해요. 바르는 제품으로 효과를 본 좋은 연구는 찾지 못했어요",
    "분자 크기 기준",
  ],
  "nia/피지 줄이기": ["2-5%에서 임상시험으로 확인됐어요"],
  "nia/붉은기 줄이기": ["2-5%에서 임상시험으로 확인됐어요"],
  "vc/자외선 색소 막기": [undefined, "임상시험 31건 묶음 분석"],
};

// 프로토타입의 prods(예시 제품 키)는 추출 스크립트가 버린다
const BASE = Object.fromEntries(
  Object.entries(data.TOPIC).map(([id, t]) => [id, {
    id,
    ...t,
    rows: (t.rows as Topic["rows"]).map(([use, n, d, s]) => {
      const [text, source] = ROW_TEXT[`${id}/${use}`] ?? [];
      return [use, n, text ?? d, source ?? s];
    }),
  }]),
) as unknown as Record<string, Topic>;
// 처음 주제 가운데 가성비 비교가 없는 PDRN 은 전성분 표기로 제품을 찾는다
if (BASE.pdrn) BASE.pdrn.inci = ["소듐디엔에이"];

/** topics_extra.json 의 화면 글 가운데 바꿀 것(`주제 id` → 바꿀 칸). 연구 내용은 그대로 두고 말만 쉽게 한다 */
const EXTRA_TEXT: Record<string, Partial<Topic>> = {
  // 국내 한도: 화장품 안전기준 등에 관한 규정(식약처 고시 제2026-19호, 2026-03-18 시행) [별표 2]
  // 「살리실릭애씨드 및 그 염류: 살리실릭애씨드로서 0.5%, 영유아용·만 13세 이하 어린이용 표시 제품에는 사용금지(샴푸 제외)」
  bha: {
    caution: "바른 자리가 조금 따가운 사람도 있어요. 국내 화장품에는 0.5%까지만 넣을 수 있고(식약처 화장품 안전기준), 어린이용 제품에는 못 써요.",
    range: { min: 0.5, max: 2, unit: "%", note: "0.5%와 2% 제형으로 위약 대조 연구가 있어요. 국내 화장품은 0.5%까지예요" },
  },
};

/**
 * 2026-12 에 더한 주제(topics_extra.json). PubMed 초록을 받아 확인한 논문만 출처로 쓴다.
 * 논문 목록은 scripts/data/topics_extra_papers.json
 */
const EXTRA = Object.fromEntries(
  (extra as unknown as Topic[]).map((t) => [t.id, { ...t, ...EXTRA_TEXT[t.id] }]),
) as Record<string, Topic>;

export const TOPIC: Record<string, Topic> = { ...BASE, ...EXTRA };

/** 전성분 표기 하나가 속한 주제 id(가성비 비교 주제는 formIndex 로 따로 찾는다) */
export function topicOfInci(name: string): string | undefined {
  return Object.keys(TOPIC).find((k) => TOPIC[k].inci?.includes(name));
}
