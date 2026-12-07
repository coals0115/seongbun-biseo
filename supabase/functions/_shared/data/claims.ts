// 제품이 내세우는 말: 알아보는 정규식과 화면 글만 둔다. 판단은 core/claims.ts가 한다.
// 기준: 화장품법 제13조①(시행 2025-08-01 판) 1호 의약품 오인, 2호 기능성 오인. 그 밖은 리서치 근거

/** 판매 문구 꼬리표(기획·증정 등)는 효능 주장이 아니라 확인하지 않는다 */
export const SALES =
  /단독|기획|증정|1\+1|올영|특가|pick|한정|리뉴얼|new|콜라보|대용량|소용량|더블|세트|에디션|리필|\d+입|\d+매|1등|1위|하루|무드등|키링|선물|본품|추가|택|골라|산리오|포켓몬|한교동/i;

export type ClaimVerdict = "yes" | "none" | "law";
export interface ClaimResult {
  verdict: ClaimVerdict;
  title: string;
  body: string;
  source: string;
}

export type ClaimId = "whiten" | "wrinkle" | "drug" | "irritation" | "amount" | "pdrn";
export interface ClaimRule {
  id: ClaimId;
  re: RegExp;
}

/** 위에서부터 처음 맞는 규칙 하나를 쓴다 */
export const CLAIM_RULES: ClaimRule[] = [
  { id: "whiten", re: /미백|흔적|기미|잡티|브라이트|화이트닝|토닝|멜라/ },
  { id: "wrinkle", re: /주름|탄력|리프팅|안티에이징/ },
  { id: "drug", re: /치료|완치|낫는|낫게|염증 ?제거|여드름 ?박멸/ },
  { id: "irritation", re: /자극 ?(도)? ?(zero|제로|0)|무자극|노자극/i },
  { id: "amount", re: /고함량|고농축|\d+(\.\d+)? ?%|퍼센트|순수/ },
  { id: "pdrn", re: /pdrn|연어|피디알엔|c-pdrn/i },
];

const r = (verdict: ClaimVerdict, title: string, body: string, source: string): ClaimResult => ({
  verdict,
  title,
  body,
  source,
});

/** 화면 글. 숫자가 들어가는 글은 숫자를 받아 글을 만드는 틀이다 */
export const CLAIM_TEXT = {
  whiten: {
    fn: r("yes", "기능성 화장품 심사를 받은 제품이에요", "상품 정보에 기능성 화장품 심사(또는 보고)를 마쳤다고 적혀 있어요. 미백인지 주름인지는 나와 있지 않아요", "상품정보 제공고시"),
    notFn: r("law", "기능성 화장품이 아닌데 미백을 내세워요", "기능성 화장품이 아닌데 그렇게 보이게 하는 광고는 법으로 금지돼 있어요", "화장품법 제13조①2호"),
  },
  wrinkle: {
    fn: r("yes", "기능성 화장품 심사를 받은 제품이에요", "주름 개선으로 받았는지는 상품 정보에 나와 있지 않아요", "상품정보 제공고시"),
    notFn: r("law", "기능성 화장품이 아닌데 주름 개선을 내세워요", "기능성 화장품이 아닌데 그렇게 보이게 하는 광고는 법으로 금지돼 있어요", "화장품법 제13조①2호"),
  },
  drug: r("law", "의약품처럼 보이게 하는 표현이에요", "화장품은 질병을 치료한다고 광고할 수 없어요", "화장품법 제13조①1호"),
  irritation: r("none", "자극 0을 보장하는 기준은 찾지 못했어요", "자극 시험 결과는 그 시험 조건(사람 수·기간)에서만 의미가 있어요. 내 피부 반응은 따로 봐야 해요", "근거를 찾지 못함"),
  amount: {
    above: (pc: number, lo: number, hi: number, note: string) =>
      r("none", `${pc}%는 연구로 확인된 함량(${lo}-${hi}%)보다 높아요`, `더 높다고 효과가 더 좋다는 근거는 없어요(${note})`, "성분 비서가 모은 연구"),
    below: (pc: number, lo: number, hi: number) =>
      r("none", `${pc}%는 연구로 확인된 함량(${lo}-${hi}%)보다 낮아요`, "이 함량으로 시험한 연구가 없다는 뜻이고, 효과가 없다는 뜻은 아니에요", "성분 비서가 모은 연구"),
    inRange: (pc: number, note: string) => r("yes", `${pc}%는 연구로 확인된 함량 안이에요`, note, "성분 비서가 모은 연구"),
    noRange: (pc: number, form: string) =>
      r("none", `${pc}%라고 적혀 있지만, 이 성분(${form})은 아직 연구로 확인된 함량을 정리하지 않았어요`, "그래서 많다 적다를 판단하지 않아요", "성분 비서가 모은 연구"),
    pureVc: r("none", "순수 비타민C는 pH가 맞아야 흡수돼요", "pH 3.5 미만에서 피부에 들어가요. 제품 pH는 공개되지 않아요", "Pinnell 2001"),
    unknown: r("none", "함량을 확인할 수 없어요", "제품명과 전성분에 함량이 적혀 있지 않아요. 고함량이라는 말에는 정해진 기준이 없어요", "성분 비서가 제품 표시를 센 결과"),
  },
  pdrn: r("none", "바르는 PDRN은 근거가 거의 없어요", "주사로 넣는 PDRN은 상처 회복 근거가 있지만, 바르는 제품의 효과를 직접 본 좋은 연구는 찾지 못했어요", "Lampridou 2024"),
};
