import type { Product } from "../core/types.ts";
import { formOf, pctFor, primaryAct } from "../core/amount.ts";
import { RANGE } from "./forms.ts";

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
export interface ClaimRule {
  re: RegExp;
  result: (p: Product) => ClaimResult;
}

const r = (verdict: ClaimVerdict, title: string, body: string, source: string): ClaimResult => ({
  verdict,
  title,
  body,
  source,
});

export const CLAIM_RULES: ClaimRule[] = [
  {
    re: /미백|흔적|기미|잡티|브라이트|화이트닝|토닝|멜라/,
    result: (p) =>
      p.fnAny
        ? r("yes", "미백·주름 등 기능성 심사필 제품이에요", "상품고시정보에 「기능성 화장품 심사(또는 보고)를 필함」. 어떤 효능으로 받았는지는 상품 정보에 없어요", "상품고시정보")
        : r("law", "기능성 심사필이 아닌데 미백을 내세워요", "기능성화장품이 아닌 화장품을 기능성화장품으로 잘못 알게 할 수 있는 광고는 금지돼요", "화장품법 제13조①2호"),
  },
  {
    re: /주름|탄력|리프팅|안티에이징/,
    result: (p) =>
      p.fnAny
        ? r("yes", "기능성 심사필 제품이에요", "어떤 효능(주름 등)으로 받았는지는 상품 정보에 없어요", "상품고시정보")
        : r("law", "기능성 심사필이 아닌데 주름 개선을 내세워요", "기능성화장품으로 잘못 알게 할 수 있는 광고는 금지돼요", "화장품법 제13조①2호"),
  },
  {
    re: /치료|완치|낫는|낫게|염증 ?제거|여드름 ?박멸/,
    result: () =>
      r("law", "의약품처럼 보이게 하는 표현이에요", "화장품은 질병을 치료한다고 광고할 수 없어요", "화장품법 제13조①1호"),
  },
  {
    re: /자극 ?(도)? ?(zero|제로|0)|무자극|노자극/i,
    result: () =>
      r("none", "「자극 0」을 보장하는 기준은 확인하지 못했어요", "자극 시험 결과는 그 시험 조건(사람 수·기간)에서만 의미가 있어요. 내 피부 반응은 따로 봐야 해요", "확인한 근거 없음"),
  },
  {
    re: /고함량|고농축|\d+(\.\d+)? ?%|퍼센트|순수/,
    result: (p) => {
      const pa = primaryAct(p);
      const f = pa ? formOf(p, pa) : null;
      const rg = f ? RANGE[f.ing] : undefined;
      const pc = f ? pctFor(p, f.ing) : null;
      if (pc != null && rg) {
        return pc > rg[1]
          ? r("none", `${pc}%는 근거 범위(${rg[0]}-${rg[1]}%)보다 높아요`, `더 높다고 효과가 더 좋다는 근거는 없어요(${rg[2]})`, "함량 근거 리서치")
          : r("yes", `${pc}%는 근거 범위 안이에요`, rg[2], "함량 근거 리서치");
      }
      if (f && f.form === "순수 비타민C") {
        return r("none", "순수 비타민C는 pH가 맞아야 흡수돼요", "pH 3.5 미만에서 피부에 들어가요. 제품 pH는 공개되지 않아요", "Pinnell 2001");
      }
      return r("none", "함량을 확인할 수 없어요", "제품명·전성분에 함량이 없어요. 「고함량」은 기준이 정해진 표현이 아니에요", "함량 표시 실측");
    },
  },
  {
    re: /pdrn|연어|피디알엔|c-pdrn/i,
    result: () =>
      r("none", "바르는 PDRN은 근거가 거의 없어요", "주사로 넣는 PDRN은 상처 회복 근거가 있지만, 바르는 제품의 효과를 직접 본 좋은 연구는 찾지 못했어요", "Lampridou 2024"),
  },
];
