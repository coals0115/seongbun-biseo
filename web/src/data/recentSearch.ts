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

export function clearSearches(): void {
  try {
    localStorage.removeItem(KEY);
  } catch {
    // 지울 것이 없다
  }
}
