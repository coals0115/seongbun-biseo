// 화면들이 같이 쓰는 데이터: 제품 전체, 내 기준, 화장대, 최근 본 제품.
// 한 곳에서 읽어 나눠 주므로, 내 기준을 바꾸면 모든 화면의 판정이 그 자리에서 다시 계산된다
import { createContext, useCallback, useContext, useState, type ReactNode } from "react";
import type { ConcernId, Product, RuleId } from "@core/mod.ts";
import { useProducts } from "./data/products";
import { useProfile } from "./data/profile";
import { useShelf } from "./data/shelf";

export interface AppData {
  products: Product[];
  loading: boolean;
  error: string | null;
  rules: Set<RuleId>;
  setRule(id: RuleId, on: boolean): Promise<void>;
  concerns: ConcernId[];
  setConcerns(ids: ConcernId[]): Promise<void>;
  /** 고민마다 되물은 갈래(REFKW 라벨). 아직 저장하지 않고 이번 방문 동안만 쓴다 */
  refs: Partial<Record<ConcernId, string>>;
  setRef(c: ConcernId, label: string | null): void;
  /** 피부 타입. 아직 저장하지 않는다 */
  skin: string | null;
  setSkin(t: string | null): void;
  shelf: string[];
  shelfReady: boolean;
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
  const { products, loading, error } = useProducts();
  const profile = useProfile();
  const shelf = useShelf();
  const [recent, setRecent] = useState<string[]>(readRecent);
  const [refs, setRefs] = useState<Partial<Record<ConcernId, string>>>({});
  const [skin, setSkin] = useState<string | null>(null);
  const setRef = useCallback((c: ConcernId, label: string | null) => {
    setRefs((r) => {
      const next = { ...r };
      if (label) next[c] = label;
      else delete next[c];
      return next;
    });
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
    refs,
    setRef,
    skin,
    setSkin,
    shelf: shelf.ids,
    shelfReady: shelf.ready,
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
