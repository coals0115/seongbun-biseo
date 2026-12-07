import { describe, expect, it, vi } from "vitest";
import { fireEvent, render } from "@testing-library/react";
import { MemoryRouter, Route, Routes, useLocation } from "react-router-dom";
import { AppDataContext } from "../state";
import Care from "./Care";
import { fakeData, renderAt, TEST_PRODUCTS } from "./testkit";

function Where() {
  const loc = useLocation();
  return <output data-testid="where">{loc.pathname}</output>;
}

const drugState = vi.hoisted(() => ({ error: null as string | null }));
vi.mock("../data/drugs", () => ({
  useDrugs: () => ({
    loading: false,
    error: drugState.error,
    drugs: drugState.error ? [] : [
      { id: "1", name: "파티마겔2.5%(가수과산화벤조일)", company: "제약사", ingredients: "가수과산화벤조일", efficacy: "심상성 여드름", class: "일반의약품" },
      { id: "2", name: "마데카솔연고(센텔라정량추출물)", company: "제약사", ingredients: "센텔라정량추출물", efficacy: "상처", class: "일반의약품" },
    ],
  }),
}));

describe("트러블 났을 때 /care/:state", () => {
  it("빨갛게 올라옴: 과산화벤조일이 든 허가 약을 일반의약품 표시와 함께 보인다", () => {
    const { getByText, queryByText } = renderAt("/care/red", "/care/:state", <Care />, fakeData());
    getByText("약국에서 살 수 있는 약 (식약처 허가)");
    getByText("파티마겔2.5%(가수과산화벤조일)");
    expect(queryByText("마데카솔연고(센텔라정량추출물)")).toBeNull();
  });

  it("고름: 약 목록 대신 패치가 의료기기라 없다는 안내 한 줄만(구역 제목 없음)", () => {
    const { getByText, queryByText } = renderAt("/care/pus", "/care/:state", <Care />, fakeData());
    getByText(/하이드로콜로이드 패치는 의료기기라/);
    expect(queryByText("약국에서 살 수 있는 약 (식약처 허가)")).toBeNull();
  });

  it("약 목록만 못 읽으면 그 자리에 한 줄로 알리고, 나머지 안내는 그대로 보인다", () => {
    drugState.error = "drugs 읽기 실패: down";
    try {
      const { getByText, container } = renderAt("/care/red", "/care/:state", <Care />, fakeData());
      getByText(/약 목록을 불러오지 못했어요/);
      getByText("벤조일퍼옥사이드(BPO) 2.5%를 그 자리에만 바르기");
      expect(container.textContent).not.toContain("drugs 읽기 실패");
    } finally {
      drugState.error = null;
    }
  });

  it("상태 이름은 본문 제목에 한 번만 나온다", () => {
    const { getAllByText } = renderAt("/care/red", "/care/:state", <Care />, fakeData());
    expect(getAllByText("빨갛게 올라옴 (고름 없음)")).toHaveLength(1);
  });

  it("빨갛게 올라옴: 지금 할 일·하지 마세요·물어볼 것, 피부과 안내 없음", () => {
    const { getByText, container } = renderAt("/care/red", "/care/:state", <Care />, fakeData());
    getByText("빨갛게 올라옴 (고름 없음)", { selector: "h2" });
    getByText("벤조일퍼옥사이드(BPO) 2.5%를 그 자리에만 바르기");
    getByText("짜기, 스크럽");
    getByText("벤조일퍼옥사이드(BPO) 2.5%");
    expect(container.querySelector(".doctor")).toBeNull();
  });

  it("깊고 단단하고 아픔: 피부과 안내가 먼저 나온다", () => {
    const { getByText } = renderAt("/care/deep", "/care/:state", <Care />, fakeData());
    getByText("피부과 진료를 받아 보세요");
    getByText(/병변 내 주사/);
  });

  it("좁쌀·블랙헤드: 화면 끝에 살리실산이 든 화장품으로 가는 버튼이 있고, 실제 개수를 적는다", () => {
    const base = TEST_PRODUCTS[0];
    const products = [
      { ...base, id: "S1", inci: ["정제수", "살리실릭애씨드"] },
      { ...base, id: "S2", inci: ["정제수", "글리세린", "살리실릭애씨드"] },
      { ...base, id: "N1", inci: ["정제수"] },
    ];
    const { getByRole, getByText, getByTestId } = render(
      <AppDataContext.Provider value={fakeData({ products })}>
        <MemoryRouter initialEntries={["/care/white"]}>
          <Routes>
            <Route path="/care/:state" element={<Care />} />
            <Route path="*" element={<Where />} />
          </Routes>
        </MemoryRouter>
      </AppDataContext.Provider>,
    );
    getByText("화장품으로 관리하려면");
    fireEvent.click(getByRole("button", { name: "살리실산이 든 화장품 2개 보기" }));
    expect(getByTestId("where").textContent).toBe(`/ing/${encodeURIComponent("살리실릭애씨드")}`);
  });

  it("그 성분이 든 제품이 없거나, 화장품으로 잇지 않는 상태(빨갛게 올라옴·이미 짰음)에는 버튼이 없다", () => {
    const none = renderAt("/care/white", "/care/:state", <Care />, fakeData({ products: [{ ...TEST_PRODUCTS[0], inci: ["정제수"] }] }));
    expect(none.queryByText("화장품으로 관리하려면")).toBeNull();
    none.unmount();
    const withSal = fakeData({ products: [{ ...TEST_PRODUCTS[0], inci: ["살리실릭애씨드"] }] });
    for (const s of ["red", "popped", "deep"]) {
      const r = renderAt(`/care/${s}`, "/care/:state", <Care />, withSal);
      expect(r.queryByText("화장품으로 관리하려면")).toBeNull();
      r.unmount();
    }
  });

  it("모르는 상태는 안내 문장", () => {
    const { getByText } = renderAt("/care/zzz", "/care/:state", <Care />, fakeData());
    getByText(/아직 안내가 없어요/);
  });
});
