import data from "./prototype.json" with { type: "json" };

export type CareState = "white" | "red" | "pus" | "deep" | "popped";
export interface Care {
  t: string;
  d: string;
  steps: [string, string][];
  dont: string;
  asks: [string, string, string][];
  /** 집에서 다루지 않는 상태의 피부과 안내 */
  doctor?: string;
}

// prods(예시 제품 키)와 sk(그림 색)는 추출 스크립트가 버린다
const RAW = data.CARE as unknown as Record<CareState, Care>;

/**
 * prototype.json 의 화면 글을 바꾼다(원본은 손으로 고치지 않는다). 사실은 그대로 두고 낱말만 맞춘다:
 * 가운뎃점은 붙여 쓰고(고민 고르기의 「좁쌀·블랙헤드」와 같게), 성분은 처음 나올 때 「벤조일퍼옥사이드(BPO)」로 적고,
 * 「처치」와 출처 칸의 「RCT」는 쉬운 말로 푼다. deep 의 연구 수치(1주·70%·66%)는 원 논문을 확인하지 못해 그대로 둔다
 */
export const CARE: Record<CareState, Care> = {
  ...RAW,
  white: { ...RAW.white, t: RAW.white.t.replace(" · ", "·") },
  red: {
    ...RAW.red,
    steps: RAW.red.steps.map(([t, d]) => [t.replace(/^BPO /, "벤조일퍼옥사이드(BPO) "), d] as [string, string]),
  },
  popped: {
    ...RAW.popped,
    asks: RAW.popped.asks.map(([n, d, src]) => [n, d, src.replace(/^RCT /, "무작위 시험 ")] as [string, string, string]),
  },
  deep: {
    ...RAW.deep,
    ...(RAW.deep.doctor ? { doctor: RAW.deep.doctor.replace("집에서 처치하기 어려운", "집에서 다루기 어려운") } : {}),
  },
};

/** 되묻기 선택지. 순서는 프로토타입 CARE 순서 */
export const ASK_OPTIONS: { state: CareState; label: string }[] = (Object.keys(CARE) as CareState[]).map((
  state,
) => ({ state, label: CARE[state].t }));
