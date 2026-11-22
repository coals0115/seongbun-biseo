import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";

const { getUser, linkIdentity } = vi.hoisted(() => ({ getUser: vi.fn(), linkIdentity: vi.fn() }));
vi.mock("../lib/supabase", () => ({ supabase: { auth: { getUser, linkIdentity } } }));

import { SaveAccount } from "./SaveAccount";

describe("SaveAccount", () => {
  beforeEach(() => {
    getUser.mockReset();
    linkIdentity.mockReset();
  });

  it("익명이면 버튼을 보이고, 누르면 linkIdentity 를 한 번 부른다", async () => {
    getUser.mockResolvedValue({ data: { user: { is_anonymous: true } } });
    linkIdentity.mockResolvedValue({ error: null });
    render(<SaveAccount />);
    fireEvent.click(await screen.findByRole("button", { name: /구글 계정으로 저장하기/ }));
    expect(linkIdentity).toHaveBeenCalledTimes(1);
  });

  it("지금 되는 것만 말한다: 이 브라우저 기록을 구글 계정에 묶는다, 다른 기기 약속은 없다", async () => {
    getUser.mockResolvedValue({ data: { user: { is_anonymous: true } } });
    const { container } = render(<SaveAccount />);
    await screen.findByRole("button", { name: /구글 계정으로 저장하기/ });
    expect(container.textContent).toContain("이 브라우저 기록을 구글 계정에 묶어 둬요");
    expect(container.textContent).not.toMatch(/기기/);
  });

  it("이미 다른 사용자에 연결된 계정이면 문장을 보이고 버튼을 다시 쓸 수 있다", async () => {
    getUser.mockResolvedValue({ data: { user: { is_anonymous: true } } });
    linkIdentity.mockResolvedValue({ error: { code: "identity_already_exists", message: "x" } });
    render(<SaveAccount />);
    fireEvent.click(await screen.findByRole("button", { name: /구글 계정으로 저장하기/ }));
    expect(await screen.findByText("이 구글 계정은 이미 다른 기록에 연결돼 있어요")).toBeTruthy();
    await waitFor(() => expect((screen.getByRole("button") as HTMLButtonElement).disabled).toBe(false));
  });

  it("이미 구글 계정이면 버튼 없이 「구글 계정으로 저장됨」", async () => {
    getUser.mockResolvedValue({ data: { user: { is_anonymous: false } } });
    render(<SaveAccount />);
    expect(await screen.findByText("구글 계정으로 저장됨")).toBeTruthy();
    expect(screen.queryByRole("button")).toBeNull();
    expect(screen.getByRole("status").textContent).not.toMatch(/기기/);
  });
});
