import { describe, expect, it, vi } from "vitest";
import { fireEvent } from "@testing-library/react";
import type { RuleId } from "@core/mod.ts";
import Criteria from "./Criteria";
import { fakeData, renderAt, TEST_PRODUCTS } from "./testkit";

describe("내 기준 /criteria", () => {
  it("「향이 들어간 건 피하고 싶어요」를 켜면 setRule(frag, true)", () => {
    const setRule = vi.fn(async () => {});
    const { getByRole } = renderAt("/criteria", "/criteria", <Criteria />, fakeData({ setRule }));
    const sw = getByRole("switch", { name: /향이 들어간 건 피하고 싶어요/ });
    expect(sw).toHaveAttribute("aria-checked", "false");
    fireEvent.click(sw);
    expect(setRule).toHaveBeenCalledWith("frag", true);
  });

  it("피부 타입을 누르면 setSkin 으로 저장하고, 고른 타입을 다시 누르면 지운다", () => {
    const setSkin = vi.fn(async () => {});
    const a = renderAt("/criteria", "/criteria", <Criteria />, fakeData({ setSkin }));
    fireEvent.click(a.getByRole("button", { name: "건성" }));
    expect(setSkin).toHaveBeenLastCalledWith("건성");
    a.rerenderWith(fakeData({ setSkin, skin: "건성" }));
    expect(a.getByRole("button", { name: "건성" })).toHaveAttribute("aria-pressed", "true");
    fireEvent.click(a.getByRole("button", { name: "건성" }));
    expect(setSkin).toHaveBeenLastCalledWith(null);
  });

  it("선택지는 처음 기준 4개 + 골라 켜는 기준 8개, 안전 규칙 칸은 스위치가 없고 잠금 표시", () => {
    const { getAllByRole, getByText } = renderAt("/criteria", "/criteria", <Criteria />, fakeData());
    expect(getAllByRole("switch")).toHaveLength(12);
    const lock = getByText("여드름에 스테로이드 금지").closest(".sw")!;
    expect(lock).toHaveClass("locked");
    expect(lock.getAttribute("role")).toBeNull();
    expect(lock.textContent).toContain("항상 적용");
  });

  it("켠 규칙은 aria-checked 로 보이고, 끄면 setRule(id, false)", () => {
    const setRule = vi.fn(async () => {});
    const { getByRole } = renderAt(
      "/criteria",
      "/criteria",
      <Criteria />,
      fakeData({ rules: new Set<RuleId>(["alc"]), setRule }),
    );
    const sw = getByRole("switch", { name: /바르면 건조해지는 알코올은 싫어요/ });
    expect(sw).toHaveAttribute("aria-checked", "true");
    fireEvent.click(sw);
    expect(setRule).toHaveBeenCalledWith("alc", false);
  });

  it("스위치를 끈 직후 최근 제품 판정 칩이 다시 계산된다", () => {
    const frag = TEST_PRODUCTS.find((p) => p.inci.includes("리모넨"))!;
    const on = fakeData({ recent: [frag.id], rules: new Set<RuleId>(["frag"]) });
    const { container, rerenderWith } = renderAt("/criteria", "/criteria", <Criteria />, on);
    const stamp = () => container.querySelector('[aria-label="최근 제품"] .stamp')!.textContent;
    expect(stamp()).toBe("제외");
    rerenderWith({ ...on, rules: new Set<RuleId>() });
    expect(stamp()).not.toBe("제외");
  });

  it("여드름 고민을 켜면 면포 유발 감점도 같이 켠다", () => {
    const setRule = vi.fn(async () => {});
    const setConcerns = vi.fn(async () => {});
    const { getByRole } = renderAt("/criteria", "/criteria", <Criteria />, fakeData({ setRule, setConcerns }));
    fireEvent.click(getByRole("button", { name: "여드름" }));
    expect(setConcerns).toHaveBeenCalledWith(["acne"]);
    expect(setRule).toHaveBeenCalledWith("come", true);
  });

  it("「추가」는 첫 추천이 아니라 입력한 글 그대로 넣는다", () => {
    const setRule = vi.fn(async () => {});
    const { getByLabelText, getByRole } = renderAt("/criteria", "/criteria", <Criteria />, fakeData({ setRule }));
    // 「글라이콜」이 든 성분은 많지만(부틸렌글라이콜 등) 그 가운데 하나를 대신 넣지 않는다
    fireEvent.change(getByLabelText("피할 성분 이름"), { target: { value: "글라이콜" } });
    fireEvent.click(getByRole("button", { name: "추가" }));
    expect(setRule).toHaveBeenCalledTimes(1);
    expect(setRule).toHaveBeenCalledWith("x:out:글라이콜", true);
  });

  it("「추가」: 띄어쓰기만 다른 같은 이름이 제품 전성분에 있으면 그 이름으로 넣고, 추천을 누르면 그 추천을 넣는다", () => {
    const setRule = vi.fn(async () => {});
    const name = TEST_PRODUCTS.flatMap((p) => p.inci).find((i) => i === "부틸렌글라이콜")!;
    const { getByLabelText, getByRole, getAllByRole } = renderAt("/criteria", "/criteria", <Criteria />, fakeData({ setRule }));
    fireEvent.change(getByLabelText("피할 성분 이름"), { target: { value: "부틸렌 글라이콜" } });
    fireEvent.click(getByRole("button", { name: "추가" }));
    expect(setRule).toHaveBeenLastCalledWith(`x:out:${name}`, true);

    fireEvent.change(getByLabelText("피할 성분 이름"), { target: { value: "나이아신" } });
    fireEvent.click(getAllByRole("button", { name: /^나이아신아마이드 · 제품/ })[0]);
    expect(setRule).toHaveBeenLastCalledWith("x:out:나이아신아마이드", true);
  });

  it("이미 넣어 둔 성분은 다시 넣지 않는다(표기만 다른 것도)", async () => {
    const setRule = vi.fn(async () => {});
    const { getByLabelText, getByRole, findByText } = renderAt(
      "/criteria",
      "/criteria",
      <Criteria />,
      fakeData({ setRule, rules: new Set<RuleId>(["x:out:다이메티콘"]) }),
    );
    fireEvent.change(getByLabelText("피할 성분 이름"), { target: { value: "디메치콘" } });
    fireEvent.click(getByRole("button", { name: "추가" }));
    await findByText("이미 넣어 둔 성분이에요");
    expect(setRule).not.toHaveBeenCalled();
  });

  it("스위치를 누르면 저장을 먼저 부르고, 판정이 바뀐 제품 수는 그 뒤에 세어 알린다", async () => {
    const order: string[] = [];
    const setRule = vi.fn(async () => {
      order.push("setRule");
    });
    const n = TEST_PRODUCTS.filter((p) => p.inci.some((i) => i === "향료" || i === "리모넨")).length;
    expect(n).toBeGreaterThan(0);
    const { getByRole, findByText, queryByText } = renderAt("/criteria", "/criteria", <Criteria />, fakeData({ setRule }));
    fireEvent.click(getByRole("switch", { name: /향이 들어간 건 피하고 싶어요/ }));
    // 누른 그 자리에서는 저장만 불렀고, 아직 세지 않았다
    expect(order).toEqual(["setRule"]);
    expect(queryByText(/판정이 바뀐 제품/)).toBeNull();
    await findByText(/판정이 바뀐 제품이 \d+개 있어요/);
  });
});
