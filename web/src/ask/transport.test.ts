import { describe, expect, it, vi } from "vitest";
import type { UIMessage } from "ai";
import { forServer, forStorage, makeTransport, MAX_MESSAGES } from "./transport";

type Part = UIMessage["parts"][number];
const seal = (id: string, kind: "draft" | "fixed") => ({ seongbun: { id, kind } });
const ground = (data: Record<string, unknown>): Part => ({
  type: "data-ground",
  id: `ground-${data.draftId}`,
  data: { type: "ground", id: `ground-${data.draftId}`, data },
} as Part);
const user = (id: string, text: string): UIMessage => ({ id, role: "user", parts: [{ type: "text", text }] });

const answer: UIMessage = {
  id: "a1",
  role: "assistant",
  parts: [
    { type: "text", text: "찾아볼게요", providerMetadata: seal("p1", "draft") },
    ground({ draftId: "p1", pass: false, unsupported: [], preamble: true }),
    {
      type: "dynamic-tool",
      toolName: "findProducts",
      toolCallId: "c1",
      state: "output-available",
      input: {},
      output: "{}",
    } as Part,
    { type: "data-ask", id: "ask-1", data: { type: "ask", id: "ask-1", data: { question: "q", options: [] } } } as Part,
    { type: "text", text: "답", providerMetadata: seal("d1", "draft") },
    ground({ draftId: "d1", pass: true, unsupported: [] }),
  ],
};

describe("forServer", () => {
  it("숨긴 초안·도구·data-ask 를 빼고 확정 글은 providerMetadata 와 data-ground 째 남긴다", () => {
    const out = forServer([user("u1", "질문"), answer, user("u2", "다음")]);
    expect(out.map((m) => m.id)).toEqual(["u1", "a1", "u2"]);
    expect(out[1].parts).toEqual([answer.parts[4], answer.parts[5]]);
  });

  it("확정된 글이 없는 assistant 는 뺀다", () => {
    const pending: UIMessage = {
      id: "a2",
      role: "assistant",
      parts: [{ type: "text", text: "검사 중", providerMetadata: seal("d9", "draft") }],
    };
    expect(forServer([user("u1", "q"), pending, user("u2", "q2")]).map((m) => m.id)).toEqual(["u1", "u2"]);
  });

  it("40개를 넘으면 오래된 것부터 뺀다", () => {
    const many = Array.from({ length: 50 }, (_, i) => user(`u${i}`, `q${i}`));
    const out = forServer(many);
    expect(out).toHaveLength(MAX_MESSAGES);
    expect(out.at(-1)!.id).toBe("u49");
  });
});

describe("forStorage", () => {
  it("숨긴 초안은 저장하지 않고 도구·선택지 파트는 남긴다", () => {
    const out = forStorage(answer)!;
    expect(out.parts.map((p) => p.type)).toEqual(["dynamic-tool", "data-ask", "text", "data-ground"]);
  });
});

describe("makeTransport", () => {
  it("Bearer 토큰과 context 를 붙여 보낸다", async () => {
    const fetchMock = vi.fn(async () =>
      new Response('data: {"type":"start"}\n\ndata: {"type":"finish"}\n\ndata: [DONE]\n\n', {
        headers: { "content-type": "text/event-stream" },
      })
    );
    const t = makeTransport(async () => "tok", "http://x/chat", { fetch: fetchMock as unknown as typeof fetch });
    const stream = await t.sendMessages({
      chatId: "c",
      messages: [user("u1", "질문")],
      trigger: "submit-message",
      messageId: undefined,
      abortSignal: undefined,
      body: { context: { productId: "A1" } },
    });
    await stream.pipeTo(new WritableStream());
    const [url, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe("http://x/chat");
    expect(new Headers(init.headers).get("authorization")).toBe("Bearer tok");
    expect(JSON.parse(init.body as string)).toEqual({
      messages: [user("u1", "질문")],
      context: { productId: "A1" },
    });
  });
});

describe("톤 카드·선택지 파트", () => {
  const m = {
    id: "a",
    role: "assistant",
    parts: [
      { type: "text", text: "답", providerMetadata: { seongbun: { id: "s", kind: "fixed" } } },
      { type: "data-tone", id: "tone-1", data: { type: "tone", id: "tone-1", data: { options: ["기미"] } } },
    ],
  } as UIMessage;
  it("저장에는 넣고 함수에 보내는 기록에서는 뺀다", () => {
    expect(forStorage(m)!.parts.map((p) => p.type)).toEqual(["text", "data-tone"]);
    expect(forServer([m])[0].parts.map((p) => p.type)).toEqual(["text"]);
  });
});
