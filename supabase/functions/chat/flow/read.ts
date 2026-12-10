// read 단계: 글 한 편에서 상황과 물은 것을 뽑는 구조화 출력, 그리고 코드가 미리 챙기는 조회 재료
import { z } from "zod";

export const ASK_KINDS = ["order", "together", "worth", "choose", "effect", "recommend", "reaction", "howto"] as const;
export type AskKind = (typeof ASK_KINDS)[number];

/** 모델에 따라 선택 칸을 못 다뤄서 모두 필수다. 없으면 빈 글·빈 배열·0 */
export const readSchema = z.object({
  offTopic: z.boolean(),
  skin: z.array(z.string()),
  concerns: z.array(z.string()),
  reaction: z.string(),
  owned: z.array(z.string()),
  candidates: z.array(z.string()),
  ingredients: z.array(z.string()),
  asks: z.array(z.object({ kind: z.enum(ASK_KINDS), text: z.string() })),
  wantsProducts: z.boolean(),
  constraints: z.object({ avoid: z.array(z.string()), maxPrice: z.number(), texture: z.string() }),
  outOfScope: z.array(z.string()),
});
export type Read = z.infer<typeof readSchema>;

/** 읽기 출력이 끝내 형식에 안 맞을 때: 글 전체를 물은 것 하나로 둔다 */
export const fallbackRead = (question: string): Read => ({
  offTopic: false,
  skin: [],
  concerns: [],
  reaction: "",
  owned: [],
  candidates: [],
  ingredients: [],
  asks: [{ kind: "howto", text: question.slice(0, 200) }],
  wantsProducts: false,
  constraints: { avoid: [], maxPrice: 0, texture: "" },
  outOfScope: [],
});

/** 화장품과 무관한 말. 모델이 offTopic 이라 해도 뽑힌 것이 있으면 답한다 */
export const isOffTopic = (r: Read): boolean =>
  r.offTopic && ![r.asks, r.concerns, r.ingredients, r.owned, r.candidates].some((x) => x.length);

/**
 * 바르는 순서의 관례 문장. flow/basics.ts 의 「바르는 순서」(미국 피부과학회)는 세안 → 약 → 보습제·선크림 → 화장까지만 말하고,
 * 토너·세럼·로션 사이를 「묽은 것부터」로 정한 1차 출처는 찾지 못했다(2026-12-11). 그래서 연구가 아니라 관례라고 밝혀 답한다.
 * 조회 재료로 모델에 주고, 답에 빠지면 render 가 붙인다. 코드가 붙이는 문장이라 근거 확인이 지우지 않는다
 */
export const ORDER_CONVENTION = "토너·세럼·앰플·로션·크림 사이는 연구로 정해진 순서는 아니지만 보통 묽은 것부터 발라요.";

export const asksOrder = (r: Read): boolean => r.asks.some((a) => a.kind === "order");

const KIND_WORDS: Partial<Record<AskKind, string>> = {
  order: "바르는 순서",
  together: "순서 간격",
  reaction: "자극 중단 하나씩",
};

/** 모델이 부르지 않아도 바르는 법 기본 지식을 챙기려고 코드가 만드는 검색 말 */
export const basicsQuery = (r: Read): string =>
  [...r.asks.flatMap((a) => [KIND_WORDS[a.kind] ?? "", a.text]), r.reaction, ...r.concerns, ...r.ingredients, ...r.owned].join(" ");

/** 화면의 「이 결과를 어떻게 찾았나」에 보일 질문 종류(첫 번째 물음 기준. web HowFound.tsx) */
const ROUTE_OF: Record<AskKind, string> = {
  order: "routine",
  together: "routine",
  howto: "routine",
  worth: "evidence",
  effect: "evidence",
  recommend: "category",
  choose: "product",
  reaction: "trouble",
};
export const routeOf = (r: Read): string => ROUTE_OF[r.asks[0]?.kind ?? "effect"];
