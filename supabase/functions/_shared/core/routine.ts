import { ACT, ACT_FRONT, ACT_NAME, ACTIVE_CATS, DAYS, NON_FACE_CATS, ORD, SUN_CATS } from "../data/forms.ts";
import type { Act, Product } from "./types.ts";

export type Slot = "am" | "pm" | "both";

/** 자외선 차단 제품인가(선크림·선스틱·선쿠션) */
export const isSun = (p: Product): boolean => SUN_CATS.has(p.cat);

/** 얼굴 루틴에 넣는 종류인가. 메이크업·립·바디·헤어는 뺀다 */
export const inRoutine = (p: Product): boolean => !NON_FACE_CATS.has(p.cat);

/**
 * 위치를 보지 않는 성분.
 * 레티놀·레티날은 0.01-1% 로 아주 적게 써도 작용하는 성분이라 전성분 뒤쪽에 있는 것이 보통이다
 * (디오디너리 레티놀 1% 도 8개 중 4번째, 이름에 레티놀을 내세운 제품 대부분이 0.4 뒤).
 * BPO 는 의약품 주성분으로만 들어간다.
 */
const ANY_POSITION: ReadonlySet<Act> = new Set<Act>(["ret", "bpo"]);

/** 그 성분을 제품이 내세우거나(주성분 표시·이름), 전성분 앞쪽에 있나 */
function counts(p: Product, a: Act): boolean {
  const at = p.inci.findIndex((i) => ACT[a].includes(i));
  if (at < 0) return false;
  if (ANY_POSITION.has(a) || p.pa === a || ACT_NAME[a]?.test(p.name)) return true;
  return at < p.inci.length * ACT_FRONT;
}

/**
 * 제품에 든 활성 성분. ACT 순서, 중복 없음.
 * 얼굴에 바르고 남겨 두는 종류(ACTIVE_CATS)만 본다. 씻어 내는 제품·메이크업·바디·선케어는 없는 것으로 본다.
 * 전성분 뒤쪽에 조금 든 성분은 치지 않는다(counts).
 * 레티놀과 AHA 가 한 제품에 같이 들었으면 레티놀 제품으로만 본다: 요일표에서 한 제품이 두 성분의 날을 다 차지하지 않게.
 */
export function actsOf(p: Product): Act[] {
  if (!ACTIVE_CATS.has(p.cat)) return [];
  const acts = (Object.keys(ACT) as Act[]).filter((a) => counts(p, a));
  return acts.includes("ret") ? acts.filter((a) => a !== "aha") : acts;
}

export function slotOf(p: Product): Slot {
  const a = actsOf(p);
  if (isSun(p)) return "am";
  if (a.some((x) => x === "ret" || x === "aha" || x === "bpo")) return "pm";
  if (a.includes("vc")) return "am";
  return "both";
}

const CAT_WHY: Record<string, string> = {
  토너: "세안 직후",
  에센스: "토너 다음",
  세럼: "토너 다음",
  크림: "마지막 보습",
  로션: "세럼 다음",
  미스트: "세안 직후",
  패드: "세안 직후",
  마스크: "세럼 다음, 가끔",
  팩: "세럼 다음, 가끔",
  코팩: "세안 뒤, 가끔",
  패치: "붙이는 자리에만",
  페이스오일: "크림 다음",
  리무버: "세안 전",
  클렌징폼: "세안",
  클렌저: "세안",
  "클렌징오일·밤": "세안 첫 단계",
  클렌징워터: "세안",
  클렌징티슈: "세안",
  필링: "세안 뒤, 가끔",
};

export function whyOf(p: Product): string {
  const a = actsOf(p);
  if (isSun(p)) return "마지막 단계, 매일";
  if (a.includes("ret")) return "빛에 분해돼서 저녁에";
  if (a.includes("aha")) return "햇빛에 민감해져서 저녁에";
  if (a.includes("bpo")) return "그 자리에만 얇게";
  if (a.includes("vc")) return "아침에";
  return CAT_WHY[p.cat] ?? "";
}

/**
 * 레티놀·AHA는 저녁에 날을 나눈다. 근거 문서가 정한 일정이 아니라 예시다.
 * 둘 다 있으면 레티놀 월·목, AHA 화·금으로 사이에 쉬는 날을 둔다(사흘 연속 쓰지 않게).
 * 레티놀만 있으면 이틀에 한 번(월·수·금), AHA만 있으면 주 2번(화·토).
 */
export function weekPlan(ps: Product[]): (Act | "")[] | null {
  const r = ps.some((p) => actsOf(p).includes("ret"));
  const a = ps.some((p) => actsOf(p).includes("aha"));
  if (r && a) return ["ret", "aha", "", "ret", "aha", "", ""];
  if (r) return ["ret", "", "ret", "", "ret", "", ""];
  if (a) return ["", "aha", "", "", "", "aha", ""];
  return null;
}

const AFTER_WASH = "세안 직후";

/** 순서표에 없는 종류(기타·세트처럼 무엇인지 모르는 것)는 크림 다음, 선크림 앞에 둔다 */
const UNKNOWN_ORD = 5.8;

export function routine(
  ps: Product[],
  slot: "am" | "pm",
): { product: Product; why: string; days: string }[] {
  const w = weekPlan(ps);
  return ps
    .filter((p) => {
      if (!inRoutine(p)) return false;
      const s = slotOf(p);
      return s === slot || s === "both";
    })
    // 같은 종류끼리는 「세안 직후」에 바르는 제품을 먼저 둔다(레티놀 토너가 세안 직후 각질 토너보다 앞서지 않게)
    .sort((x, y) =>
      (ORD[x.cat] ?? UNKNOWN_ORD) - (ORD[y.cat] ?? UNKNOWN_ORD) ||
      Number(whyOf(y) === AFTER_WASH) - Number(whyOf(x) === AFTER_WASH) ||
      (x.id < y.id ? -1 : x.id > y.id ? 1 : 0)
    )
    .map((p) => {
      const a = actsOf(p);
      const d = slot === "pm" && w
        ? DAYS.filter((_, i) => w[i] && a.includes(w[i] as Act)).join("·")
        : "";
      return { product: p, why: whyOf(p), days: d ? d + "만" : "" };
    });
}
