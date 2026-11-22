import data from "./prototype.json" with { type: "json" };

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
}

// 프로토타입의 prods(예시 제품 키)는 추출 스크립트가 버린다
export const TOPIC: Record<string, Topic> = Object.fromEntries(
  Object.entries(data.TOPIC).map(([id, t]) => [id, { id, ...t }]),
) as unknown as Record<string, Topic>;
