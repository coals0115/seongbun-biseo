import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";

import { MemoryRouter } from "react-router-dom";

const { getUser, linkIdentity, signInWithOAuth } = vi.hoisted(() => ({
  getUser: vi.fn(),
  linkIdentity: vi.fn(),
  signInWithOAuth: vi.fn(),
}));
vi.mock("../lib/supabase", () => ({ supabase: { auth: { getUser, linkIdentity, signInWithOAuth } } }));

import { ALREADY_LINKED } from "../lib/link";
import { SaveAccount as Bare } from "./SaveAccount";

// 개인정보 처리 안내 링크가 있어 라우터 안에서 그린다
const SaveAccount = () => (
  <MemoryRouter>
    <Bare />
  </MemoryRouter>
);

describe("SaveAccount", () => {
  beforeEach(() => {
    getUser.mockReset();
    linkIdentity.mockReset();
    signInWithOAuth.mockReset();
  });

  it("익명이면 버튼을 보이고, 누르면 linkIdentity 를 한 번 부른다", async () => {
    getUser.mockResolvedValue({ data: { user: { is_anonymous: true } } });
    linkIdentity.mockResolvedValue({ error: null });
    render(<SaveAccount />);
    fireEvent.click(await screen.findByRole("button", { name: /구글 계정으로 저장하기/ }));
    expect(linkIdentity).toHaveBeenCalledTimes(1);
  });

  it("기록이 브라우저에만 있다고 말하지 않는다(서버에 익명 계정으로 저장돼 있다)", async () => {
    getUser.mockResolvedValue({ data: { user: { is_anonymous: true } } });
    const { container } = render(<SaveAccount />);
    await screen.findByRole("button", { name: /구글 계정으로 저장하기/ });
    expect(container.textContent).toContain("지금은 이 브라우저에서만 내 기록을 다시 볼 수 있어요");
    expect(container.textContent).not.toContain("이 브라우저에만 있어요");
  });

  it("구글로 로그인: 먼저 이 브라우저 기록이 바뀐다고 알리고, 확인하면 signInWithOAuth 를 부른다", async () => {
    getUser.mockResolvedValue({ data: { user: { is_anonymous: true } } });
    signInWithOAuth.mockResolvedValue({ error: null });
    render(<SaveAccount />);
    fireEvent.click(await screen.findByRole("button", { name: "구글로 로그인" }));
    expect(signInWithOAuth).not.toHaveBeenCalled();
    expect(screen.getByText(/지금 이 브라우저에 담아 둔 것은 구글 계정의 기록으로 바뀌어요/)).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "구글로 로그인하기" }));
    await waitFor(() => expect(signInWithOAuth).toHaveBeenCalledTimes(1));
    expect(signInWithOAuth.mock.calls[0][0].provider).toBe("google");
    expect(linkIdentity).not.toHaveBeenCalled();
  });

  it("구글로 로그인을 취소하면 아무것도 부르지 않고 처음 줄로 돌아간다", async () => {
    getUser.mockResolvedValue({ data: { user: { is_anonymous: true } } });
    render(<SaveAccount />);
    fireEvent.click(await screen.findByRole("button", { name: "구글로 로그인" }));
    fireEvent.click(screen.getByRole("button", { name: "취소" }));
    expect(signInWithOAuth).not.toHaveBeenCalled();
    expect(screen.getByRole("button", { name: "구글로 로그인" })).toBeTruthy();
  });

  it("개인정보 처리 안내 링크가 있다", async () => {
    getUser.mockResolvedValue({ data: { user: { is_anonymous: true } } });
    render(<SaveAccount />);
    await screen.findByRole("button", { name: /구글 계정으로 저장하기/ });
    expect(screen.getByRole("link", { name: "개인정보 처리 안내" }).getAttribute("href")).toBe("/privacy");
  });

  it("이미 다른 사용자에 연결된 계정이면 문장을 보이고 버튼을 다시 쓸 수 있다", async () => {
    getUser.mockResolvedValue({ data: { user: { is_anonymous: true } } });
    linkIdentity.mockResolvedValue({ error: { code: "identity_already_exists", message: "x" } });
    render(<SaveAccount />);
    fireEvent.click(await screen.findByRole("button", { name: /구글 계정으로 저장하기/ }));
    expect(await screen.findByText(ALREADY_LINKED)).toBeTruthy();
    await waitFor(() =>
      expect((screen.getByRole("button", { name: /구글 계정으로 저장하기/ }) as HTMLButtonElement).disabled).toBe(false)
    );
  });

  it("이미 구글 계정이면 버튼 없이 「구글 계정에 저장했어요」", async () => {
    getUser.mockResolvedValue({ data: { user: { is_anonymous: false } } });
    render(<SaveAccount />);
    expect(await screen.findByText("구글 계정에 저장했어요")).toBeTruthy();
    expect(screen.queryByRole("button")).toBeNull();
    expect(screen.getByRole("link", { name: "개인정보 처리 안내" })).toBeTruthy();
  });
});
