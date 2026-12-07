// 화면 테스트용: 계획 1 testdata 제품과 고정한 내 기준으로 화면을 그린다
import type { ReactNode } from "react";
import { render } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import type { RuleId } from "@core/mod.ts";
import { loadProducts } from "@core/testdata/load.ts";
import { resetQuickProfile } from "../components/QuickProfile";
import { AppDataContext, type AppData } from "../state";

export const TEST_PRODUCTS = Object.values(loadProducts());
/** 프로토타입 기본값처럼 기준 4개를 켠 상태(계획 1 value_test 와 같음) */
export const ALL_RULES: ReadonlySet<RuleId> = new Set<RuleId>(["frag", "come", "alc", "talc"]);

export function fakeData(over: Partial<AppData> = {}): AppData {
  return {
    products: TEST_PRODUCTS,
    loading: false,
    error: null,
    rules: new Set<RuleId>(),
    setRule: async () => {},
    concerns: [],
    setConcerns: async () => {},
    refs: {},
    setRef: async () => {},
    skin: null,
    setSkin: async () => {},
    flush: async () => {},
    shelf: [],
    shelfReady: true,
    shelfError: null,
    sessionReady: true,
    loadError: null,
    retry: async () => {},
    addToShelf: async () => {},
    removeFromShelf: async () => {},
    recent: [],
    markRecent: () => {},
    ...over,
  };
}

export function renderAt(path: string, pattern: string, element: ReactNode, data: AppData) {
  const ui = (d: AppData) => (
    <AppDataContext.Provider value={d}>
      <MemoryRouter initialEntries={[path]}>
        <Routes>
          <Route path={pattern} element={element} />
        </Routes>
      </MemoryRouter>
    </AppDataContext.Provider>
  );
  // 「내 피부에 맞춰 보기」가 앞 시험에서 보였던 기억을 지운다
  resetQuickProfile();
  const r = render(ui(data));
  return { ...r, rerenderWith: (d: AppData) => r.rerender(ui(d)) };
}
