import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent } from "@testing-library/react";
import type { RuleId } from "@core/mod.ts";

// 성분 사전은 네트워크를 쓰므로 없는 것으로 둔다
vi.mock("../data/ingInfo", () => ({
  useIngInfo: () => ({ info: null, loading: false }),
  usePurposes: () => ({ purposes: [], known: 0, loading: false }),
}));

import Check from "./Check";
import Ingredient from "./Ingredient";
import { fakeData, renderAt, TEST_PRODUCTS } from "./testkit";

beforeEach(() => sessionStorage.clear());

describe("전성분 붙여 넣어 확인하기 /check", () => {
  it("향료가 든 전성분은 향료 기준을 켠 사람에게 제외로 나온다", () => {
    const { getByLabelText, getByRole, getByText, getAllByText } = renderAt(
      "/check",
      "/check",
      <Check />,
      fakeData({ rules: new Set<RuleId>(["frag"]) }),
    );
    fireEvent.change(getByLabelText("전성분"), { target: { value: "전성분: 정제수, 글리세린, 향료, 리모넨" } });
    fireEvent.click(getByRole("button", { name: "판정하기" }));
    getByText("내 기준에서 제외돼요");
    getByText("전성분 4개");
    expect(getAllByText("향료").length).toBeGreaterThan(0);
  });

  it("기준이 없으면 통과이고, 내 기준을 정하라고 안내한다", () => {
    const { getByRole, getByText } = renderAt("/check", "/check", <Check />, fakeData());
    fireEvent.click(getByRole("button", { name: "예시로 해 보기" }));
    getByText("내 기준을 통과했어요");
    getByRole("button", { name: "내 기준 정하기" });
  });

  it("성분으로 읽을 수 없는 글은 안내를 보여 준다", () => {
    const { getByLabelText, getByRole, getByText } = renderAt("/check", "/check", <Check />, fakeData());
    fireEvent.change(getByLabelText("전성분"), { target: { value: "이거 좋아요?" } });
    fireEvent.click(getByRole("button", { name: "판정하기" }));
    getByText(/성분을 나누지 못했어요/);
  });
});

describe("성분 화면 /ing/:name", () => {
  it("그 성분이 든 제품을 보여 주고, 피할 성분에 넣으면 setRule 을 부른다", () => {
    const calls: [string, boolean][] = [];
    const n = TEST_PRODUCTS.filter((p) => p.inci.includes("나이아신아마이드")).length;
    const { getByRole, getByText } = renderAt(
      `/ing/${encodeURIComponent("나이아신아마이드")}`,
      "/ing/:name",
      <Ingredient />,
      fakeData({
        setRule: async (id, on) => {
          calls.push([id, on]);
        },
      }),
    );
    getByRole("heading", { name: "나이아신아마이드" });
    getByText(String(n));
    fireEvent.click(getByRole("button", { name: "피할 성분에 넣기" }));
    expect(calls).toEqual([["x:out:나이아신아마이드", true]]);
  });

  it("내가 고른 성분이면 빼기 버튼이 나온다", () => {
    const { getByRole } = renderAt(
      `/ing/${encodeURIComponent("판테놀")}`,
      "/ing/:name",
      <Ingredient />,
      fakeData({ rules: new Set<RuleId>(["x:cut:판테놀"]) }),
    );
    getByRole("button", { name: "피할 성분에서 빼기" });
  });
});
