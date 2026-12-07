import { describe, expect, it, vi } from "vitest";
import { act, renderHook, waitFor } from "@testing-library/react";
import { useProfile } from "./profile";

type Row = { rules: string[]; concerns: string[]; skin?: string | null; answers?: unknown };
function fakeClient(row: Row | null) {
  const upsert = vi.fn(async () => ({ error: null }));
  const maybeSingle = vi.fn(async () => ({ data: row, error: null }));
  const eq = vi.fn(() => ({ maybeSingle }));
  const client = {
    from: vi.fn(() => ({
      select: vi.fn(() => ({ eq })),
      upsert,
    })),
  };
  return { client, upsert, maybeSingle, eq };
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
      select: () => ({ eq: () => ({ maybeSingle: async () => ({ data: null, error: { message: "down" } }) }) }),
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

  it("읽기는 본인 user_id 로 거른다", async () => {
    const { client, eq } = fakeClient(null);
    const { result } = renderHook(() => useProfile(deps(client)));
    await waitFor(() => expect(result.current.ready).toBe(true));
    expect(eq).toHaveBeenCalledWith("user_id", userId);
  });

  it("피부 타입과 되묻기 답을 읽고, 바꾸면 다른 칸과 함께 저장한다", async () => {
    const { client, upsert } = fakeClient({
      rules: ["frag"], concerns: ["acne"], skin: "건성", answers: { acne: "고름이 잡힘", x: 1 },
    });
    const { result } = renderHook(() => useProfile(deps(client)));
    await waitFor(() => expect(result.current.ready).toBe(true));
    expect(result.current.skin).toBe("건성");
    expect(result.current.answers).toEqual({ acne: "고름이 잡힘" });
    await act(async () => {
      await result.current.setSkin("지성");
    });
    await act(async () => {
      await result.current.setAnswer("acne", null);
    });
    await act(async () => {
      await result.current.setAnswer("red", "볼이 자주 빨개짐");
    });
    const last = upsert.mock.calls.at(-1) as unknown as [Record<string, unknown>];
    expect(last[0]).toMatchObject({
      user_id: userId,
      rules: ["frag"],
      concerns: ["acne"],
      skin: "지성",
      answers: { red: "볼이 자주 빨개짐" },
    });
    expect(result.current.answers).toEqual({ red: "볼이 자주 빨개짐" });
  });

  it("flush 는 줄 선 저장이 끝난 뒤 풀린다", async () => {
    const { client, upsert } = fakeClient(null);
    let release!: () => void;
    upsert.mockImplementationOnce(
      () => new Promise((r) => (release = () => r({ error: null }))) as never,
    );
    const { result } = renderHook(() => useProfile(deps(client)));
    await waitFor(() => expect(result.current.ready).toBe(true));
    let flushed = false;
    act(() => {
      void result.current.setRule("frag", true);
      void result.current.flush().then(() => (flushed = true));
    });
    await waitFor(() => expect(upsert).toHaveBeenCalledTimes(1));
    await new Promise((r) => setTimeout(r, 10));
    expect(flushed).toBe(false);
    await act(async () => {
      release();
      await result.current.flush();
    });
    expect(flushed).toBe(true);
  });

  it("첫 읽기가 실패해도 reload 하면 다시 읽고 저장할 수 있다", async () => {
    const { client, upsert, maybeSingle } = fakeClient({ rules: ["alc"], concerns: [] });
    maybeSingle.mockResolvedValueOnce({ data: null, error: { message: "down" } } as never);
    const { result } = renderHook(() => useProfile(deps(client)));
    await waitFor(() => expect(result.current.error).not.toBeNull());
    await act(async () => {
      await result.current.reload();
    });
    expect(result.current.error).toBeNull();
    expect([...result.current.rules]).toEqual(["alc"]);
    await act(async () => {
      await result.current.setRule("frag", true);
    });
    const [arg] = upsert.mock.calls[0] as unknown as [Record<string, unknown>];
    expect(arg.rules).toEqual(["frag", "alc"]);
  });
  it("고민·규칙을 한꺼번에 저장하다 모두 실패하면 고민도 되돌아온다", async () => {
    const { client, upsert } = fakeClient(null);
    upsert.mockResolvedValue({ error: { message: "boom" } } as never);
    const { result } = renderHook(() => useProfile(deps(client)));
    await waitFor(() => expect(result.current.ready).toBe(true));
    await act(async () => {
      // 고민 칩이 하는 것과 같다: 고민과 규칙을 같이 저장한다
      await Promise.all([
        result.current.setConcerns(["acne"]),
        result.current.setRule("come", true),
      ]).catch(() => {});
      await result.current.flush();
    });
    expect(result.current.concerns).toEqual([]);
    expect(result.current.rules.has("come")).toBe(false);
  });
});
