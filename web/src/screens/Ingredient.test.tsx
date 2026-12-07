import { describe, expect, it, vi } from "vitest";
import Ingredient from "./Ingredient";
import { fakeData, renderAt, TEST_PRODUCTS } from "./testkit";

vi.mock("../data/ingInfo", () => ({
  useIngInfo: (name: string) => ({
    info: { name, en: "Salicylic Acid", purpose: "각질제거제", definition: "이 원료는 방향족 산이다.", cas: null, source: "식약처" },
    loading: false,
    failed: false,
  }),
}));

const base = TEST_PRODUCTS[0];
const products = [
  { ...base, id: "S1", displayName: "살리실산 2% 토너", pa: null, pct: null, fn: null, inci: ["정제수", "살리실릭애씨드"] },
  { ...base, id: "S2", displayName: "바하 토너", pa: null, pct: null, fn: null, inci: ["정제수", "글리세린", "향료", "살리실릭애씨드"] },
];
const at = (name: string, over = {}) => renderAt(`/ing/${encodeURIComponent(name)}`, "/ing/:name", <Ingredient />, fakeData({ products, ...over }));

describe("성분 화면 /ing/:name", () => {
  it("근거 정리가 있는 성분: 제목에 흔한 이름을 같이 적고, 요약과 근거 보기가 사전 설명·피하기 버튼보다 위에 있다", () => {
    const { getByRole, container } = at("살리실릭애씨드");
    getByRole("heading", { name: "살리실산(살리실릭애씨드)" });
    const text = container.textContent!;
    const line = text.indexOf("여드름 병변(피부에 이상이 생긴 자리)을 줄이는 데 근거가 있지만");
    const go = text.indexOf("근거 자세히 보기");
    expect(line).toBeGreaterThan(-1);
    expect(go).toBeGreaterThan(line);
    expect(text.indexOf("이 원료는 방향족 산이다.")).toBeGreaterThan(go);
    // 피하기는 제품 목록 아래
    expect(text.indexOf("피할 성분에 넣기")).toBeGreaterThan(text.indexOf("이 성분이 든 제품"));
    // 근거 보기가 화면의 첫 버튼(뒤로 다음)
    const buttons = [...container.querySelectorAll("main button")].map((b) => b.textContent);
    expect(buttons[0]).toBe("근거 자세히 보기");
  });

  it("목록 줄마다 그 성분의 함량(알면 숫자, 모르면 함량 모름)과 전성분 자리를 적는다", () => {
    const { container } = at("살리실릭애씨드", { rules: new Set(["frag"]) });
    const lines = [...container.querySelectorAll(".row")].map((r) => [...r.querySelectorAll(".fact")].map((n) => n.textContent));
    // 함량 줄은 걸리는 점과 따로 적는다(걸린 줄에는 배지 + 성분, 그 아래 함량)
    expect(lines).toEqual([["2% · 전성분 2번째"], ["제외향료", "함량 모름 · 전성분 4번째"]]);
    expect(container.textContent).toContain("추천순은 걸리는 성분이 없는 것 → 올리브영 인기 순서예요. 함량 순서가 아니에요.");
  });

  it("근거 정리가 없는 성분은 전처럼 피하기가 목록 위에 있다", () => {
    const { container, getByRole } = at("글리세린");
    getByRole("heading", { name: "글리세린" });
    const text = container.textContent!;
    expect(text.indexOf("피할 성분에 넣기")).toBeLessThan(text.indexOf("이 성분이 든 제품"));
    expect(text).not.toContain("근거 자세히 보기");
  });
});
