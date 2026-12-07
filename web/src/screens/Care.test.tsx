import { describe, expect, it, vi } from "vitest";
import { fireEvent, render } from "@testing-library/react";
import { MemoryRouter, Route, Routes, useLocation } from "react-router-dom";
import type { RuleId } from "@core/mod.ts";
import { AppDataContext } from "../state";
import Care from "./Care";
import { fakeData, renderAt, TEST_PRODUCTS } from "./testkit";

function Where() {
  const loc = useLocation();
  return <output data-testid="where">{decodeURIComponent(loc.pathname + loc.search)}</output>;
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

  const base = TEST_PRODUCTS[0];
  /** 살리실릭애씨드가 든 제품 4개(인기 순서 S1 → S4, S3 은 향료가 들었다)와 안 든 제품 1개 */
  const SAL = [
    { ...base, id: "S1", displayName: "살리 하나", rank: 1, inci: ["정제수", "살리실릭애씨드"] },
    { ...base, id: "S2", displayName: "살리 둘", rank: 2, inci: ["정제수", "글리세린", "살리실릭애씨드"] },
    { ...base, id: "S3", displayName: "살리 셋", rank: 3, inci: ["정제수", "살리실릭애씨드", "향료"] },
    { ...base, id: "S4", displayName: "살리 넷", rank: 4, inci: ["정제수", "살리실릭애씨드"] },
    { ...base, id: "N1", displayName: "맹물", rank: 5, inci: ["정제수"] },
  ];
  const renderCare = (state: string, data = fakeData({ products: SAL })) =>
    render(
      <AppDataContext.Provider value={data}>
        <MemoryRouter initialEntries={[`/care/${state}`]}>
          <Routes>
            <Route path="/care/:state" element={<Care />} />
            <Route path="*" element={<Where />} />
          </Routes>
        </MemoryRouter>
      </AppDataContext.Provider>,
    );
  const rowNames = (c: HTMLElement) => [...c.querySelectorAll(".row .nm")].map((n) => n.textContent);

  it("좁쌀·블랙헤드: 살리실산이 전성분 앞에 든 제품부터 3개가 바로 보이고, 「N개 모두 보기」는 그 성분으로 좁힌 고민 화면으로 간다", () => {
    const { getByRole, getByText, getByTestId, container } = renderCare("white");
    getByText("화장품으로 관리하려면");
    // 살리 둘은 살리실릭애씨드가 3번째라 2번째에 든 제품들 뒤로 간다(자리가 같으면 추천순)
    expect(rowNames(container)).toEqual(["살리 하나", "살리 셋", "살리 넷"]);
    // 줄마다 묶은 성분을 이름으로 짚고, 그 성분의 함량을 아는지와 전성분 자리를 적는다
    expect(container.querySelector(".row")!.textContent).toContain("살리실산 · 함량 모름 · 전성분 2번째");
    expect(container.querySelector(".row .fact.good")!.textContent).toContain("살리실릭애씨드");
    fireEvent.click(getByRole("button", { name: "4개 모두 보기" }));
    expect(getByTestId("where").textContent).toBe("/concern/acne?ing=살리실릭애씨드");
  });

  it("좁쌀·블랙헤드: 내가 피하는 성분이 든 제품은 3개 안에서 뒤로 밀린다", () => {
    const { container } = renderCare("white", fakeData({ products: SAL, rules: new Set<RuleId>(["frag"]) }));
    expect(rowNames(container)).toEqual(["살리 하나", "살리 넷", "살리 둘"]);
  });

  it("좁쌀·블랙헤드: 제품이 3개 이하면 「모두 보기」를 두지 않고, 하나도 없으면 구역을 그리지 않는다", () => {
    const few = renderCare("white", fakeData({ products: SAL.slice(0, 2) }));
    expect(rowNames(few.container)).toHaveLength(2);
    expect(few.queryByRole("button", { name: /모두 보기/ })).toBeNull();
    few.unmount();
    const none = renderCare("white", fakeData({ products: [{ ...base, inci: ["정제수"] }] }));
    expect(none.queryByText("화장품으로 관리하려면")).toBeNull();
    expect(none.container.querySelector(".row")).toBeNull();
  });

  it("화장품으로 잇지 않는 상태(빨갛게 올라옴·고름·깊고 아픔·이미 짰음)는 제품을 권하지 않고 고민 화면으로 가는 한 줄만 둔다", () => {
    for (const s of ["red", "pus", "deep", "popped"]) {
      const r = renderCare(s);
      expect(r.queryByText("화장품으로 관리하려면")).toBeNull();
      expect(r.container.querySelector(".row")).toBeNull();
      fireEvent.click(r.getByRole("button", { name: "가라앉은 뒤의 관리는 여드름·트러블 고민에서 볼 수 있어요" }));
      expect(r.getByTestId("where").textContent).toBe("/concern/acne");
      r.unmount();
    }
  });

  it("모르는 상태는 안내 문장과, 상태를 다시 고르러 가는 버튼", () => {
    const { getByText, getByRole, getByTestId } = renderCare("zzz");
    getByText(/아직 안내가 없어요/);
    fireEvent.click(getByRole("button", { name: "상태 다시 고르기" }));
    expect(getByTestId("where").textContent).toBe("/concern/acne");
  });
});
