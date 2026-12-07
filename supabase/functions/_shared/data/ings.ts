import data from "./prototype.json" with { type: "json" };
import type { Grade } from "./topics.ts";

/** prototype.json 의 출처 칸을 화면 말로 바꾼다(원본은 손으로 고치지 않는다). 「고시」, 「RCT」는 어려운 말이다 */
const SOURCE: Record<string, string> = {
  "고시 별표2": "식약처 기준",
  "RCT 280명": "무작위 시험 280명",
};

export const ING: Record<string, { text: string; source: string; grade?: Grade }> = Object.fromEntries(
  Object.entries(data.ING as unknown as Record<string, [string, string, Grade?]>).map(([k, [text, src, grade]]) => {
    const source = SOURCE[src] ?? src;
    return [k, grade === undefined ? { text, source } : { text, source, grade }];
  }),
);
