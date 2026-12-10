// answer 단계와 check 단계의 구조화 출력. 답을 글이 아니라 칸으로 받아서, 확인도 칸 단위로 하고 걸린 칸만 고친다
import { z } from "zod";
import type { Read } from "./read.ts";

export const answerSchema = z.object({
  understood: z.string(),
  answers: z.array(z.object({ ask: z.string(), verdict: z.string(), why: z.string() })),
  skip: z.string(),
  todo: z.string(),
  products: z.array(z.object({ id: z.string(), reason: z.string() })),
  next: z.array(z.string()),
  outOfScopeNote: z.string(),
  sources: z.array(z.string()),
});
export type Answer = z.infer<typeof answerSchema>;

export const checkSchema = z.object({
  problems: z.array(z.object({ item: z.string(), reason: z.string() })),
});
export type Problem = z.infer<typeof checkSchema>["problems"][number];

export const MAX_PRODUCTS = 3;
export const MAX_NEXT = 3;

/** 비서가 할 일을 사용자 할 일 칸에 적은 것 */
const NOT_A_USER_TODO = /조회|검색해|다시\s*찾|추천해\s*(드|요)|추천합니다|추천\s*목록|제품이\s*추가|제안해|권유|사용자/;
/** 모델에 준 자료 이름이 답에 새면 칸을 버리지 않고 말만 바꾼다 */
/** 모델이 가끔 한 칸에 줄바꿈 뒤 다음 칸 이름(answers: …)까지 쏟는다(2026-12-11 실측 16개 중 3개). 앞부분만 쓴다. 글자가 없으면 빈 글 */
const firstPart = (s: string) => {
  const head = s.split(/\\n|\n|\s*(?:answers|skip|todo|products|next|sources|outOfScopeNote)\s*:/)[0].trim();
  return /[가-힣A-Za-z0-9]/.test(head) ? head : "";
};
const say = (s: string) => firstPart(s).replace(/(조회|검색)\s*결과/g, "자료");

/**
 * 모델이 낸 답을 약속에 맞춘다(코드): 제품은 사 달라고 했을 때만, 조회에서 나온 id 중 제외가 아닌 것 3개까지.
 * 답 칸이 비었으면 물은 것마다 모른다고 채운다
 */
export function shape(a: Answer, read: Read, rows: ReadonlyMap<string, { level: string }>, unknown: string): Answer {
  const seen = new Set<string>();
  const products = (read.wantsProducts ? a.products : []).filter((p) => {
    const row = rows.get(p.id);
    if (!row || row.level === "out" || seen.has(p.id)) return false;
    seen.add(p.id);
    return true;
  }).slice(0, MAX_PRODUCTS);
  const answers = a.answers.length ? a.answers : read.asks.map((x) => ({ ask: x.text, verdict: unknown, why: "" }));
  return {
    ...a,
    understood: say(a.understood),
    answers: answers.map((x) => ({ ask: say(x.ask), verdict: say(x.verdict), why: say(x.why) })),
    skip: say(a.skip),
    todo: NOT_A_USER_TODO.test(a.todo) ? "" : say(a.todo),
    outOfScopeNote: say(a.outOfScopeNote),
    products: products.map((p) => ({ id: p.id, reason: say(p.reason) })),
    next: a.next.map(firstPart).filter(Boolean).slice(0, MAX_NEXT),
  };
}
