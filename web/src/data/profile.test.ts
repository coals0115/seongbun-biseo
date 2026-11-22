import { describe, expect, it, vi } from "vitest";
import { act, renderHook, waitFor } from "@testing-library/react";
import { useProfile } from "./profile";

function fakeClient(row: { rules: string[]; concerns: string[] } | null) {
  const upsert = vi.fn(async () => ({ error: null }));
  const maybeSingle = vi.fn(async () => ({ data: row, error: null }));
  const client = {
    from: vi.fn(() => ({
      select: vi.fn(() => ({ maybeSingle })),
      upsert,
    })),
  };
  return { client, upsert };
}

const userId = "u-1";
const deps = (client: unknown) => ({
  client: client as never,
  getUserId: async () => userId,
});

describe("useProfile", () => {
  it("행이 없으면 규칙이 모두 꺼져 있다", async () => {
    const { client } = fakeClient(null);
    const { result } = renderHook(() => useProfile(deps(client)));
    await waitFor(() => expect(result.current.ready).toBe(true));
    expect(result.current.rules.size).toBe(0);
    expect(result.current.concerns).toEqual([]);
  });

  it("setRule('frag', true) 는 화면을 바로 바꾸고 rules: ['frag'] 로 upsert 한다", async () => {
    const { client, upsert } = fakeClient(null);
    const { result } = renderHook(() => useProfile(deps(client)));
    await waitFor(() => expect(result.current.ready).toBe(true));
    let p!: Promise<void>;
    act(() => {
      p = result.current.setRule("frag", true);
    });
    expect(result.current.rules.has("frag")).toBe(true); // 낙관적
    await act(async () => {
      await p;
    });
    expect(upsert).toHaveBeenCalledTimes(1);
    const [arg] = upsert.mock.calls[0] as unknown as [Record<string, unknown>];
    expect(arg.user_id).toBe(userId);
    expect(arg.rules).toEqual(["frag"]);
  });

  it("저장이 실패하면 화면을 되돌리고 오류를 던진다", async () => {
    const { client, upsert } = fakeClient(null);
    upsert.mockResolvedValueOnce({ error: { message: "boom" } } as never);
    const { result } = renderHook(() => useProfile(deps(client)));
    await waitFor(() => expect(result.current.ready).toBe(true));
    let err: unknown;
    await act(async () => {
      await result.current.setRule("alc", true).catch((e) => (err = e));
    });
    expect(err).toBeInstanceOf(Error);
    expect(result.current.rules.has("alc")).toBe(false);
  });

  it("기존 행의 규칙을 읽고 끌 수 있다", async () => {
    const { client, upsert } = fakeClient({ rules: ["frag", "alc", "x"], concerns: ["acne"] });
    const { result } = renderHook(() => useProfile(deps(client)));
    await waitFor(() => expect(result.current.ready).toBe(true));
    expect([...result.current.rules].sort()).toEqual(["alc", "frag"]);
    expect(result.current.concerns).toEqual(["acne"]);
    await act(async () => {
      await result.current.setRule("frag", false);
    });
    const [arg] = upsert.mock.calls[0] as unknown as [Record<string, unknown>];
    expect(arg.rules).toEqual(["alc"]);
  });
});
