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
export const ORD: Record<string, number> = data.ORD;
export const DAYS: string[] = data.DAYS;
