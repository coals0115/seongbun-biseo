import { describe, expect, it } from "vitest";
import { fireEvent, within } from "@testing-library/react";
import { Route, Routes, useLocation } from "react-router-dom";
import { SearchSuggest } from "./SearchSuggest";
import { fakeData, renderAt, TEST_PRODUCTS } from "../screens/testkit";

function Where() {
  const l = useLocation();
  return <p data-testid="where">{decodeURIComponent(l.pathname) + decodeURIComponent(l.search)}</p>;
}
const suggest = (text: string, onPick?: () => void) =>
  renderAt(
    "/",
    "*",
    <Routes>
      <Route path="/" element={<SearchSuggest text={text} onPick={onPick} />} />
      <Route path="*" element={<Where />} />
    </Routes>,
    fakeData(),
  );

describe("검색 칸 바로 가기", () => {
  it("빈 글과 링크에는 아무것도 띄우지 않는다", () => {
    expect(suggest("  ").queryByRole("listbox")).toBeNull();
    expect(suggest("https://www.oliveyoung.co.kr/store/goods/getGoodsDetail.do?goodsNo=A000000225217").queryByRole("listbox")).toBeNull();
  });

  it("성분 근거 줄은 성분 화면으로 간다(옛 근거 화면 주소를 거치지 않는다)", () => {
    const r = suggest("BHA");
    const row = within(r.getByRole("listbox", { name: "바로 가기" })).getByRole("option", { name: /성분 근거/ });
    fireEvent.click(row);
    expect(r.getByTestId("where").textContent).toBe("/ing/살리실릭애씨드");
  });

  it("근거 줄과 같은 성분 화면으로 가는 성분 줄은 되풀이하지 않는다", () => {
    const r = suggest("나이아신아마이드");
    const rows = within(r.getByRole("listbox")).getAllByRole("option");
    const kind = (b: HTMLElement) => b.querySelector("small")?.textContent;
    const name = (b: HTMLElement) => b.querySelector("span")?.textContent;
    expect(rows.filter((b) => kind(b) === "성분 근거")).toHaveLength(1);
    expect(rows.filter((b) => kind(b) === "성분" && name(b) === "나이아신아마이드")).toHaveLength(0);
  });

  it("제품 줄을 누르면 제품으로 가고 고른 것을 알린다", () => {
    const p = TEST_PRODUCTS[0];
    let picked = 0;
    const r = suggest(p.displayName, () => picked++);
    fireEvent.click(within(r.getByRole("listbox")).getByRole("option", { name: new RegExp(`^제품`) }));
    expect(picked).toBe(1);
    expect(r.getByTestId("where").textContent).toMatch(/^\/product\//);
  });

  it("브랜드 줄은 그 브랜드 검색으로 간다", () => {
    const brand = TEST_PRODUCTS.find((p) => p.brand)!.brand;
    const r = suggest(brand);
    fireEvent.click(within(r.getByRole("listbox")).getByRole("option", { name: /^브랜드/ }));
    expect(r.getByTestId("where").textContent).toBe(`/search?q=${brand}`);
  });
});
