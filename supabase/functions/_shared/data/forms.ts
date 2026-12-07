import data from "./prototype.json" with { type: "json" };
import type { Act } from "../core/types.ts";

// 실데이터 표기 → 프로토타입 표 키. prototype.json은 추출 스크립트가 다시 만들므로 손대지 않고
// 여기서 덧붙인다. 실데이터(283개)에서 레티날은 「레틴알」 15개·「레티날」 2개,
// HPR은 「하이드록시피나콜론레티노에이트」 18개·「…코론…」 0개다.
export const SPELLING: Record<"vc" | "ret" | "nia", Record<string, string>> = {
  vc: {},
  ret: {
    "레틴알": "레티날",
    "하이드록시피나콜론레티노에이트": "하이드록시피나코론레티노에이트",
  },
  nia: {},
};

function withSpelling(): Record<"vc" | "ret" | "nia", Record<string, string>> {
  const out: Record<"vc" | "ret" | "nia", Record<string, string>> = {
    vc: { ...data.FORM.vc },
    ret: { ...data.FORM.ret },
    nia: { ...data.FORM.nia },
  };
  for (const a of ["vc", "ret", "nia"] as const) {
    for (const [variant, key] of Object.entries(SPELLING[a])) out[a][variant] = out[a][key];
  }
  return out;
}

export const FORM: Record<"vc" | "ret" | "nia", Record<string, string>> = withSpelling();
export const GOSI: Record<string, string> = data.GOSI;
export const RANGE = data.RANGE as unknown as Record<string, [number, number, string]>;
export const ACT: Record<Act, string[]> = {
  ...data.ACT,
  ret: [...new Set([...data.ACT.ret, ...Object.keys(SPELLING.ret)])],
};
export const ACTN: Record<Act, string> = data.ACTN;
/**
 * 바르는 순서. 프로토타입 표(토너·에센스·세럼·연고·크림·선크림)에, 수집 범위가 넓어지며 생긴 종류를 끼워 넣었다.
 * DB 에 옛 종류 이름(클렌저)과 새 이름(클렌징폼 등)이 섞여 있어 둘 다 둔다.
 * 여기 없는 종류: 바디·헤어·메이크업·립은 얼굴 루틴에서 빠지고(NON_FACE_CATS),
 * 무엇인지 모르는 종류(기타·세트)는 루틴이 크림 다음·선크림 앞에 둔다(routine.ts)
 */
export const ORD: Record<string, number> = {
  "리무버": 0.05,
  "클렌징오일·밤": 0.1,
  "클렌징티슈": 0.12,
  "클렌징워터": 0.15,
  "클렌징폼": 0.2,
  "클렌저": 0.2,
  "필링": 0.3,
  "패드": 0.8,
  ...data.ORD,
  "미스트": 1.2,
  "코팩": 3.4,
  "마스크": 3.5,
  "팩": 3.6,
  "패치": 4.2,
  "로션": 4.5,
  "페이스오일": 5.5,
  "선스틱": 6.1,
  "선쿠션": 6.2,
  "선스프레이·패치": 6.3,
};
/** 자외선 차단 제품 종류 */
export const SUN_CATS: ReadonlySet<string> = new Set(["선크림", "선스틱", "선쿠션", "선스프레이·패치"]);
/** 씻어 내는 제품 종류. 활성 성분이 들어 있어도 피부에 남지 않으므로 루틴 시간대·성분 조합 판단에서 뺀다 */
export const WASH_OFF_CATS: ReadonlySet<string> = new Set([
  "클렌징폼", "클렌징오일·밤", "클렌징워터", "클렌징티슈", "클렌저", "리무버", "필링", "바디워시", "샴푸", "트리트먼트",
]);
/**
 * 활성 성분(레티놀·AHA·비타민C·나이아신아마이드·BPO)을 따지는 종류: 얼굴에 바르고 남겨 두는 것만.
 * 여기 없는 종류(메이크업·립·바디·헤어·클렌저·선케어·기타)는 전성분에 그 이름이 있어도 활성 제품으로 보지 않는다.
 * 쿠션·립밤·바디워시가 「햇빛에 민감해져서 저녁에」로 루틴에 들어가던 것을 막는다.
 * 에센스·연고는 프로토타입 순서표에 있던 종류라 같이 둔다.
 * 필링은 뺐다(판단): 씻어 내는 제품이라 WASH_OFF_CATS 의 기존 판단(피부에 남지 않는다)을 따랐다.
 * AHA 가 주성분이어도 매일 저녁 순서에 넣어 요일을 나눌 제품이 아니고, 넣을 근거 문서도 없다.
 */
export const ACTIVE_CATS: ReadonlySet<string> = new Set([
  "토너", "에센스", "세럼", "크림", "로션", "미스트", "페이스오일", "패드", "마스크", "팩", "패치", "연고",
]);
/** 얼굴 루틴에 넣지 않는 종류(메이크업·립·바디·헤어). 옛 이름 쿠션·립·바디·미스트 포함 */
export const NON_FACE_CATS: ReadonlySet<string> = new Set([
  "베이스메이크업", "쿠션", "립",
  "바디로션", "바디워시", "핸드", "바디오일·미스트", "바디·미스트",
  "샴푸", "트리트먼트", "두피에센스", "헤어에센스",
]);
/**
 * 활성 성분이 전성분 앞쪽 몇 %까지 있어야 활성 제품으로 보나. 전성분은 많이 든 순서라 뒤쪽은 양이 적다.
 * core/testdata/products.json(283개)에서 정했다: AHA 를 내세우는 토너·패드·세럼은 0.09-0.38 에 몰려 있고,
 * 0.44 부터는 보습 세럼·마스크에 pH 조절용으로 조금 든 것이 섞인다. 한율 수면팩의 아스코빅애씨드는 0.68 이다.
 */
export const ACT_FRONT = 0.4;
/** 제품 이름이 그 성분을 내세우는 말. 이름에 있으면 전성분 위치를 따지지 않는다 */
export const ACT_NAME: Partial<Record<Act, RegExp>> = {
  vc: /비타민\s?C|비타\s?C|비타민\s?씨|아스코빅/i,
  aha: /AHA|아하|글리콜릭|글라이콜릭|락틱/i,
  nia: /나이아신/,
};
export const DAYS: string[] = data.DAYS;
