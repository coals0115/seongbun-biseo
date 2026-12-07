import data from "./prototype.json" with { type: "json" };

export type ConcernId = "acne" | "dry" | "sens" | "tone" | "oil" | "red" | "pore" | "wrinkle";

export interface Concern {
  t: string;
  kw: RegExp;
  ings: string[];
  q?: string;
  ref?: string[];
  sun?: boolean;
}

// 정규식은 JSON에 못 담아 키워드만 여기에 둔다. 나머지 필드는 prototype.json에서 온다
const KW: Record<ConcernId, RegExp> = {
  // 「올라」만으로는 「기미도 올라오는」까지 걸려서, 무엇이 올라오는지 같이 적힌 말만 잡는다
  acne: /여드름|트러블|뾰루지|좁쌀|화농|고름|블랙헤드|뭐가 나|자꾸 나|뭐가 올라|자꾸 올라|빨갛게 올라|붉게 올라/,
  dry: /건조|당김|당기|당겨|각질|푸석/,
  // 「가려」만 두면 「컨실러로 안 가려져요」까지 걸려서 가려움 쪽 말만 잡는다
  sens: /민감|따가|따끔|자극|가려[워움운]|가렵|뒤집|예민|장벽/,
  tone: /자국|흉터|색소|잡티|기미|톤|칙칙|미백|흔적|하얘/,
  oil: /유분|개기름|번들|피지|기름/,
  red: /붉은기|홍조|빨개|얼굴이 붉/,
  pore: /모공/,
  wrinkle: /주름|탄력|노화|처짐/,
};

const raw = data.CONCERN as Record<ConcernId, Omit<Concern, "kw">>;

// 프로토타입 표기를 식약처 표준명(제품 전성분에 실제로 적히는 이름)으로 바로잡는다
const STANDARD: Record<string, string> = { "트라넥삼산": "트라넥사믹애씨드", "아젤라익산": "아젤라익애씨드" };
// 2026-12 근거 정리에서 「근거 있음」(3등급)으로 확인한 성분을 고민에 더한다(scripts/data/topics_extra_papers.json)
const MORE: Partial<Record<ConcernId, string[]>> = {
  acne: ["살리실릭애씨드"],
  dry: ["소듐하이알루로네이트"],
};

export const CONCERN = Object.fromEntries(
  (Object.keys(KW) as ConcernId[]).map((id) => [id, {
    ...raw[id],
    ings: [...new Set([...raw[id].ings.map((i) => STANDARD[i] ?? i), ...(MORE[id] ?? [])])],
    kw: KW[id],
  }]),
) as Record<ConcernId, Concern>;

export const REFKW: Partial<Record<ConcernId, Record<string, RegExp>>> = {
  acne: {
    "턱·입가에 반복": /턱|입가|생리/,
    "고름이 잡힘": /고름|화농|노랗/,
    "좁쌀·블랙헤드": /좁쌀|블랙헤드/,
    "빨갛게 올라옴": /빨갛|붉게/,
  },
  dry: { "겉은 번들, 속은 당김": /번들|기름/ },
  sens: { "새 제품 쓸 때만": /새 제품|바꾸면|새로/ },
  tone: {
    "갈색 자국": /갈색/,
    "붉은 자국": /붉은 자국|빨간 자국/,
    "전체적으로 칙칙함": /칙칙|하얘|미백/,
  },
};
