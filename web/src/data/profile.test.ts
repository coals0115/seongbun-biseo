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

  it("첫 저장이 느려도 연달아 켠 frag·alc 가 서버에 둘 다 남는다(저장은 순서대로)", async () => {
    const { client, upsert } = fakeClient(null);
    let release!: () => void;
    upsert.mockImplementationOnce(
      () => new Promise((r) => (release = () => r({ error: null }))) as never,
    );
    const { result } = renderHook(() => useProfile(deps(client)));
    await waitFor(() => expect(result.current.ready).toBe(true));
    let p1!: Promise<void>, p2!: Promise<void>;
    act(() => {
      p1 = result.current.setRule("frag", true);
      p2 = result.current.setRule("alc", true);
    });
    await waitFor(() => expect(upsert).toHaveBeenCalledTimes(1));
    await new Promise((r) => setTimeout(r, 20));
    expect(upsert).toHaveBeenCalledTimes(1); // 둘째는 첫째가 끝날 때까지 기다린다
    await act(async () => {
      release();
      await Promise.all([p1, p2]);
    });
    expect(upsert).toHaveBeenCalledTimes(2);
    const last = upsert.mock.calls[1] as unknown as [Record<string, unknown>];
    expect(last[0].rules).toEqual(["frag", "alc"]);
    expect([...result.current.rules].sort()).toEqual(["alc", "frag"]);
  });

  it("첫 저장이 실패해도 뒤에 켠 토글은 남는다", async () => {
    const { client, upsert } = fakeClient(null);
    let fail!: () => void;
    upsert.mockImplementationOnce(
      () => new Promise((r) => (fail = () => r({ error: { message: "boom" } }))) as never,
    );
    const { result } = renderHook(() => useProfile(deps(client)));
    await waitFor(() => expect(result.current.ready).toBe(true));
    let p1!: Promise<void>, p2!: Promise<void>;
    let err: unknown;
    act(() => {
      p1 = result.current.setRule("frag", true).catch((e) => (err = e));
      p2 = result.current.setRule("alc", true);
    });
    await waitFor(() => expect(upsert).toHaveBeenCalledTimes(1));
    await act(async () => {
      fail();
      await Promise.all([p1, p2]);
    });
    expect(err).toBeInstanceOf(Error);
    expect(result.current.rules.has("alc")).toBe(true);
    const last = upsert.mock.calls.at(-1) as unknown as [Record<string, unknown>];
    expect(last[0].rules).toContain("alc");
  });

  it("첫 읽기가 끝나기 전의 setRule 은 읽기를 기다린 뒤 그 위에 적용한다", async () => {
    const { client, upsert } = fakeClient({ rules: ["alc"], concerns: [] });
    const { result } = renderHook(() => useProfile(deps(client)));
    await act(async () => {
      await result.current.setRule("frag", true);
    });
    const [arg] = upsert.mock.calls[0] as unknown as [Record<string, unknown>];
    expect(arg.rules).toEqual(["frag", "alc"]);
  });

  it("첫 읽기가 실패하면 error 를 보이고 setRule 은 저장하지 않고 던진다", async () => {
    const { client, upsert } = fakeClient(null);
    (client.from as ReturnType<typeof vi.fn>).mockImplementation(() => ({
      select: () => ({ maybeSingle: async () => ({ data: null, error: { message: "down" } }) }),
      upsert,
    }));
    const { result } = renderHook(() => useProfile(deps(client)));
    await waitFor(() => expect(result.current.error).not.toBeNull());
    let err: unknown;
    await act(async () => {
      await result.current.setRule("frag", true).catch((e) => (err = e));
    });
    expect(err).toBeInstanceOf(Error);
    expect(upsert).not.toHaveBeenCalled();
    expect(result.current.rules.size).toBe(0);
  });
});
