import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, waitFor } from "@testing-library/react";
import { MemoryRouter, Route, Routes, useLocation } from "react-router-dom";
import { actsOf } from "@core/mod.ts";
import { AppDataContext } from "../state";
import Shelf, { fillable, slotNow } from "./Shelf";
import { fakeData, renderAt, TEST_PRODUCTS } from "./testkit";

const RET = "A000000149966"; // 레티놀 제품
const VC = "A000000235051"; // 비타민C 제품
const name = (id: string) => TEST_PRODUCTS.find((p) => p.id === id)!.displayName;

describe("내 루틴 /shelf", () => {
  it("담은 제품이 없으면 설명 한 줄과 「쓰는 제품 담기」 버튼 하나만 보인다(3단계 입력·고민 칩이 없다)", () => {
    const { getByText, getByRole, queryByRole, container } = renderAt("/shelf", "/shelf", <Shelf />, fakeData());
    expect(getByRole("heading", { level: 1 }).textContent).toBe("내 루틴");
    getByText("쓰는 제품을 담으면 아침·저녁 순서와 같이 쓸 때 지킬 것을 알려 줘요");
    getByRole("button", { name: "쓰는 제품 담기" });
    expect(queryByRole("group", { name: "내 고민" })).toBeNull();
    expect(queryByRole("group", { name: "피하고 싶은 것" })).toBeNull();
    expect(container.querySelector(".rt")).toBeNull();
    expect(container.querySelector(".stepn")).toBeNull();
    // 최근 본 제품이 없으면 그 구역도 없다
    expect(container.textContent).not.toContain("최근 본 제품에서 담기");
  });

  it("「쓰는 제품 담기」를 누르면 담기 시트가 열린다", () => {
    const { getByRole } = renderAt("/shelf", "/shelf", <Shelf />, fakeData());
    fireEvent.click(getByRole("button", { name: "쓰는 제품 담기" }));
    getByRole("dialog", { name: "내 루틴에 담기" });
  });

  it("빈 화면: 최근 본 제품을 3개까지 보이고, 줄 끝 「담기」로 바로 담는다. 담은 뒤 되돌릴 수 있다", async () => {
    const addToShelf = vi.fn(async () => {});
    const removeFromShelf = vi.fn(async () => {});
    const recent = TEST_PRODUCTS.slice(0, 5).map((p) => p.id);
    const { getByRole, findByText, container } = renderAt(
      "/shelf",
      "/shelf",
      <Shelf />,
      fakeData({ recent, addToShelf, removeFromShelf }),
    );
    const list = container.querySelector('[aria-label="최근 본 제품"]')!;
    expect(list.querySelectorAll(".row")).toHaveLength(3);
    fireEvent.click(getByRole("button", { name: `담기: ${name(recent[0])}` }));
    expect(addToShelf).toHaveBeenCalledWith(recent[0]);
    await findByText(`내 루틴에 담았어요 · ${name(recent[0])}`);
    fireEvent.click(getByRole("button", { name: "되돌리기" }));
    expect(removeFromShelf).toHaveBeenCalledWith(recent[0]);
  });

  it("내 루틴을 못 읽으면 빈 화면 대신 못 읽었다고 알린다", () => {
    const { queryByRole, getByText } = renderAt(
      "/shelf",
      "/shelf",
      <Shelf />,
      fakeData({ shelfError: "shelf_items 읽기 실패: down" }),
    );
    expect(queryByRole("button", { name: "쓰는 제품 담기" })).toBeNull();
    getByText("내 루틴을 불러오지 못했어요. 위의 다시 시도를 눌러 주세요.");
  });

  it("읽는 중에는 읽는 중이라고 알린다", () => {
    const { getByText } = renderAt("/shelf", "/shelf", <Shelf />, fakeData({ shelfReady: false }));
    getByText("내 루틴을 불러오는 중이에요.");
  });

  it("처음 열 때의 시간대는 기기 시각으로 고른다: 04-15시는 아침, 그 밖은 저녁", () => {
    const at = (h: number) => slotNow(new Date(2026, 11, 7, h, 0));
    expect([4, 9, 14].map(at)).toEqual(["am", "am", "am"]);
    expect([15, 21, 0, 3].map(at)).toEqual(["pm", "pm", "pm", "pm"]);
  });

  it("구역 순서: 오늘 루틴 → 지킬 것 → 걱정 안 해도 되는 것 → 겹치는 성분 → 더 채울 수 있는 성분 → 담은 제품", () => {
    const nia = TEST_PRODUCTS.filter((p) => actsOf(p).includes("nia")).slice(0, 2).map((p) => p.id);
    expect(nia).toHaveLength(2);
    const { container } = renderAt("/shelf", "/shelf", <Shelf />, fakeData({ shelf: [RET, VC, ...nia], concerns: ["dry"] }));
    const order = [...container.querySelectorAll("main [data-sec]")].map((e) => e.getAttribute("data-sec"));
    expect(order).toEqual(["routine", "need", "ok", "overlap", "fill", "items"]);
    const titles = [...container.querySelectorAll("main .eyebrow > span")].map((e) => e.textContent!.replace(/ \d+$/, ""));
    expect(titles).toEqual(["오늘 루틴", "같이 쓸 때 지킬 것", "걱정 안 해도 되는 것", "겹치는 성분", "내 고민에 더 채울 수 있는 성분", "담은 제품"]);
    // 이 화면에서는 고민을 고르지 않는다
    expect(container.querySelector('[aria-label="내 고민"]')).toBeNull();
  });

  it("더 채울 수 있는 성분을 누르면 그 고민 화면이 그 성분으로 좁혀져 열린다(선크림은 검색으로)", () => {
    const seen: string[] = [];
    const Where = () => {
      const l = useLocation();
      seen.push(l.pathname + l.search);
      return null;
    };
    const ui = (
      <AppDataContext.Provider value={fakeData({ shelf: [RET], concerns: ["dry", "tone"] })}>
        <MemoryRouter initialEntries={["/shelf"]}>
          <Routes>
            <Route path="/shelf" element={<Shelf />} />
            <Route path="*" element={<Where />} />
          </Routes>
        </MemoryRouter>
      </AppDataContext.Provider>
    );
    const a = render(ui);
    fireEvent.click(a.getByRole("button", { name: "판테놀 든 제품 보기" }));
    expect(seen.at(-1)).toBe(`/concern/dry?ing=${encodeURIComponent("판테놀")}`);
    a.unmount();
    const b = render(ui);
    // 자국·톤은 선크림이 먼저인 고민이고, 담은 제품에 선크림이 없다
    b.getByText("선크림이 없어요. 이 고민은 선크림이 먼저예요.");
    fireEvent.click(b.getByRole("button", { name: "선크림 찾기" }));
    expect(seen.at(-1)).toBe(`/search?q=${encodeURIComponent("선크림")}`);
  });

  it("채울 성분으로 그 고민에 근거가 없는 성분은 권하지 않는다(여드름에 「+ 레티놀」 없음), 근거 있는 성분은 권한다", () => {
    expect(fillable("acne", "레티놀")).toBe(false);
    expect(fillable("acne", "살리실릭애씨드")).toBe(true);
    expect(fillable("dry", "판테놀")).toBe(true);
    const { queryByRole } = renderAt("/shelf", "/shelf", <Shelf />, fakeData({ shelf: [VC], concerns: ["acne"] }));
    expect(queryByRole("button", { name: "레티놀 든 제품 보기" })).toBeNull();
  });

  it("고민을 안 골랐으면 구역 대신 한 줄과 「고민 고르기」(내 피부로)", () => {
    const { getByText, getByRole, container } = renderAt("/shelf", "/shelf", <Shelf />, fakeData({ shelf: [RET] }));
    getByText(/고민을 고르면 빠진 성분을 알려 줘요/);
    getByRole("button", { name: "고민 고르기" });
    expect(container.querySelector(".cov")).toBeNull();
  });

  it("레티놀 + 비타민C: 저녁 칸에 레티놀, 아침 칸에 비타민C, 조합 ret-vc", () => {
    const { container, getByRole } = renderAt("/shelf", "/shelf", <Shelf />, fakeData({ shelf: [RET, VC] }));
    const steps = () => [...container.querySelectorAll(".rt li b")].map((b) => b.textContent);
    fireEvent.click(getByRole("button", { name: "아침" }));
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

  it("빼기 → 알림 → 되돌리기. 뺀 뒤 초점은 남은 줄의 빼기 버튼으로 옮긴다", async () => {
    const removeFromShelf = vi.fn(async () => {});
    const addToShelf = vi.fn(async () => {});
    const { getByRole, findByText, rerenderWith } = renderAt(
      "/shelf",
      "/shelf",
      <Shelf />,
      fakeData({ shelf: [RET, VC], removeFromShelf, addToShelf }),
    );
    fireEvent.click(getByRole("button", { name: "빼기" }));
    fireEvent.click(getByRole("button", { name: `내 루틴에서 빼기: ${name(VC)}` }));
    expect(removeFromShelf).toHaveBeenCalledWith(VC);
    rerenderWith(fakeData({ shelf: [RET], removeFromShelf, addToShelf }));
    await findByText(`내 루틴에서 뺐어요 · ${name(VC)}`);
    await waitFor(() => expect(document.activeElement).toBe(getByRole("button", { name: `내 루틴에서 빼기: ${name(RET)}` })));
    fireEvent.click(getByRole("button", { name: "되돌리기" }));
    expect(addToShelf).toHaveBeenCalledWith(VC);
  });

  it("내 기준이 바뀌면 담은 제품의 판정 칩이 그 자리에서 다시 계산된다", () => {
    // 착향제가 든 제품을 하나 고른다
    const frag = TEST_PRODUCTS.find((p) => p.inci.includes("리모넨"))!;
    const { container, rerenderWith } = renderAt("/shelf", "/shelf", <Shelf />, fakeData({ shelf: [frag.id] }));
    const stamp = () => container.querySelector('[aria-label="담은 제품"] .stamp')?.textContent;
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
  it("저녁 요일표 아래 글은 담긴 것에 맞춘다: 레티놀만 있으면 「레티놀은 이틀에 한 번」", () => {
    const { container, getByRole } = renderAt("/shelf", "/shelf", <Shelf />, fakeData({ shelf: [RET, VC] }));
    fireEvent.click(getByRole("button", { name: "저녁" }));
    expect(container.textContent).toContain("레티놀은 이틀에 한 번으로 시작해요");
    expect(container.textContent).not.toContain("레티놀과 AHA는 다른 날");
  });

  it("레티놀 제품이 2개면 하나만 쓰라고 알린다", () => {
    const { getByText } = renderAt("/shelf", "/shelf", <Shelf />, fakeData({ shelf: [RET, "A000000149970"] }));
    getByText("레티놀 제품이 2개예요.");
    getByText(/같은 날에는 하나만 쓰세요/);
  });

  it("바디·메이크업 제품은 루틴에 넣지 않고 몇 개인지 한 줄로 알린다", () => {
    const body = TEST_PRODUCTS.find((p) => p.cat === "바디·미스트")!;
    const { container, getByText, getByRole } = renderAt("/shelf", "/shelf", <Shelf />, fakeData({ shelf: [RET, body.id] }));
    getByText("루틴에 넣지 않은 제품 1개(바디·헤어·메이크업)");
    fireEvent.click(getByRole("button", { name: "아침" }));
    const steps = () => [...container.querySelectorAll(".rt li b")].map((b) => b.textContent);
    expect(steps()).not.toContain(body.displayName);
    fireEvent.click(getByRole("button", { name: "저녁" }));
    expect(steps()).not.toContain(body.displayName);
  });

  it("「같이 쓸 때」 카드의 배지는 무엇이 틀렸다는 것인지 밝힌다(「반증됨」이라고만 쓰지 않는다)", () => {
    const { container } = renderAt("/shelf", "/shelf", <Shelf />, fakeData({ shelf: [RET] }));
    const evi = container.querySelector('[data-combo="ret-sun"] .evi')!.textContent;
    expect(evi).toBe("흔한 말은 틀림");
    expect(container.textContent).not.toContain("반증됨");
  });

});
