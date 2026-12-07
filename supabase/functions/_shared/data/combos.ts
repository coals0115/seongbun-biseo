import data from "./prototype.json" with { type: "json" };
import type { Act } from "../core/types.ts";

export type Evidence = "yes" | "weak" | "none" | "refuted" | "form";

export interface Combo {
  id: string;
  a: Act;
  b?: Act;
  act: string;
  type: string;
  ev: Evidence;
  w: number;
  claim: string;
  say: string;
  src: string;
}

/**
 * prototype.json 의 화면 글을 바꾼다(원본은 손으로 고치지 않는다). 사실은 그대로 두고 낱말만 쉬운 말로 맞춘다:
 * 성분은 처음 나올 때 「벤조일퍼옥사이드(BPO)」, 「글라이콜릭애씨드(AHA)」로 적고, 출처 칸의 연구 용어를 풀어 쓴다
 */
const TEXT: Record<string, Partial<Pick<Combo, "claim" | "say" | "src">>> = {
  "ret-aha": { src: "비교 연구 없음" },
  "bpo-ret": { claim: "벤조일퍼옥사이드(BPO)와 레티노이드를 같이 바르면 레티노이드가 분해된다" },
  "ret-vc": { src: "업체 시험 44명" },
  "vc-nia": { src: "처음 나온 곳 확인 못 함" },
  "aha-sun": {
    say: "10% 글라이콜릭애씨드(AHA)를 4주 바른 이중맹검 시험(29명)에서 자외선 민감도가 올랐고, 끊고 1주 뒤 돌아왔어요.",
  },
};
const withText = (list: Combo[]): Combo[] => list.map((c) => ({ ...c, ...TEXT[c.id] }));

export const COMBO = withText(data.COMBO as Combo[]);
export const SOLO = withText(data.SOLO as Combo[]);
/** 근거 세기 이름. 「반증됨」은 무엇이 틀렸다는 건지 알 수 없고, 「제형」은 어려운 말이라 바꾼다 */
export const EV: Record<Evidence, string> = { ...data.EV, refuted: "흔한 말은 틀림", form: "만든 형태에 따라 다름" };
