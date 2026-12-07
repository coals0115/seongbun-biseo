// 고민 하나로 본 성분의 근거. 근거 정리(TOPIC)의 쓰임새 줄 가운데 그 고민 낱말(CONCERN.kw)에 맞는 줄만 쓴다.
// 문장은 근거 정리에 적힌 것을 그대로 돌려주고, 여기서 새로 만들지 않는다
import { ACT, CONCERN, formIndex, TOPIC, topicOfInci, type ConcernId } from "@core/mod.ts";

/**
 * 전성분 표기 → 근거 주제 id. 코어의 commonNameOf 와 같은 규칙이다:
 * 주제의 `inci` 에 든 표기이거나, 가성비 주제(비타민C·레티놀·나이아신아마이드)의 대표 표기(ACT 의 첫 이름)일 때만.
 * `inciOfTopic` 의 거꾸로라서 `/topic/nia` → `/ing/나이아신아마이드` 로 넘긴 화면이 다시 nia 주제를 찾는다
 */
export function topicIdOfInci(inci: string): string | null {
  const k = inci.normalize("NFC").trim();
  const direct = topicOfInci(k);
  if (direct) return direct;
  const f = formIndex(k);
  if (!f || ACT[f.act][0] !== k) return null;
  return Object.keys(TOPIC).find((id) => TOPIC[id].act === f.act) ?? null;
}

export interface ConcernEvidence {
  /** 근거 정리에 적힌 쓰임새(「여드름 병변」) */
  use: string;
  grade: 1 | 2 | 3;
  text: string;
  source: string;
  topicId: string;
}

/** 이 고민으로 본 이 성분의 근거 줄(등급이 가장 높은 줄). 근거 정리가 없거나 맞는 쓰임새가 없으면 null */
export function concernEvidence(c: ConcernId, inci: string): ConcernEvidence | null {
  const topicId = topicIdOfInci(inci);
  if (!topicId) return null;
  const kw = CONCERN[c].kw;
  let best: ConcernEvidence | null = null;
  for (const [use, grade, text, source] of TOPIC[topicId].rows) {
    if (!kw.test(use)) continue;
    if (!best || grade > best.grade) best = { use, grade, text, source, topicId };
  }
  return best;
}

/** 옛 /topic/:id 를 넘길 성분 표기. 없는 주제면 null */
export function inciOfTopic(topicId: string): string | null {
  // 주소에서 온 글자라 「constructor」 같은 물려받은 이름을 주제로 읽지 않는다
  const t = Object.hasOwn(TOPIC, topicId) ? TOPIC[topicId] : null;
  if (!t) return null;
  return t.inci?.[0] ?? (t.act ? ACT[t.act][0] : null) ?? null;
}
