import { beforeEach, describe, expect, it, vi } from "vitest";

const { getSession, signInAnonymously } = vi.hoisted(() => ({
  getSession: vi.fn(),
  signInAnonymously: vi.fn(),
}));

vi.mock("./supabase", () => ({
  supabase: { auth: { getSession, signInAnonymously } },
}));

import { ensureSession } from "./session";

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
