import { describe, expect, it, vi } from "vitest";
import { fireEvent, within } from "@testing-library/react";
import Shelf from "./Shelf";
import { fakeData, renderAt, TEST_PRODUCTS } from "./testkit";

const RET = "A000000149966"; // 레티놀 제품
const VC = "A000000235051"; // 비타민C 제품
const name = (id: string) => TEST_PRODUCTS.find((p) => p.id === id)!.displayName;

describe("내 화장대 /shelf", () => {
  it("화장대가 비면 빈 상태 안내를 보이고 오류가 없다", () => {
    const { getByText, getByRole, container } = renderAt("/shelf", "/shelf", <Shelf />, fakeData());
    getByText("내 루틴 점검하기");
    getByText(/고민과 피하고 싶은 것, 지금 쓰는 제품을 알려 주면/);
    // 고민 칩 8개
    const seg = getByRole("group", { name: "내 고민" });
    expect(within(seg).getAllByRole("button")).toHaveLength(8);
    // 피하고 싶은 것 4개
    const av = getByRole("group", { name: "피하고 싶은 것" });
    expect(within(av).getAllByRole("button")).toHaveLength(4);
    expect(container.querySelector(".rt")).toBeNull();
  });

  it("화장대를 못 읽으면 빈 상태 대신 못 읽었다고 알린다", () => {
    const { queryByText, getByText } = renderAt(
      "/shelf",
      "/shelf",
      <Shelf />,
      fakeData({ shelfError: "shelf_items 읽기 실패: down" }),
    );
    expect(queryByText("내 루틴 점검하기")).toBeNull();
    getByText(/화장대를 불러오지 못했어요/);
  });

  it("고른 고민에 되묻기 갈래가 나온다", () => {
    const setRef = vi.fn(async () => {});
    const { getByText, getByRole } = renderAt(
      "/shelf",
      "/shelf",
      <Shelf />,
      fakeData({ concerns: ["acne"], setRef }),
    );
    getByText("여드름·트러블 · 어떤 쪽에 가까워요?");
    fireEvent.click(getByRole("button", { name: "고름이 잡힘" }));
    expect(setRef).toHaveBeenCalledWith("acne", "고름이 잡힘");
  });

  it("피하고 싶은 것을 누르면 그 규칙을 켠다", () => {
    const setRule = vi.fn(async () => {});
    const { getByRole } = renderAt("/shelf", "/shelf", <Shelf />, fakeData({ setRule }));
    fireEvent.click(getByRole("button", { name: "향이 들어간 건 피하고 싶어요" }));
    expect(setRule).toHaveBeenCalledWith("frag", true);
  });

  it("레티놀 + 비타민C: 저녁 칸에 레티놀, 아침 칸에 비타민C, 조합 ret-vc", () => {
    const { container, getByRole } = renderAt("/shelf", "/shelf", <Shelf />, fakeData({ shelf: [RET, VC] }));
    const steps = () => [...container.querySelectorAll(".rt li b")].map((b) => b.textContent);
    expect(getByRole("button", { name: "아침" })).toHaveAttribute("aria-pressed", "true");
    expect(steps()).toContain(name(VC));
    expect(steps()).not.toContain(name(RET));

    fireEvent.click(getByRole("button", { name: "저녁" }));
    expect(steps()).toContain(name(RET));
    expect(steps()).not.toContain(name(VC));
    // 레티놀 요일표
    const wk = container.querySelector('[aria-label="이번 주 저녁"]')!;
    expect(wk).not.toBeNull();
    expect([...wk.querySelectorAll("b")].map((b) => b.textContent)).toEqual(
      ["레티놀", "쉼", "레티놀", "쉼", "레티놀", "쉼", "쉼"],
    );
    expect(container.querySelector('[data-combo="ret-vc"]')).not.toBeNull();
    expect(container.querySelector('[data-combo="ret-vc"] .evi')!.textContent).toBe("근거 없음");
  });

  it("빼기 편집에서 제품을 빼면 removeFromShelf 를 부른다", () => {
    const removeFromShelf = vi.fn(async () => {});
    const { getByRole } = renderAt(
      "/shelf",
      "/shelf",
      <Shelf />,
      fakeData({ shelf: [RET, VC], removeFromShelf }),
    );
    fireEvent.click(getByRole("button", { name: "빼기" }));
    fireEvent.click(getByRole("button", { name: `화장대에서 빼기: ${name(VC)}` }));
    expect(removeFromShelf).toHaveBeenCalledWith(VC);
  });

  it("내 기준이 바뀌면 담은 제품의 판정 칩이 그 자리에서 다시 계산된다", () => {
    // 착향제가 든 제품을 하나 고른다
    const frag = TEST_PRODUCTS.find((p) => p.inci.includes("리모넨"))!;
    const { container, rerenderWith } = renderAt("/shelf", "/shelf", <Shelf />, fakeData({ shelf: [frag.id] }));
    const stamp = () => container.querySelector('[aria-label="담아 둔 제품"] .stamp')!.textContent;
    expect(stamp()).not.toBe("제외");
    rerenderWith(fakeData({ shelf: [frag.id], rules: new Set(["frag"]) }));
    expect(stamp()).toBe("제외");
  });

  it("예시 표시 「(예시 기준)」「(예시 문구)」가 없다", () => {
    const nia = TEST_PRODUCTS.filter((p) => p.inci.includes("나이아신아마이드")).slice(0, 2).map((p) => p.id);
    const { container, getByRole } = renderAt("/shelf", "/shelf", <Shelf />, fakeData({ shelf: [RET, VC, ...nia] }));
    fireEvent.click(getByRole("button", { name: "저녁", exact: true } as never));
    expect(container.textContent).not.toMatch(/\(예시 (기준|문구)\)/);
  });
});
