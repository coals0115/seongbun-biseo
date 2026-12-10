// 검색 평가 지표(7주차). 순수 함수만 둔다

/** 정답 하나: 본문 구절이나 문서 제목(조각 id 는 다시 넣으면 바뀔 수 있어 쓰지 않는다) */
export type Matcher = { phrase: string } | { title: string };
/** 필요한 근거 목록. 근거 하나는 그 가운데 아무거나 찾으면 되는 후보들이다. 답 없는 질문은 [] */
export type Gold = Matcher[][];

export interface EvalCase {
  id: string;
  split: "dev" | "test";
  type: "직접" | "표현 바꿈" | "식별자" | "다중 근거" | "대화 의존" | "답 없음";
  question: string;
  /** 대화 의존 문항의 앞 사용자 글 */
  history?: string[];
  gold: Gold;
}

export const norm = (s: string): string => s.normalize("NFC").replace(/\s+/g, " ").trim().toLowerCase();

export function matches(hit: { title: string; content: string }, m: Matcher): boolean {
  return "phrase" in m ? norm(hit.content).includes(norm(m.phrase)) : norm(hit.title).includes(norm(m.title));
}

/** 순위 목록의 조각마다 정답인가 */
export function relevance(hits: { title: string; content: string }[], gold: Gold): boolean[] {
  const all = gold.flat();
  return hits.map((h) => all.some((m) => matches(h, m)));
}

/** 첫 정답 조각의 순위(1부터). 없으면 null */
export function rankOf(hits: { title: string; content: string }[], gold: Gold): number | null {
  const i = relevance(hits, gold).indexOf(true);
  return i < 0 ? null : i + 1;
}

/** 위에서 k 개 안에 필요한 근거가 모두 있나 */
export function allNeedsAtK(hits: { title: string; content: string }[], gold: Gold, k: number): boolean {
  const top = hits.slice(0, k);
  return gold.every((need) => top.some((h) => need.some((m) => matches(h, m))));
}

const mean = (xs: number[]): number => xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : 0;

/** Hit Rate@k: 위에서 k 개 안에 정답이 있는 질문의 비율. ranks 는 질문마다 첫 정답 순위 */
export const hitAtK = (ranks: (number | null)[], k: number): number => mean(ranks.map((r) => (r != null && r <= k ? 1 : 0)));

/** MRR: 첫 정답 순위 역수의 평균. 목록(5개) 밖이면 0 이라 MRR@5 다 */
export const mrr = (ranks: (number | null)[]): number => mean(ranks.map((r) => (r == null ? 0 : 1 / r)));

export interface Scored {
  type: string;
  rank: number | null;
  /** 다중 근거 문항: 위에서 5개 안에 근거가 모두 있나 */
  allAt5?: boolean;
  ms: number;
}

export function summarize(rows: Scored[]) {
  const answerable = rows.filter((r) => r.type !== "답 없음");
  const ranks = answerable.map((r) => r.rank);
  const multi = rows.filter((r) => r.type === "다중 근거");
  return {
    n: answerable.length,
    hit1: hitAtK(ranks, 1),
    hit3: hitAtK(ranks, 3),
    hit5: hitAtK(ranks, 5),
    mrr: mrr(ranks),
    multiN: multi.length,
    multiAll5: mean(multi.map((r) => (r.allAt5 ? 1 : 0))),
    /** 함수가 잰 검색 시간(임베딩·DB·리랭킹). 답 없음 문항도 넣는다 */
    avgMs: Math.round(mean(rows.map((r) => r.ms))),
  };
}

export function distribution(xs: number[]): { n: number; min: number; median: number; max: number } | null {
  if (!xs.length) return null;
  const s = [...xs].sort((a, b) => a - b);
  const mid = Math.floor(s.length / 2);
  return { n: s.length, min: s[0], median: s.length % 2 ? s[mid] : (s[mid - 1] + s[mid]) / 2, max: s[s.length - 1] };
}

/** 최고 유사도 < 임계값이면 「답 없음」으로 볼 때, 관측값을 임계값으로 하나씩 대어 본다 */
export function thresholdSweep(answerable: number[], unanswerable: number[]) {
  return [...new Set([...answerable, ...unanswerable])].sort((a, b) => a - b).map((threshold) => ({
    threshold,
    keptAnswerable: mean(answerable.map((x) => (x >= threshold ? 1 : 0))),
    blockedUnanswerable: mean(unanswerable.map((x) => (x < threshold ? 1 : 0))),
  }));
}
