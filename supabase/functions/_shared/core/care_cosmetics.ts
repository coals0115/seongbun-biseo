// 고민·처치 상태에서 화장품 성분으로 잇는 길. 어떤 성분으로 이을지는 고민 표(CONCERN)와 근거 정리(TOPIC)에서만 고른다
import type { CareState } from "../data/care.ts";
import { CONCERN } from "../data/concerns.ts";
import type { ConcernId } from "../data/concerns.ts";
import { TOPIC, topicOfInci } from "../data/topics.ts";

export interface EvidenceIng {
  /** 전성분 표기 */
  inci: string;
  /** 근거 정리의 이름(흔히 부르는 이름) */
  name: string;
  topicId: string;
}

/**
 * 고민에 쓰는 성분 가운데, 근거 정리에 그 고민을 본 줄이 「근거 있음」(3등급) 이상인 것.
 * 여드름이면 살리실릭애씨드(「여드름 병변」 3등급)만 남는다. 아젤라익애씨드는 처방 농도 근거(2등급)라 빠진다
 */
export function evidenceIngsFor(id: ConcernId): EvidenceIng[] {
  const c = CONCERN[id];
  const out: EvidenceIng[] = [];
  for (const inci of c.ings) {
    const topicId = topicOfInci(inci);
    if (!topicId) continue;
    const t = TOPIC[topicId];
    if (t.rows.some(([use, grade]) => grade >= 3 && c.kw.test(use))) out.push({ inci, name: t.name, topicId });
  }
  return out;
}

/**
 * 화장품으로 이을 처치 상태 → 고민. 약 목록(care_drugs)이 살리실산을 고르는 좁쌀·블랙헤드만 잇는다.
 * 빨갛게 올라옴은 판정표가 BPO(화장품에 못 쓰는 성분)를 권하고, 이미 짠 자리는 열린 상처라 각질 성분을 권하지 않는다
 */
const CARE_CONCERN: Partial<Record<CareState, ConcernId>> = { white: "acne" };

/** 그 처치 상태에서 화장품으로 이을 성분. 없으면 빈 목록 */
export function cosmeticIngsForCare(state: CareState): EvidenceIng[] {
  const id = CARE_CONCERN[state];
  return id ? evidenceIngsFor(id) : [];
}
