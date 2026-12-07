import { describe, expect, it } from "vitest";
import { fireEvent } from "@testing-library/react";
import { Route, Routes, useLocation } from "react-router-dom";
import { CONCERN, type ConcernId, type RuleId } from "@core/mod.ts";
import Home from "./Home";
import { fakeData, renderAt } from "./testkit";

function Where() {
  const l = useLocation();
  return <p data-testid="where">{l.pathname + decodeURIComponent(l.search)}</p>;
}
/** 홈에서 다른 화면으로 넘어간 주소를 본다 */
const home = (data = fakeData()) =>
  renderAt(
    "/",
    "*",
    <Routes>
      <Route path="/" element={<Home />} />
      <Route path="*" element={<Where />} />
    </Routes>,
    data,
  );
const chipNames = (r: ReturnType<typeof home>) =>
  [...r.getByRole("group", { name: "고민으로 찾기" }).querySelectorAll("button")].map((b) => b.textContent);

describe("홈 /", () => {
  it("고민 칩은 고민 목록 전체다(건조·붉은기도 들어갈 곳이 있다)", () => {
    const r = home();
    expect(chipNames(r)).toEqual((Object.keys(CONCERN) as ConcernId[]).map((c) => CONCERN[c].t));
    expect(chipNames(r)).toEqual(expect.arrayContaining(["건조", "붉은기"]));
  });

  it("고민 칩을 누르면 그 고민 검색으로 간다", () => {
    const r = home();
    fireEvent.click(r.getByRole("button", { name: "건조 고민" }));
    expect(r.getByTestId("where").textContent).toBe("/search?q=건조");
  });

  it("붉은기·여드름 칩의 검색어는 검색이 그 고민으로 알아듣는 말이다", () => {
    const cases: [string, ConcernId, string][] = [["붉은기 고민", "red", "붉은기"], ["여드름·트러블 고민", "acne", "트러블"], ["유분·번들거림 고민", "oil", "유분"], ["민감·자극 고민", "sens", "민감"]];
    for (const [name, id, q] of cases) {
      const r = home();
      fireEvent.click(r.getByRole("button", { name }));
      expect(r.getByTestId("where").textContent).toBe(`/search?q=${q}`);
      expect(CONCERN[id].kw.test(q)).toBe(true);
      r.unmount();
    }
  });

  it("기준에서 고른 고민이 있으면 그 고민 칩이 먼저 나온다", () => {
    const r = home(fakeData({ concerns: ["red", "dry"] }));
    expect(chipNames(r).slice(0, 3)).toEqual(["건조", "붉은기", "여드름·트러블"]);
  });

  it("기준이 없는 사람에게는 「30초 만에 내 기준 정하기」가 검색 칸 바로 아래(고민 칩·제품 종류보다 위)에 한 번만 나온다", () => {
    const r = home();
    const btn = r.getByRole("button", { name: "30초 만에 내 기준 정하기" });
    const chips = r.getByRole("group", { name: "고민으로 찾기" });
    expect(btn.compareDocumentPosition(chips) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(r.getByLabelText("검색").compareDocumentPosition(btn) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(r.getAllByText("내 기준")).toHaveLength(1);
    fireEvent.click(btn);
    expect(r.getByTestId("where").textContent).toBe("/criteria");
  });

  it("기준이 있으면 정하기 버튼은 없고, 「내 기준」 카드에 피부 타입·고민·켠 기준을 보여 준다", () => {
    const r = home(fakeData({ skin: "건성", concerns: ["dry"], rules: new Set<RuleId>(["frag"]) }));
    expect(r.queryByRole("button", { name: "30초 만에 내 기준 정하기" })).toBeNull();
    r.getByText("건성 피부 · 건조");
    r.getByText("향료·착향제·에센셜오일 제외");
    r.getByRole("button", { name: "바꾸기" });
  });

  it("피부 타입만 골라도 기준이 있는 것으로 본다", () => {
    const r = home(fakeData({ skin: "지성" }));
    r.getByText("지성 피부");
    expect(r.queryByRole("button", { name: "30초 만에 내 기준 정하기" })).toBeNull();
  });
});
