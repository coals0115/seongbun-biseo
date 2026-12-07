// 화면들이 같이 쓰는 데이터: 제품 전체, 내 기준, 화장대, 최근 본 제품.
// 한 곳에서 읽어 나눠 주므로, 내 기준을 바꾸면 모든 화면의 판정이 그 자리에서 다시 계산된다
import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from "react";
import { isOAuthReturn } from "./lib/link";
import { ensureSession } from "./lib/session";
import type { ConcernId, Product, RuleId } from "@core/mod.ts";
import { useProducts } from "./data/products";
import { useProfile } from "./data/profile";
import { useShelf } from "./data/shelf";
import { useSession } from "./lib/session";

export interface AppData {
  /** 내 피부(고민·기준)를 서버에서 다 읽었는지. 읽기 전에 「고민이 없다」고 단정하지 않으려고 쓴다 */
  profileReady?: boolean;
  products: Product[];
  loading: boolean;
  error: string | null;
  rules: Set<RuleId>;
  setRule(id: RuleId, on: boolean): Promise<void>;
  concerns: ConcernId[];
  setConcerns(ids: ConcernId[]): Promise<void>;
  /** 고민마다 되물은 갈래(REFKW 라벨). profiles.answers 에 저장한다 */
  refs: Partial<Record<ConcernId, string>>;
  setRef(c: ConcernId, label: string | null): Promise<void>;
  /** 피부 타입. profiles.skin 에 저장한다 */
  skin: string | null;
  setSkin(t: string | null): Promise<void>;
  /** 내 기준 저장 줄이 비면 풀린다(서버가 최신 기준을 읽게 물어보기 전에 기다린다) */
  flush(): Promise<void>;
  shelf: string[];
  shelfReady: boolean;
  /** 화장대를 못 읽었으면 이유 */
  shelfError: string | null;
  /** 익명 로그인이 끝났나 */
  sessionReady: boolean;
  /** 로그인·내 기준·화장대·제품 중 못 읽은 것이 있으면 첫 이유. 배너 하나로 보여 준다 */
  loadError: string | null;
  /** 못 읽은 것을 모두 다시 읽는다 */
  retry(): Promise<void>;
  addToShelf(id: string): Promise<void>;
  removeFromShelf(id: string): Promise<void>;
  recent: string[];
  markRecent(id: string): void;
}

export const AppDataContext = createContext<AppData | null>(null);

const RECENT_KEY = "seongbun.recent";

function readRecent(): string[] {
  try {
    const v = JSON.parse(localStorage.getItem(RECENT_KEY) ?? "[]");
    return Array.isArray(v) ? v.filter((x) => typeof x === "string").slice(0, 10) : [];
  } catch {
    return [];
  }
}

export function AppDataProvider({ children }: { children: ReactNode }) {
  const session = useSession();
  const { products, loading, error, reload: reloadProducts } = useProducts();
  const profile = useProfile();
  const shelf = useShelf();
  const [recent, setRecent] = useState<string[]>(readRecent);
  const loadError = session.error ?? profile.error ?? shelf.error ?? error;
  const { retry: retrySession } = session;
  const { reload: reloadProfile } = profile;
  const { reload: reloadShelf } = shelf;
  const retry = useCallback(async () => {
    // 로그인부터 다시 하고, 못 읽은 것만 다시 읽는다(이미 읽은 것은 그대로 둔다)
    await retrySession();
    if (error) reloadProducts(); // 제품을 이미 읽었으면 다시 읽지 않는다
    await Promise.all([reloadProfile(), reloadShelf()]);
  }, [retrySession, error, reloadProducts, reloadProfile, reloadShelf]);
  // 구글 로그인에서 돌아왔으면(주소에 코드·토큰·오류) 세션을 다시 확인하고 내 기준·화장대를 다시 읽는다.
  // 연결에 실패했을 때도 익명 세션은 그대로이므로 익명 기록이 다시 읽힌다
  // (화면이 주소를 정리하기 전에 읽도록 첫 렌더에서 잡아 둔다)
  const [returned] = useState(() => isOAuthReturn(location));
  useEffect(() => {
    if (!returned) return;
    void ensureSession().then(() => Promise.all([reloadProfile(), reloadShelf()])).catch(() => {});
    // 처음 한 번만: 돌아온 직후의 주소는 화면이 정리하기 전에 읽는다
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const markRecent = useCallback((id: string) => {
    setRecent((r) => {
      const next = [id, ...r.filter((x) => x !== id)].slice(0, 10);
      try {
        localStorage.setItem(RECENT_KEY, JSON.stringify(next));
      } catch {
        // 저장이 막혀도 이번 방문 동안은 쓴다
      }
      return next;
    });
  }, []);
  const value: AppData = {
    products,
    loading,
    error,
    rules: profile.rules,
    setRule: profile.setRule,
    concerns: profile.concerns,
    setConcerns: profile.setConcerns,
    refs: profile.answers,
    setRef: profile.setAnswer,
    skin: profile.skin,
    setSkin: profile.setSkin,
    flush: profile.flush,
    shelf: shelf.ids,
    shelfReady: shelf.ready,
    profileReady: profile.ready,
    shelfError: shelf.error,
    sessionReady: !!session.session,
    loadError,
    retry,
    addToShelf: shelf.add,
    removeFromShelf: shelf.remove,
    recent,
    markRecent,
  };
  return <AppDataContext.Provider value={value}>{children}</AppDataContext.Provider>;
}

export function useAppData(): AppData {
  const v = useContext(AppDataContext);
  if (!v) throw new Error("AppDataProvider 밖에서 useAppData 를 불렀다");
  return v;
}

/** id → 제품 */
export function useProductMap(): Map<string, Product> {
  const { products } = useAppData();
  const [cache] = useState(() => new WeakMap<Product[], Map<string, Product>>());
  let m = cache.get(products);
  if (!m) {
    m = new Map(products.map((p) => [p.id, p]));
    cache.set(products, m);
  }
  return m;
}
