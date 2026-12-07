import { describe, expect, it, vi } from "vitest";
import { fireEvent, waitFor, within } from "@testing-library/react";
import Shelf from "./Shelf";
import { fakeData, renderAt, TEST_PRODUCTS } from "./testkit";

const RET = "A000000149966"; // 레티놀 제품
const VC = "A000000235051"; // 비타민C 제품
const name = (id: string) => TEST_PRODUCTS.find((p) => p.id === id)!.displayName;

describe("내 화장대 /shelf", () => {
  it("화장대가 비면 빈 상태 안내를 보이고 오류가 없다", () => {
    const { getByText, getByRole, container } = renderAt("/shelf", "/shelf", <Shelf />, fakeData());
    getByText("내 루틴 점검하기");
    getByText(/고민과 지금 쓰는 제품을 알려 주면/);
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
    getByText(/같은 날 겹쳐 바르지 말고 하나만 쓰세요/);
  });

  it("바디·메이크업 제품은 루틴에 넣지 않고 몇 개인지 한 줄로 알린다", () => {
    const body = TEST_PRODUCTS.find((p) => p.cat === "바디·미스트")!;
    const { container, getByText, getByRole } = renderAt("/shelf", "/shelf", <Shelf />, fakeData({ shelf: [RET, body.id] }));
    getByText("루틴에 넣지 않은 제품 1개(바디·헤어·메이크업)");
    const steps = () => [...container.querySelectorAll(".rt li b")].map((b) => b.textContent);
    expect(steps()).not.toContain(body.displayName);
    fireEvent.click(getByRole("button", { name: "저녁" }));
    expect(steps()).not.toContain(body.displayName);
  });

  it("여드름 고민을 끌 때는 「모공 막는 성분 감점」을 건드리지 않는다", () => {
    const setRule = vi.fn(async () => {});
    const setConcerns = vi.fn(async () => {});
    const { getByRole } = renderAt(
      "/shelf",
      "/shelf",
      <Shelf />,
      fakeData({ concerns: ["acne"], rules: new Set(["come"]), setRule, setConcerns }),
    );
    fireEvent.click(within(getByRole("group", { name: "내 고민" })).getByRole("button", { name: "여드름·트러블" }));
    expect(setConcerns).toHaveBeenCalledWith([]);
    expect(setRule).not.toHaveBeenCalled();
  });

  it("여드름 고민을 켤 때 감점 규칙이 이미 켜져 있으면 다시 켜지 않고, 꺼져 있으면 켠다", () => {
    const setRule = vi.fn(async () => {});
    const a = renderAt("/shelf", "/shelf", <Shelf />, fakeData({ rules: new Set(["come"]), setRule }));
    fireEvent.click(within(a.getByRole("group", { name: "내 고민" })).getByRole("button", { name: "여드름·트러블" }));
    expect(setRule).not.toHaveBeenCalled();
    a.unmount();
    const b = renderAt("/shelf", "/shelf", <Shelf />, fakeData({ setRule }));
    fireEvent.click(within(b.getByRole("group", { name: "내 고민" })).getByRole("button", { name: "여드름·트러블" }));
    expect(setRule).toHaveBeenCalledWith("come", true);
  });

  it("고민 칩이 판정 기준을 같이 켜면 그 순간 한 줄로 알린다(이미 켜져 있으면 알리지 않는다)", async () => {
    const b = renderAt("/shelf", "/shelf", <Shelf />, fakeData());
    fireEvent.click(within(b.getByRole("group", { name: "내 고민" })).getByRole("button", { name: "여드름·트러블" }));
    await waitFor(() =>
      expect(b.container.querySelector(".live")?.textContent).toBe("판정 기준에도 반영했어요(모공 막는 성분 감점). 내 기준 탭에서 끌 수 있어요.")
    );
    b.unmount();
    const a = renderAt("/shelf", "/shelf", <Shelf />, fakeData({ rules: new Set(["come"]) }));
    fireEvent.click(within(a.getByRole("group", { name: "내 고민" })).getByRole("button", { name: "여드름·트러블" }));
    await Promise.resolve();
    expect(a.container.querySelector(".live")).toBeNull();
    a.unmount();
    // 판정 기준을 건드리지 않는 고민은 알리지 않는다
    const c = renderAt("/shelf", "/shelf", <Shelf />, fakeData());
    fireEvent.click(within(c.getByRole("group", { name: "내 고민" })).getByRole("button", { name: "건조" }));
    await Promise.resolve();
    expect(c.container.querySelector(".live")).toBeNull();
  });

  it("담은 제품이 없어도 무엇을 하는 곳인지 먼저 말하고, 고른 고민의 채울 수 있는 성분을 보여 준다", () => {
    const { getByText, getByRole, container } = renderAt("/shelf", "/shelf", <Shelf />, fakeData({ concerns: ["dry"] }));
    getByText(/담아 둔 제품을 모아 보고 아침·저녁 루틴을 짜는 곳이에요. 아직 담은 제품이 없어서/);
    expect(container.querySelector(".cov")!.textContent).toContain("채울 수 있는 성분");
    getByRole("button", { name: "판테놀 든 제품 찾기" });
  });

  it("「같이 쓸 때」 카드의 배지는 무엇이 틀렸다는 것인지 밝힌다(「반증됨」이라고만 쓰지 않는다)", () => {
    const { container } = renderAt("/shelf", "/shelf", <Shelf />, fakeData({ shelf: [RET] }));
    const evi = container.querySelector('[data-combo="ret-sun"] .evi')!.textContent;
    expect(evi).toBe("흔한 말은 틀림");
    expect(container.textContent).not.toContain("반증됨");
  });

  it("못 알아들은 고민은 앞 20자만 되읽고, 물어보기로 그대로 넘기는 버튼을 붙인다", () => {
    const asked: unknown[] = [];
    const on = (e: Event) => asked.push((e as CustomEvent).detail?.text);
    window.addEventListener("seongbun:ask", on);
    const long = "다크서클이 너무 심해서 컨실러로도 안 가려져요 어떡하죠";
    const { getByLabelText, getByRole, container } = renderAt("/shelf", "/shelf", <Shelf />, fakeData());
    fireEvent.change(getByLabelText("다른 고민 적기"), { target: { value: long } });
    fireEvent.click(getByRole("button", { name: "추가" }));
    const live = container.querySelector(".live")!.textContent!;
    expect(live).toContain("아직 이해하지 못했어요");
    expect(live).toContain(long.slice(0, 20) + "…");
    expect(live).not.toContain(long);
    fireEvent.click(getByRole("button", { name: "물어보기에 그대로 적어 보세요" }));
    window.removeEventListener("seongbun:ask", on);
    expect(asked).toEqual([long]);
  });

  it("알아들은 고민은 이번 문장에서 읽은 갈래만 말한다(저장돼 있던 갈래를 붙이지 않는다)", () => {
    const { getByLabelText, getByRole, container } = renderAt(
      "/shelf",
      "/shelf",
      <Shelf />,
      fakeData({ concerns: ["dry"], refs: { dry: "겉은 번들, 속은 당김" } }),
    );
    fireEvent.change(getByLabelText("다른 고민 적기"), { target: { value: "각질이 일어나요" } });
    fireEvent.click(getByRole("button", { name: "추가" }));
    expect(container.querySelector(".live")!.textContent).toBe("건조로 이해했어요. 다른 고민이 더 있으면 따로 적어 주세요.");
  });
});
