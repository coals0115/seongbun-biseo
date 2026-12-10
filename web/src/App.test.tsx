import { beforeEach, describe, expect, it, vi } from "vitest";
import { createElement, type ReactNode } from "react";
import { fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter, Route, Routes, useLocation } from "react-router-dom";
import App, { CriteriaRedirect, resetEntryCheck, Tabs, titleOf, TopicRedirect } from "./App";
import { forgetAsk } from "./ask/AskSheet";
import { fakeData } from "./screens/testkit";
import { contextOf } from "./ask/context";

// 앱 틀 시험: 앱 데이터와 지난 대화 읽기는 서버 없이 가짜로 준다
const held = vi.hoisted(() => ({ data: null as unknown }));
vi.mock("./state", async (original) => {
  const real = await original<typeof import("./state")>();
  return {
    ...real,
    AppDataProvider: ({ children }: { children: ReactNode }) =>
      createElement(real.AppDataContext.Provider, { value: held.data as never }, children),
  };
});
vi.mock("./data/conversations", async (original) => ({
  ...await original<typeof import("./data/conversations")>(),
  loadLatestConversation: async () => null,
}));

function Where() {
  const l = useLocation();
  return <p data-testid="where">{decodeURIComponent(l.pathname) + decodeURIComponent(l.search) + l.hash}</p>;
}
/** 옛 주소로 들어갔을 때 닿는 주소 */
function landing(path: string): string {
  const r = render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route path="/criteria" element={<CriteriaRedirect />} />
        <Route path="/topic/:id" element={<TopicRedirect />} />
        <Route path="*" element={<Where />} />
      </Routes>
    </MemoryRouter>,
  );
  const at = r.getByTestId("where").textContent!;
  r.unmount();
  return at;
}

describe("옛 주소 넘기기", () => {
  it("/criteria → /me (쿼리와 해시는 그대로)", () => {
    expect(landing("/criteria")).toBe("/me");
    expect(landing("/criteria?code=abc#x")).toBe("/me?code=abc#x");
  });
  it("/topic/:id → 그 주제의 성분 화면", () => {
    expect(landing("/topic/bha")).toBe("/ing/살리실릭애씨드");
    expect(landing("/topic/pdrn")).toBe("/ing/소듐디엔에이");
  });
  it("/topic/vc?cat=세럼 의 쿼리가 남는다", () => {
    expect(landing(`/topic/vc?cat=${encodeURIComponent("세럼")}&form=${encodeURIComponent("순수 비타민C")}`)).toBe("/ing/아스코빅애씨드?cat=세럼&form=순수 비타민C");
  });
  it("없는 주제는 검색으로", () => {
    expect(landing("/topic/nope")).toBe("/search");
  });
});

describe("아래 탭", () => {
  const tabs = (path: string, onAsk = () => {}) =>
    render(
      <MemoryRouter initialEntries={[path]}>
        <div className="phone">
          <main />
          <Tabs onAsk={onAsk} />
        </div>
      </MemoryRouter>,
    );
  it("이름 다섯 개: 홈 · 검색 · 물어보기 · 내 루틴 · 내 피부", () => {
    const r = tabs("/");
    const nav = r.getByRole("navigation", { name: "주요 화면" });
    expect([...nav.children].map((c) => c.textContent)).toEqual(["홈", "검색", "물어보기", "내 루틴", "내 피부"]);
    expect(r.getByRole("link", { name: "내 루틴" })).toHaveAttribute("href", "/shelf");
    expect(r.getByRole("link", { name: "내 피부" })).toHaveAttribute("href", "/me");
  });
  it("물어보기는 가는 곳이 아니라 시트를 여는 버튼이다", () => {
    const onAsk = vi.fn();
    const r = tabs("/", onAsk);
    fireEvent.click(r.getByRole("button", { name: "물어보기" }));
    expect(onAsk).toHaveBeenCalledTimes(1);
  });
  it("같은 탭을 다시 누르면 화면을 맨 위로 올리고, 다른 탭은 올리지 않는다", () => {
    const r = tabs("/me");
    const main = r.container.querySelector("main")!;
    const scrollTo = vi.fn();
    main.scrollTo = scrollTo as never;
    fireEvent.click(r.getByRole("link", { name: "내 루틴" }));
    expect(scrollTo).not.toHaveBeenCalled();
    fireEvent.click(r.getByRole("link", { name: "내 루틴" }));
    expect(scrollTo).toHaveBeenCalledWith({ top: 0, behavior: "smooth" });
  });
});

describe("브라우저 탭 제목과 물어보기 맥락", () => {
  it("새 화면 이름을 쓴다", () => {
    expect(titleOf("/shelf")).toBe("내 루틴 · 성분 비서");
    expect(titleOf("/me")).toBe("내 피부 · 성분 비서");
    expect(titleOf("/concern/acne")).toBe("고민 · 성분 비서");
    expect(titleOf("/concern")).toBe("고민 · 성분 비서");
    expect(titleOf("/start")).toBe("시작하기 · 성분 비서");
    expect(titleOf("/ops")).toBe("운영 현황 · 성분 비서");
    expect(titleOf("/")).toMatch(/사기 전에, 이 성분 나한테 괜찮은지부터/);
  });
  it("성분 화면은 근거 정리가 있는 성분일 때 그 주제를 맥락으로 넘긴다", () => {
    expect(contextOf("/product/A1")).toEqual({ productId: "A1" });
    expect(contextOf(`/ing/${encodeURIComponent("살리실릭애씨드")}`)).toEqual({ topic: "bha" });
    expect(contextOf(`/ing/${encodeURIComponent("나이아신아마이드")}`)).toEqual({ topic: "nia" });
    expect(contextOf(`/ing/${encodeURIComponent("글리세린")}`)).toEqual({});
    expect(contextOf("/me")).toEqual({});
  });
});

describe("첫 화면과 하단 탭", () => {
  beforeEach(() => {
    held.data = fakeData();
    localStorage.setItem("seongbun.welcomed", "1");
    resetEntryCheck();
    forgetAsk();
  });
  const app = (path: string) =>
    render(
      <MemoryRouter initialEntries={[path]}>
        <App />
      </MemoryRouter>,
    );

  it("홈은 채팅이고 아래에 탭이 있다", () => {
    app("/");
    screen.getByLabelText("질문");
    screen.getByRole("navigation", { name: "주요 화면" });
  });
  it("홈에서 「물어보기」는 시트를 또 열지 않고 입력 칸으로 간다", async () => {
    app("/");
    fireEvent.click(screen.getByRole("button", { name: "물어보기" }));
    await new Promise((r) => setTimeout(r, 50));
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(screen.getByLabelText("질문")).toHaveFocus();
  });
  it("다른 화면에서 「물어보기」는 시트를 연다", async () => {
    app("/me");
    fireEvent.click(screen.getByRole("button", { name: "물어보기" }));
    await screen.findByRole("dialog", { name: "물어보기" });
  });
  it("채팅 첫 화면의 「고민별 제품」으로 예전 홈(/concern)에 간다", () => {
    app("/");
    fireEvent.click(screen.getByRole("link", { name: "고민별 제품" }));
    screen.getByRole("heading", { name: /고민이 있나요/ });
    screen.getByRole("navigation", { name: "주요 화면" });
  });
});
