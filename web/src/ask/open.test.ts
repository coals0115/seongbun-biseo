import { describe, expect, it } from "vitest";
import { ASK_EVENT, openAsk, takePendingAsk } from "./open";

describe("openAsk", () => {
  it("받는 쪽이 아직 없을 때 연 질문은 남겨 두었다가 한 번만 넘긴다(깊은 링크)", () => {
    openAsk("여드름 자국");
    expect(takePendingAsk()).toEqual({ text: "여드름 자국" });
    expect(takePendingAsk()).toBeNull();
  });

  it("받는 쪽이 이벤트에서 꺼내 가면 남지 않는다", () => {
    const got: unknown[] = [];
    const on = () => got.push(takePendingAsk());
    window.addEventListener(ASK_EVENT, on);
    openAsk("x");
    window.removeEventListener(ASK_EVENT, on);
    expect(got).toEqual([{ text: "x" }]);
    expect(takePendingAsk()).toBeNull();
  });
});
