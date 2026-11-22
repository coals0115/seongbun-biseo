import { beforeEach, describe, expect, it, vi } from "vitest";
import { act, renderHook, waitFor } from "@testing-library/react";

const { getSession, signInAnonymously } = vi.hoisted(() => ({
  getSession: vi.fn(),
  signInAnonymously: vi.fn(),
}));

vi.mock("./supabase", () => ({
  supabase: { auth: { getSession, signInAnonymously } },
}));

import { ensureSession, useSession } from "./session";

describe("ensureSession", () => {
  beforeEach(() => {
    getSession.mockReset();
    signInAnonymously.mockReset();
  });

  it("세션이 없으면 익명 로그인을 한 번 부른다", async () => {
    getSession.mockResolvedValue({ data: { session: null } });
    signInAnonymously.mockResolvedValue({
      data: { session: { user: { id: "u1" }, access_token: "t1" } },
      error: null,
    });
    const s = await ensureSession();
    expect(signInAnonymously).toHaveBeenCalledTimes(1);
    expect(s).toEqual({ userId: "u1", accessToken: "t1" });
  });

  it("세션이 있으면 로그인을 부르지 않는다", async () => {
    getSession.mockResolvedValue({
      data: { session: { user: { id: "u2" }, access_token: "t2" } },
    });
    const s = await ensureSession();
    expect(signInAnonymously).not.toHaveBeenCalled();
    expect(s).toEqual({ userId: "u2", accessToken: "t2" });
  });
});

describe("useSession", () => {
  beforeEach(() => {
    getSession.mockReset();
    signInAnonymously.mockReset();
  });

  it("익명 로그인이 실패하면 error 를 보이고, retry 로 다시 로그인한다", async () => {
    getSession.mockResolvedValue({ data: { session: null } });
    signInAnonymously.mockResolvedValueOnce({ data: { session: null }, error: new Error("막힘") });
    signInAnonymously.mockResolvedValueOnce({
      data: { session: { user: { id: "u3" }, access_token: "t3" } },
      error: null,
    });
    const { result } = renderHook(() => useSession());
    await waitFor(() => expect(result.current.error).toBe("막힘"));
    expect(result.current.session).toBeNull();
    await act(async () => {
      await result.current.retry();
    });
    expect(result.current.error).toBeNull();
    expect(result.current.session).toEqual({ userId: "u3", accessToken: "t3" });
  });
});
