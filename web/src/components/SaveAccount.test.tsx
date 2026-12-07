import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import type { RuleId } from "@core/mod.ts";

const { getUser, getSession, linkIdentity, signInWithOAuth, signOut } = vi.hoisted(() => ({
  getUser: vi.fn(),
  getSession: vi.fn(),
  linkIdentity: vi.fn(),
  signInWithOAuth: vi.fn(),
  signOut: vi.fn(),
}));
vi.mock("../lib/supabase", () => ({ supabase: { auth: { getUser, getSession, linkIdentity, signInWithOAuth, signOut } } }));

import { AppDataContext } from "../state";
import { fakeData } from "../screens/testkit";
import { logoutToWelcome, PrivacyLink, SaveAccount } from "./SaveAccount";

const anon = { data: { user: { id: "anon-1", is_anonymous: true } } };
const google = { data: { user: { id: "g-1", is_anonymous: false, email: "minji@gmail.com", user_metadata: { full_name: "김민지" } } } };

function show(over: Parameters<typeof fakeData>[0] = {}) {
  return render(
    <AppDataContext.Provider value={fakeData(over)}>
      <MemoryRouter>
        <SaveAccount />
        <PrivacyLink />
      </MemoryRouter>
    </AppDataContext.Provider>,
  );
}

describe("내 피부 맨 위의 계정 줄", () => {
  beforeEach(() => {
    for (const f of [getUser, getSession, linkIdentity, signInWithOAuth, signOut]) f.mockReset();
    linkIdentity.mockResolvedValue({ error: null });
    signInWithOAuth.mockResolvedValue({ error: null });
    signOut.mockResolvedValue({ error: null });
  });

  it("구글로 로그인한 사람: 계정 이름과 「로그아웃」", async () => {
    getUser.mockResolvedValue(google);
    show();
    expect(await screen.findByText("김민지")).toBeTruthy();
    expect(screen.getByRole("button", { name: "로그아웃" })).toBeTruthy();
    expect(screen.queryByRole("button", { name: /로그인하기|구글로 저장/ })).toBeNull();
  });

  it("익명이고 고른 것이 있으면 「구글로 저장해 두면 다른 기기에서도 이어 써요」, 누르면 그 사용자에 구글을 붙인다", async () => {
    getUser.mockResolvedValue(anon);
    getSession.mockResolvedValue({ data: { session: { user: { is_anonymous: true } } } });
    show({ concerns: ["acne"] });
    expect(await screen.findByText("구글로 저장해 두면 다른 기기에서도 이어 써요")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "구글로 저장" }));
    await waitFor(() => expect(linkIdentity).toHaveBeenCalledTimes(1));
    expect(signInWithOAuth).not.toHaveBeenCalled();
  });

  it("익명이고 아무것도 없으면 「로그인하기」, 누르면 구글 로그인(붙일 기록이 없다)", async () => {
    getUser.mockResolvedValue(anon);
    getSession.mockResolvedValue({ data: { session: { user: { is_anonymous: true } } } });
    show({ concerns: [], rules: new Set<RuleId>(), shelf: [] });
    fireEvent.click(await screen.findByRole("button", { name: "로그인하기" }));
    await waitFor(() => expect(signInWithOAuth).toHaveBeenCalledTimes(1));
    expect(signInWithOAuth.mock.calls[0][0].provider).toBe("google");
    expect(linkIdentity).not.toHaveBeenCalled();
  });

  it("구글로 가지 못하면 이유를 보이고 버튼을 다시 쓸 수 있다", async () => {
    getUser.mockResolvedValue(anon);
    getSession.mockResolvedValue({ data: { session: { user: { is_anonymous: true } } } });
    linkIdentity.mockResolvedValue({ error: { message: "boom" } });
    show({ shelf: ["A1"] });
    fireEvent.click(await screen.findByRole("button", { name: "구글로 저장" }));
    expect(await screen.findByRole("alert")).toBeTruthy();
    expect((screen.getByRole("button", { name: "구글로 저장" }) as HTMLButtonElement).disabled).toBe(false);
  });

  it("사용자를 못 읽으면 계정 줄을 그리지 않고, 개인정보 처리 안내 링크는 있다", async () => {
    getUser.mockResolvedValue({ data: { user: null } });
    show();
    await waitFor(() => expect(getUser).toHaveBeenCalled());
    expect(screen.queryByRole("region", { name: "내 계정" })).toBeNull();
    expect(screen.getByRole("link", { name: "개인정보 처리 안내" }).getAttribute("href")).toBe("/privacy");
  });

  it("로그아웃: 세션을 지우고 시작 화면을 다시 보이게 한 뒤 /welcome 으로 간다", async () => {
    localStorage.setItem("seongbun.welcomed", "1");
    const go = vi.fn();
    await logoutToWelcome(go);
    expect(signOut).toHaveBeenCalledTimes(1);
    expect(localStorage.getItem("seongbun.welcomed")).toBeNull();
    expect(go).toHaveBeenCalledWith("/welcome");
  });
});
