import data from "./prototype.json" with { type: "json" };

export type CareState = "white" | "red" | "pus" | "deep" | "popped";
export interface Care {
  t: string;
  d: string;
  steps: [string, string][];
  dont: string;
  asks: [string, string, string][];
  /** 집에서 처치하지 않는 상태의 피부과 안내 */
  doctor?: string;
}

// prods(예시 제품 키)와 sk(그림 색)는 추출 스크립트가 버린다
export const CARE = data.CARE as unknown as Record<CareState, Care>;

/** 되묻기 선택지. 순서는 프로토타입 CARE 순서 */
export const ASK_OPTIONS: { state: CareState; label: string }[] = (Object.keys(CARE) as CareState[]).map((
  state,
) => ({ state, label: CARE[state].t }));
