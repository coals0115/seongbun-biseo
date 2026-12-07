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
 * 여기 없는 종류(바디·헤어·메이크업)는 얼굴 루틴 순서가 없어 맨 뒤에 온다
 */
export const ORD: Record<string, number> = {
  "클렌징오일·밤": 0.1,
  "클렌징워터": 0.15,
  "클렌징폼": 0.2,
  "필링": 0.3,
  "패드": 0.8,
  ...data.ORD,
  "미스트": 1.2,
  "마스크": 3.5,
  "팩": 3.6,
  "패치": 4.2,
  "로션": 4.5,
  "페이스오일": 5.5,
  "선스틱": 6.1,
  "선쿠션": 6.2,
};
/** 자외선 차단 제품 종류 */
export const SUN_CATS: ReadonlySet<string> = new Set(["선크림", "선스틱", "선쿠션", "선스프레이·패치"]);
/** 씻어 내는 제품 종류. 활성 성분이 들어 있어도 피부에 남지 않으므로 루틴 시간대·성분 조합 판단에서 뺀다 */
export const WASH_OFF_CATS: ReadonlySet<string> = new Set([
  "클렌징폼", "클렌징오일·밤", "클렌징워터", "클렌징티슈", "클렌저", "리무버", "필링", "바디워시", "샴푸", "트리트먼트",
]);
export const DAYS: string[] = data.DAYS;
