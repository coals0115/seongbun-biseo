import { beforeEach, describe, expect, it, vi } from "vitest";
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter, Route, Routes, useLocation } from "react-router-dom";

const { getSession, linkIdentity, signInWithOAuth } = vi.hoisted(() => ({
  getSession: vi.fn(),
  linkIdentity: vi.fn(),
  signInWithOAuth: vi.fn(),
}));
vi.mock("../lib/supabase", () => ({ supabase: { auth: { getSession, linkIdentity, signInWithOAuth, getUser: vi.fn() } }, supabaseUrl: "" }));
vi.mock("../data/products", async () => {
  const { TEST_PRODUCTS } = await import("./testkit");
  const ranked = TEST_PRODUCTS.map((p, i) => ({ ...p, rank: i + 1, img: "https://img.example/a.jpg" }));
  return { useProducts: () => ({ products: ranked, loading: false, error: null, reload: () => {} }) };
});

import Welcome from "./Welcome";
import { forgetWelcomed, welcomed } from "../lib/welcome";
import { goesToWelcome } from "../App";

function Where() {
  return <p data-testid="where">{useLocation().pathname}</p>;
}
const open = () =>
  render(
    <MemoryRouter initialEntries={["/welcome"]}>
      <Routes>
        <Route path="/welcome" element={<Welcome />} />
        <Route path="*" element={<Where />} />
      </Routes>
    </MemoryRouter>,
  );

describe("시작 화면 /welcome", () => {
  beforeEach(() => {
    localStorage.clear();
    forgetWelcomed();
    for (const f of [getSession, linkIdentity, signInWithOAuth]) f.mockReset();
    getSession.mockResolvedValue({ data: { session: null } });
    signInWithOAuth.mockResolvedValue({ error: null });
  });

  it("앱이 하는 일 한 줄과 실제 제품의 결과 예시(걸리는 점·맞는 점)를 보인다", () => {
    open();
    screen.getByText("내 피부 고민과 피하고 싶은 성분을 알려 주면, 제품 전성분을 보고 나한테 맞는지 알려 줘요.");
    const ex = screen.getByRole("figure", { name: "결과 예시" });
    expect(ex.textContent).toContain("걸리는 점");
    expect(ex.textContent).toContain("맞는 점");
  });

  it("「구글로 시작하기」: 세션이 없으니 구글 로그인을 부르고, 시작 화면을 지나간 것으로 적는다", async () => {
    open();
    fireEvent.click(screen.getByRole("button", { name: /구글로 시작하기/ }));
    await waitFor(() => expect(signInWithOAuth).toHaveBeenCalledTimes(1));
    expect(signInWithOAuth.mock.calls[0][0]).toEqual({ provider: "google", options: { redirectTo: `${location.origin}/` } });
    expect(linkIdentity).not.toHaveBeenCalled();
    expect(welcomed()).toBe(true);
  });

  it("「로그인 없이 둘러보기」: 홈으로 가고 다시 보이지 않는다", async () => {
    open();
    await act(async () => fireEvent.click(screen.getByRole("button", { name: "로그인 없이 둘러보기" })));
    expect(screen.getByTestId("where").textContent).toBe("/");
    expect(localStorage.getItem("seongbun.welcomed")).toBe("1");
    expect(signInWithOAuth).not.toHaveBeenCalled();
  });
});

describe("처음 온 사람인가(welcomed)", () => {
  beforeEach(() => {
    localStorage.clear();
    forgetWelcomed();
  });
  it("아무 기록도 없으면 처음 온 사람이다", () => {
    expect(welcomed()).toBe(false);
  });
  it("시작 화면이 생기기 전부터 쓰던 브라우저(로그인 세션이 남아 있음)는 보여 주지 않는다", () => {
    localStorage.setItem("sb-abc-auth-token", "{}");
    expect(welcomed()).toBe(true);
  });
});

describe("앱 진입", () => {
  const none = { search: "", hash: "" };
  beforeEach(() => {
    localStorage.clear();
    forgetWelcomed();
  });
  it("처음 온 사람이 홈으로 들어오면 시작 화면으로", () => {
    expect(goesToWelcome("/", none)).toBe(true);
  });
  it("올리브영 링크로 제품 화면에 바로 들어온 사람은 막지 않는다", () => {
    expect(goesToWelcome("/product/A000000123", none)).toBe(false);
  });
  it("구글에서 돌아온 길은 막지 않는다", () => {
    expect(goesToWelcome("/", { search: "?code=abc", hash: "" })).toBe(false);
  });
  it("한 번 지나간 사람은 다시 보지 않는다", () => {
    localStorage.setItem("seongbun.welcomed", "1");
    expect(goesToWelcome("/", none)).toBe(false);
  });
});
