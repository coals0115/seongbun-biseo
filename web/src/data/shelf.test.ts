import { describe, expect, it, vi } from "vitest";
import { act, renderHook, waitFor } from "@testing-library/react";
import { useShelf } from "./shelf";

const userId = "u-1";

function fakeClient(rows: string[]) {
  const order = vi.fn(async () => ({ data: rows.map((product_id) => ({ product_id })), error: null }));
  const eqList = vi.fn(() => ({ order }));
  const upsert = vi.fn(async () => ({ error: null }));
  const delEq2 = vi.fn(async () => ({ error: null }));
  const client = {
    from: vi.fn(() => ({
      select: vi.fn(() => ({ eq: eqList })),
      upsert,
      delete: vi.fn(() => ({ eq: vi.fn(() => ({ eq: delEq2 })) })),
    })),
  };
  return { client, order, eqList, upsert, delEq2 };
}

const deps = (client: unknown) => ({ client: client as never, getUserId: async () => userId });

describe("useShelf", () => {
  it("읽기는 본인 user_id 로 거른다", async () => {
    const { client, eqList } = fakeClient(["a"]);
    const { result } = renderHook(() => useShelf(deps(client)));
    await waitFor(() => expect(result.current.ready).toBe(true));
    expect(eqList).toHaveBeenCalledWith("user_id", userId);
    expect(result.current.ids).toEqual(["a"]);
    expect(result.current.error).toBeNull();
  });

  it("읽기가 실패하면 error 를 보이고, reload 로 다시 읽는다", async () => {
    const { client, order } = fakeClient(["a"]);
    order.mockResolvedValueOnce({ data: null, error: { message: "down" } } as never);
    const { result } = renderHook(() => useShelf(deps(client)));
    await waitFor(() => expect(result.current.error).not.toBeNull());
    expect(result.current.ids).toEqual([]);
    await act(async () => {
      await result.current.reload();
    });
    expect(result.current.error).toBeNull();
    expect(result.current.ids).toEqual(["a"]);
  });

  it("읽기가 실패한 동안 담기는 저장하지 않고 던진다", async () => {
    const { client, order, upsert } = fakeClient([]);
    order.mockResolvedValueOnce({ data: null, error: { message: "down" } } as never);
    const { result } = renderHook(() => useShelf(deps(client)));
    await waitFor(() => expect(result.current.error).not.toBeNull());
    let err: unknown;
    await act(async () => {
      await result.current.add("b").catch((e) => (err = e));
    });
    expect(err).toBeInstanceOf(Error);
    expect(upsert).not.toHaveBeenCalled();
  });

  it("담기·빼기는 순서대로 하나씩 저장한다", async () => {
    const { client, upsert, delEq2 } = fakeClient([]);
    let release!: () => void;
    upsert.mockImplementationOnce(() => new Promise((r) => (release = () => r({ error: null }))) as never);
    const { result } = renderHook(() => useShelf(deps(client)));
    await waitFor(() => expect(result.current.ready).toBe(true));
    let p1!: Promise<void>, p2!: Promise<void>;
    act(() => {
      p1 = result.current.add("b");
      p2 = result.current.remove("b");
    });
    await waitFor(() => expect(upsert).toHaveBeenCalledTimes(1));
    await new Promise((r) => setTimeout(r, 10));
    expect(delEq2).not.toHaveBeenCalled(); // 담기가 끝날 때까지 기다린다
    await act(async () => {
      release();
      await Promise.all([p1, p2]);
    });
    expect(delEq2).toHaveBeenCalledTimes(1);
    expect(result.current.ids).toEqual([]);
  });

  it("담기 저장이 실패하면 되돌리고 던진다", async () => {
    const { client, upsert } = fakeClient([]);
    upsert.mockResolvedValueOnce({ error: { message: "boom" } } as never);
    const { result } = renderHook(() => useShelf(deps(client)));
    await waitFor(() => expect(result.current.ready).toBe(true));
    let err: unknown;
    await act(async () => {
      await result.current.add("b").catch((e) => (err = e));
    });
    expect(err).toBeInstanceOf(Error);
    expect(result.current.ids).toEqual([]);
  });
});
