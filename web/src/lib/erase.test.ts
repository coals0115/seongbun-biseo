import { describe, expect, it } from "vitest";
import { ERASE_TABLES, eraseMine } from "./erase";

function fake(uid: string | null, failOn?: string, rpcResult: () => Promise<{ error: unknown }> = async () => ({ error: null })) {
  const calls: [string, string][] = [];
  const client = {
    rpc: (name: string) => {
      calls.push(["rpc", name]);
      return rpcResult();
    },
    auth: { getUser: async () => ({ data: { user: uid ? { id: uid } : null } }) },
    from: (t: string) => ({
      delete: () => ({
        eq: async (col: string, v: string) => {
          calls.push([t, `${col}=${v}`]);
          return { error: t === failOn ? { message: "막힘" } : null };
        },
      }),
    }),
  };
  return { client: client as never, calls };
}

describe("eraseMine", () => {
  it("내 행만, 대화 글 → 대화 → 담은 제품 → 내 피부 순서로 지운다", async () => {
    const f = fake("u1");
    expect(await eraseMine(f.client)).toEqual({ ok: true });
    expect(f.calls).toEqual([...ERASE_TABLES.map((t) => [t, "user_id=u1"]), ["rpc", "erase_my_cache"]]);
  });
  it("저장해 둔 답 지우기 함수가 없어도 지우기는 성공", async () => {
    const f = fake("u1", undefined, async () => ({ error: { code: "PGRST202", message: "없음" } }));
    expect(await eraseMine(f.client)).toEqual({ ok: true });
  });
  it("저장해 둔 답 지우기가 던져도 지우기는 성공", async () => {
    const f = fake("u1", undefined, async () => {
      throw new Error("network");
    });
    expect(await eraseMine(f.client)).toEqual({ ok: true });
  });
  it("세션이 없으면 아무것도 지우지 않는다", async () => {
    const f = fake(null);
    expect((await eraseMine(f.client)).ok).toBe(false);
    expect(f.calls).toEqual([]);
  });
  it("중간에 실패하면 멈추고 알린다", async () => {
    const f = fake("u1", "shelf_items");
    const r = await eraseMine(f.client);
    expect(r.ok).toBe(false);
    expect(f.calls.map((c) => c[0])).toEqual(["messages", "conversations", "shelf_items"]);
  });
});
