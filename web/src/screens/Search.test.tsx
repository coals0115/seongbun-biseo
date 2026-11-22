import { afterEach, describe, expect, it } from "vitest";
import { fireEvent } from "@testing-library/react";
import Search, { ASK_EVENT } from "./Search";
import Home from "./Home";
import { fakeData, renderAt } from "./testkit";

function listenAsk() {
  const texts: (string | undefined)[] = [];
  const on = (e: Event) => texts.push((e as CustomEvent<{ text?: string }>).detail?.text);
  window.addEventListener(ASK_EVENT, on);
  return { texts, off: () => window.removeEventListener(ASK_EVENT, on) };
}

describe("자국 고민은 물어보기로", () => {
  let off = () => {};
  afterEach(() => off());

  it("「여드름 자국」 검색은 트러블 상태 고르기가 아니라 물어보기를 그 질문으로 연다(한 번만)", () => {
    const ask = listenAsk();
    off = ask.off;
    const { queryByText, getByRole } = renderAt(
      `/search?q=${encodeURIComponent("여드름 자국")}`,
      "/search",
      <Search />,
      fakeData(),
    );
    expect(queryByText("트러블이 났나요? 상태를 골라 주세요")).toBeNull();
    expect(ask.texts).toEqual(["여드름 자국"]);
    // 닫은 뒤 다시 열 수 있다
    fireEvent.click(getByRole("button", { name: "물어보기로 질문하기" }));
    expect(ask.texts).toEqual(["여드름 자국", "여드름 자국"]);
  });

  it("추천 검색어 「여드름 자국」을 누르면 물어보기를 연다", () => {
    const ask = listenAsk();
    off = ask.off;
    const { getByRole, queryByText } = renderAt("/search", "/search", <Search />, fakeData());
    fireEvent.click(getByRole("button", { name: /고민 · 자국/ }));
    expect(queryByText("트러블이 났나요? 상태를 골라 주세요")).toBeNull();
    expect(ask.texts).toEqual(["여드름 자국"]);
  });

  it("「턱에 뾰루지 났어」는 그대로 트러블 상태 고르기", () => {
    const ask = listenAsk();
    off = ask.off;
    const { getByText } = renderAt(
      `/search?q=${encodeURIComponent("턱에 뾰루지 났어")}`,
      "/search",
      <Search />,
      fakeData(),
    );
    getByText("트러블이 났나요? 상태를 골라 주세요");
    expect(ask.texts).toEqual([]);
  });

  it("홈의 「자국·톤 고민」 칩은 물어보기를 자국 질문으로 연다", () => {
    const ask = listenAsk();
    off = ask.off;
    const { getByRole } = renderAt("/", "/", <Home />, fakeData());
    fireEvent.click(getByRole("button", { name: "자국·톤 고민" }));
    expect(ask.texts).toEqual(["여드름 자국 지울 수 있어?"]);
  });
});

