// 최근 검색어(이 브라우저에만 둔다)
const KEY = "seongbun.searches";
const MAX = 8;

export function readSearches(): string[] {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) ?? "[]");
    return Array.isArray(v) ? v.filter((x) => typeof x === "string" && x).slice(0, MAX) : [];
  } catch {
    return [];
  }
}

/** 링크는 남기지 않는다(길고, 다시 누를 일이 없다) */
export function addSearch(q: string): string[] {
  const t = q.trim();
  if (!t || /https?:|oliveyoung/i.test(t) || t.length > 40) return readSearches();
  const next = [t, ...readSearches().filter((x) => x !== t)].slice(0, MAX);
  try {
    localStorage.setItem(KEY, JSON.stringify(next));
  } catch {
    // 저장이 막혀도 검색은 된다
  }
  return next;
}

// ── 목록 화면에서 고른 것(정렬·펼친 개수·스크롤). 제품을 보고 뒤로 왔을 때 그대로 돌려놓는 데 쓴다.
// 탭을 닫으면 사라지게 sessionStorage 에 둔다
const VKEY = "seongbun.views";
const VMAX = 30;

export type ViewState = Record<string, string | number | boolean>;

function readViews(): [string, ViewState][] {
  try {
    const v = JSON.parse(sessionStorage.getItem(VKEY) ?? "[]");
    return Array.isArray(v) ? v.filter((x) => Array.isArray(x) && typeof x[0] === "string" && x[1] && typeof x[1] === "object") : [];
  } catch {
    return [];
  }
}

/** key: 방문 기록 한 칸(location.key + 주소)과 목록 이름 */
export function readView(key: string): ViewState {
  return readViews().find(([k]) => k === key)?.[1] ?? {};
}

/** 바뀐 값만 넘기면 합쳐서 둔다. 오래된 화면 것부터 버린다 */
export function writeView(key: string, patch: ViewState): void {
  const all = readViews();
  const old = all.find(([k]) => k === key)?.[1] ?? {};
  const next = [[key, { ...old, ...patch }] as [string, ViewState], ...all.filter(([k]) => k !== key)].slice(0, VMAX);
  try {
    sessionStorage.setItem(VKEY, JSON.stringify(next));
  } catch {
    // 저장이 막혀도 화면은 그대로 쓴다
  }
}

export function clearSearches(): void {
  try {
    localStorage.removeItem(KEY);
  } catch {
    // 지울 것이 없다
  }
}
