import { describe, expect, it } from "vitest";
import type { UIMessage } from "ai";
import { loadLatestConversation } from "./conversations";
import type { ProfileDeps } from "./profile";

type Row = Record<string, unknown>;

/** conversations·messages 두 표만 흉내 내는 클라이언트. 넣은 것은 inserted·upserted 에 남는다 */
function fakeDeps(tables: { conversations: Row[]; messages: Row[] }, fail?: "conversations" | "messages") {
  const inserted: Row[] = [];
  const upserted: Row[] = [];
  const filters: [string, string, unknown][] = [];
  const client = {
    from(table: "conversations" | "messages") {
      const result = () => (fail === table ? { data: null, error: { message: "x" } } : { data: tables[table], error: null });
      const q = {
        select: () => q,
        eq: (col: string, v: unknown) => (filters.push([table, col, v]), q),
        order: () => q,
        limit: () => q,
        maybeSingle: async () => {
          const r = result();
          return { data: r.data?.[0] ?? null, error: r.error };
        },
        then: (ok: (r: unknown) => unknown) => Promise.resolve(result()).then(ok),
        insert: (row: Row) => (inserted.push(row), { select: () => ({ single: async () => ({ data: { id: "new" }, error: null }) }) }),
        upsert: async (rows: Row[]) => (upserted.push(...rows), { error: null }),
      };
      return q;
    },
  };
  return { deps: { client, getUserId: async () => "me" } as unknown as ProfileDeps, inserted, upserted, filters };
}

const seal = (id: string, kind: "draft" | "fixed") => ({ seongbun: { id, kind } });
const ground = (draftId: string, pass: boolean) => ({ type: "data-ground", id: `g-${draftId}`, data: { data: { draftId, pass } } });
const AT = "2026-12-11T00:00:00+00:00";
const rows: Row[] = [
  // 한 번에 저장한 질문과 답은 시각이 같고 순서가 뒤섞여 올 수 있다
  {
    id: "a1",
    role: "assistant",
    created_at: AT,
    parts: [
      { type: "text", text: "검사에 떨어진 초안", providerMetadata: seal("bad", "draft") },
      ground("bad", false),
      { type: "text", text: "검사를 받지 못한 초안", providerMetadata: seal("none", "draft") },
      { type: "text", text: "통과한 답", providerMetadata: seal("ok", "draft") },
      ground("ok", true),
    ],
  },
  { id: "u1", role: "user", created_at: AT, parts: [{ type: "text", text: "질문" }] },
];

describe("loadLatestConversation", () => {
  it("내 최근 대화를 질문 → 답 순서로 읽고, 통과하지 못한 초안은 되살리지 않는다", async () => {
    const f = fakeDeps({ conversations: [{ id: "c1" }], messages: rows });
    const r = (await loadLatestConversation(f.deps))!;
    expect(r.messages.map((m) => m.id)).toEqual(["u1", "a1"]);
    expect(JSON.stringify(r.messages)).not.toContain("초안");
    expect(JSON.stringify(r.messages)).toContain("통과한 답");
    expect(f.filters).toContainEqual(["conversations", "user_id", "me"]);
    expect(f.filters).toContainEqual(["messages", "conversation_id", "c1"]);
  });

  it("이어서 저장하면 같은 대화에 새 메시지만, 순서대로 다른 시각으로 넣는다", async () => {
    const f = fakeDeps({ conversations: [{ id: "c1" }], messages: rows });
    const r = (await loadLatestConversation(f.deps))!;
    const more = [
      { id: "u2", role: "user", parts: [{ type: "text", text: "또" }] },
      { id: "a2", role: "assistant", parts: [{ type: "text", text: "답" }] },
    ] as UIMessage[];
    await r.store.save([...r.messages, ...more]);
    expect(f.inserted).toHaveLength(0);
    expect(f.upserted.map((x) => [x.id, x.conversation_id])).toEqual([["u2", "c1"], ["a2", "c1"]]);
    expect(Date.parse(f.upserted[0].created_at as string)).toBeLessThan(Date.parse(f.upserted[1].created_at as string));
  });

  it("대화가 없으면 null", async () => {
    expect(await loadLatestConversation(fakeDeps({ conversations: [], messages: [] }).deps)).toBeNull();
  });

  it("읽기 오류는 던진다(화면이 조용히 빈 대화로 둔다)", async () => {
    await expect(loadLatestConversation(fakeDeps({ conversations: [{ id: "c1" }], messages: [] }, "messages").deps)).rejects.toThrow();
  });
});
