// 「전성분 준비 중」 제품에 내가 넣어 확인한 전성분. 이 탭 안에서만 기억한다(sessionStorage).
// 다른 사람에게 보이는 데이터가 아니다: 서버에 올리지 않고, 탭을 닫으면 사라진다.
// 그래서 전성분 확인(/check?for=id)에서 확인한 뒤 그 제품 화면으로 돌아와도 결과가 남는다
const KEY = "seongbun.check.for.";
const MAX_TEXT = 20000;
const MAX_INCI = 300;

export interface Checked {
  /** 넣은 글 그대로(다시 넣기에서 고칠 수 있게) */
  text: string;
  /** 확인한 전성분(영문 이름은 찾은 한글 이름으로 바꾼 것) */
  inci: string[];
  /** 글에 적혀 있던 함량(전성분 이름 → %) */
  pct: Record<string, number>;
}

export function readChecked(id: string): Checked | null {
  if (!id) return null;
  try {
    const raw = sessionStorage.getItem(KEY + id);
    if (!raw) return null;
    const v = JSON.parse(raw) as Partial<Checked> | null;
    if (!v || typeof v.text !== "string" || !Array.isArray(v.inci)) return null;
    const inci = v.inci.filter((x): x is string => typeof x === "string").slice(0, MAX_INCI);
    const pct: Record<string, number> = {};
    if (v.pct && typeof v.pct === "object") {
      for (const [k, n] of Object.entries(v.pct)) if (typeof n === "number" && Number.isFinite(n)) pct[k] = n;
    }
    return { text: v.text.slice(0, MAX_TEXT), inci, pct };
  } catch {
    return null;
  }
}

export function saveChecked(id: string, v: Checked): void {
  if (!id) return;
  try {
    sessionStorage.setItem(KEY + id, JSON.stringify(v));
  } catch {
    // 저장이 막혀도 이번 화면에서는 쓴다
  }
}

export function clearChecked(id: string): void {
  if (!id) return;
  try {
    sessionStorage.removeItem(KEY + id);
  } catch {
    // 지울 것이 없는 것과 같다
  }
}
