import { describe, expect, it } from "vitest";
import Care from "./Care";
import { fakeData, renderAt } from "./testkit";

describe("처치 /care/:state", () => {
  it("빨갛게 올라옴: 지금 할 일·하지 마세요·물어볼 것, 피부과 안내 없음", () => {
    const { getByText, container } = renderAt("/care/red", "/care/:state", <Care />, fakeData());
    getByText("빨갛게 올라옴 (고름 없음)", { selector: "h2" });
    getByText("BPO 2.5% 스팟으로 바르기");
    getByText("짜기, 스크럽");
    getByText("벤조일퍼옥사이드(BPO) 2.5%");
    expect(container.querySelector(".doctor")).toBeNull();
  });

  it("깊고 단단하고 아픔: 피부과 안내가 먼저 나온다", () => {
    const { getByText } = renderAt("/care/deep", "/care/:state", <Care />, fakeData());
    getByText("피부과로 가세요");
    getByText(/병변 내 주사/);
  });

  it("모르는 상태는 안내 문장", () => {
    const { getByText } = renderAt("/care/zzz", "/care/:state", <Care />, fakeData());
    getByText(/모르는 상태예요/);
  });
});
