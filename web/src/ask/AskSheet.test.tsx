import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { APICallError, type ChatTransport, type UIMessage, type UIMessageChunk } from "ai";
import { AppDataContext } from "../state";
import { judge } from "@core/mod.ts";
import type { AppData } from "../state";
import { fakeData, TEST_PRODUCTS } from "../screens/testkit";
import { AskSheet, SessionError } from "./AskSheet";
import { UNCONFIRMED_TEXT } from "./ground";
import { TOOL_BROKEN, ToolBoundary } from "./parts";

const OPTIONS = ["좁쌀처럼 올라옴", "빨갛게 올라옴 (고름 없음)", "노랗게 고름이 잡힘", "짜고 난 뒤", "깊고 아픈 덩어리"];

type Call = { messages: UIMessage[]; body: unknown };

/** 요청마다 정해 둔 응답(청크 배열 또는 오류)을 차례로 준다 */
function fakeTransport(replies: (UIMessageChunk[] | Error)[]) {
  const calls: Call[] = [];
  const t: ChatTransport<UIMessage> = {
    async sendMessages({ messages, body }) {
      calls.push({ messages: structuredClone(messages), body });
      const r = replies[Math.min(calls.length - 1, replies.length - 1)];
      if (r instanceof Error) throw r;
      return new ReadableStream<UIMessageChunk>({
        start(c) {
          r.forEach((x) => c.enqueue(x));
          c.close();
        },
      });
    },
    async reconnectToStream() {
      return null;
    },
  };
  return { t, calls };
}

const fixedText = (id: string, text: string): UIMessageChunk[] => [
  { type: "text-start", id, providerMetadata: { seongbun: { id, kind: "fixed" } } },
  { type: "text-delta", id, delta: text },
  { type: "text-end", id },
];
const draftText = (id: string, text: string): UIMessageChunk[] => [
  { type: "text-start", id, providerMetadata: { seongbun: { id, kind: "draft" } } },
  { type: "text-delta", id, delta: text },
  { type: "text-end", id },
];
const groundChunk = (data: Record<string, unknown>): UIMessageChunk => ({
  type: "data-ground",
  id: `ground-${data.draftId}`,
  data: { type: "ground", id: `ground-${data.draftId}`, data },
} as UIMessageChunk);

const askReply: UIMessageChunk[] = [
  { type: "start" },
  {
    type: "data-ask",
    id: "ask-1",
    data: { type: "ask", id: "ask-1", data: { question: "지금 상태가 어떤가요?", options: OPTIONS } },
  } as UIMessageChunk,
  ...fixedText("fixed-a", "상태를 골라 주시면 거기에 맞는 처치를 알려 드릴게요."),
  { type: "finish" },
];

function renderSheet(t: ChatTransport<UIMessage>, save = vi.fn(async () => {}), data: AppData = fakeData()) {
  render(
    <AppDataContext.Provider value={data}>
      <MemoryRouter>
        <div className="phone">
          <AskSheet context={{ topic: "nia" }} onClose={() => {}} transport={t} saver={{ save }} />
        </div>
      </MemoryRouter>
    </AppDataContext.Provider>,
  );
  return save;
}

function ask(text: string) {
  fireEvent.change(screen.getByLabelText("질문"), { target: { value: text } });
  fireEvent.click(screen.getByRole("button", { name: "보내기" }));
}

const lastUserText = (c: Call) => {
  const m = c.messages.at(-1)!;
  return m.parts.map((p) => (p.type === "text" ? p.text : "")).join("");
};

describe("AskSheet", () => {
  it("data-ask 선택지 5개를 버튼으로 보이고, 누르면 그 라벨 글 그대로 보낸다", async () => {
    const { t, calls } = fakeTransport([askReply, [{ type: "start" }, { type: "finish" }]]);
    renderSheet(t);
    ask("턱에 뭐가 났어요");
    const group = await screen.findByRole("group", { name: "지금 상태가 어떤가요?" });
    const buttons = group.querySelectorAll("button");
    expect(buttons).toHaveLength(5);
    fireEvent.click(screen.getByRole("button", { name: "빨갛게 올라옴 (고름 없음)" }));
    await waitFor(() => expect(calls).toHaveLength(2));
    expect(lastUserText(calls[1])).toBe("빨갛게 올라옴 (고름 없음)");
    expect(calls[0].body).toEqual({ context: { topic: "nia" } });
  });

  it("401 이면 오류 문장과 다시 보내기 버튼을 보이고, 누르면 다시 보낸다", async () => {
    const err = new APICallError({
      message: "unauthorized",
      url: "http://x",
      requestBodyValues: {},
      statusCode: 401,
      responseBody: '{"error":"로그인이 필요해요"}',
    });
    const { t, calls } = fakeTransport([err, [{ type: "start" }, ...fixedText("fixed-d", "피부과에 가 보세요."), { type: "finish" }]]);
    renderSheet(t);
    ask("트레티노인 써도 돼?");
    expect(await screen.findByRole("alert")).toHaveTextContent("연결이 끊겼어요");
    fireEvent.click(screen.getByRole("button", { name: "다시 보내기" }));
    await screen.findByText("피부과에 가 보세요.");
    expect(calls).toHaveLength(2);
    expect(lastUserText(calls[1])).toBe("트레티노인 써도 돼?");
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("네트워크 오류도 오류 문장과 다시 보내기", async () => {
    const { t } = fakeTransport([new TypeError("Failed to fetch")]);
    renderSheet(t);
    ask("질문");
    expect(await screen.findByRole("alert")).toHaveTextContent("연결");
    expect(screen.getByRole("button", { name: "다시 보내기" })).toBeInTheDocument();
  });

  it("근거 검사에 실패한 초안은 숨고 고친 답만 남는다. 저장에도 초안이 없다", async () => {
    const { t } = fakeTransport([[
      { type: "start" },
      ...draftText("d1", "근거 없는 초안"),
      groundChunk({ draftId: "d1", pass: false, unsupported: ["근거 없는 초안"] }),
      ...draftText("d2", "고친 답"),
      groundChunk({ draftId: "d2", pass: true, unsupported: [], replaces: "d1" }),
      { type: "finish" },
    ]]);
    const save = renderSheet(t);
    ask("나이아신아마이드 효과 있어?");
    await screen.findByText("고친 답");
    expect(screen.queryByText("근거 없는 초안")).toBeNull();
    await waitFor(() => expect(save).toHaveBeenCalled());
    const saved = (save.mock.calls[0] as unknown as [UIMessage[]])[0];
    expect(JSON.stringify(saved)).not.toContain("근거 없는 초안");
    expect(JSON.stringify(saved)).toContain("고친 답");
  });

  it("ground 를 끝내 못 받고 끝난 초안은 숨기고 고정 문장을 보인다", async () => {
    const { t } = fakeTransport([[{ type: "start" }, ...draftText("d1", "검사 전 답"), { type: "finish" }]]);
    const save = renderSheet(t);
    ask("질문");
    await screen.findByText(UNCONFIRMED_TEXT);
    expect(screen.queryByText("검사 전 답")).toBeNull();
    expect(screen.queryByText("근거 확인 중")).toBeNull();
    await waitFor(() => expect(save).toHaveBeenCalled());
    expect(JSON.stringify((save.mock.calls[0] as unknown as [UIMessage[]])[0])).not.toContain("검사 전 답");
  });

  it("413 이면 새 대화 버튼을 보이고, 누르면 대화를 비운다", async () => {
    const err = new APICallError({
      message: "too large",
      url: "http://x",
      requestBodyValues: {},
      statusCode: 413,
      responseBody: '{"error":"요청이 너무 커요"}',
    });
    const { t } = fakeTransport([err]);
    renderSheet(t);
    ask("아주 긴 질문");
    expect(await screen.findByRole("alert")).toHaveTextContent("대화가 길어져 더 이어 갈 수 없어요. 새 대화를 눌러 주세요.");
    expect(screen.queryByRole("button", { name: "다시 보내기" })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "새 대화" }));
    await waitFor(() => expect(screen.queryByText("아주 긴 질문")).toBeNull());
    expect(screen.queryByRole("alert")).toBeNull();
    expect(screen.getByRole("button", { name: "그중 2만 원 이하로 통과한 거?" })).toBeInTheDocument();
  });

  it("세션 준비 실패는 연결 준비 문장", async () => {
    const { t } = fakeTransport([new SessionError(new Error("auth down"))]);
    renderSheet(t);
    ask("질문");
    expect(await screen.findByRole("alert")).toHaveTextContent("연결을 준비하지 못했어요");
  });

  it("findProducts 도구 결과를 제품 카드로 그린다", async () => {
    const row = {
      id: "A1", name: "테스트 세럼", brand: "b", price: 12000, ml: 30, perMl: 400, amount: "5%",
      outOfRange: false, level: "pass", found: [], url: "",
    };
    const output = JSON.stringify({ incis: ["나이아신아마이드"], groups: [{ cat: "세럼", form: "나이아신아마이드", known: [row], unknown: [] }], others: [] });
    const { t } = fakeTransport([[
      { type: "start" },
      { type: "tool-input-available", toolCallId: "c1", toolName: "findProducts", input: {}, dynamic: true },
      { type: "tool-output-available", toolCallId: "c1", output, dynamic: true },
      { type: "finish" },
    ] as UIMessageChunk[]]);
    renderSheet(t);
    ask("나이아신 세럼");
    expect(await screen.findByRole("button", { name: /테스트 세럼/ })).toBeInTheDocument();
    expect(screen.getByText("통과")).toBeInTheDocument();
  });
  const toolReply = (toolName: string, output: string): UIMessageChunk[] => [
    { type: "start" },
    { type: "tool-input-available", toolCallId: "c1", toolName, input: {}, dynamic: true },
    { type: "tool-output-available", toolCallId: "c1", output, dynamic: true },
    { type: "finish" },
  ] as UIMessageChunk[];

  it("모양이 틀린 도구 결과는 앱을 죽이지 않고 안내 문장", async () => {
    const { t } = fakeTransport([toolReply("getProduct", JSON.stringify({ product: { id: 3 } }))]);
    renderSheet(t);
    ask("이 제품");
    expect(await screen.findByText(TOOL_BROKEN)).toBeInTheDocument();
  });

  it("그리다 실패한 도구 카드도 안내 문장(오류 경계)", () => {
    const spy = vi.spyOn(console, "error").mockImplementation(() => {});
    const Boom = () => {
      throw new Error("bad shape");
    };
    render(<ToolBoundary><Boom /></ToolBoundary>);
    expect(screen.getByText(TOOL_BROKEN)).toBeInTheDocument();
    spy.mockRestore();
  });

  it("findCategory 의 근거 범위 밖 함량에 * 와 「이 함량 연구 없음」", async () => {
    const row = {
      id: "A1", name: "고함량 세럼", brand: "b", price: 9000, ml: 30, perMl: 300, amount: "20%",
      outOfRange: true, level: "pass", found: [], url: "",
    };
    const { t } = fakeTransport([toolReply("findCategory", JSON.stringify({ cat: "세럼", pass: [row], cut: [], out: [] }))]);
    renderSheet(t);
    ask("세럼");
    expect(await screen.findByText(/20%\*/)).toBeInTheDocument();
    expect(screen.getByText("* 이 함량으로 한 연구 없음")).toBeInTheDocument();
  });

  it("보내기는 내 기준 저장 줄이 빌 때까지 기다린다(서버가 최신 기준을 읽게)", async () => {
    let release!: () => void;
    const flush = vi.fn(() => new Promise<void>((r) => (release = r)));
    const { t, calls } = fakeTransport([askReply]);
    renderSheet(t, undefined, fakeData({ flush }));
    ask("턱에 뭐 났어");
    await waitFor(() => expect(flush).toHaveBeenCalled());
    await new Promise((r) => setTimeout(r, 10));
    expect(calls).toHaveLength(0);
    release();
    await waitFor(() => expect(calls).toHaveLength(1));
  });

  it("도구 결과 제품이 화면 데이터에 있으면 지금 내 기준으로 다시 판정한다", async () => {
    const frag = new Set(["frag"] as const);
    const p = TEST_PRODUCTS.find((x) => judge(x, frag).level === "out")!;
    const row = {
      id: p.id, name: p.displayName, brand: p.brand, price: p.price, ml: null, perMl: null, amount: null,
      outOfRange: false, level: "pass", found: [], url: "",
    };
    const { t } = fakeTransport([toolReply("findCategory", JSON.stringify({ cat: p.cat, pass: [row], cut: [], out: [] }))]);
    renderSheet(t, undefined, fakeData({ rules: new Set(frag) }));
    ask("세럼");
    const card = await screen.findByRole("button", { name: new RegExp(p.displayName.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")) });
    expect(card.textContent).toContain("제외");
    expect(card.textContent).toContain("향료·착향제");
  });

  it("이번 질문에서만 뺀 조건(avoid)은 내 기준이 없어도 카드 판정에 얹고, 머리에 조건을 적는다", async () => {
    const frag = new Set(["frag"] as const);
    const p = TEST_PRODUCTS.find((x) => judge(x, frag).level === "out")!;
    const row = {
      id: p.id, name: p.displayName, brand: p.brand, price: p.price, ml: null, perMl: null, amount: null,
      outOfRange: false, level: "out", found: ["frag"], url: "",
    };
    const output = JSON.stringify({ cat: p.cat, rulesOn: 0, applied: ["향료·착향제·에센셜오일"], avoid: ["frag", "모르는기준"], pass: [], cut: [], out: [row] });
    const { t } = fakeTransport([toolReply("findCategory", output)]);
    // 내 기준은 하나도 안 켰다
    renderSheet(t, undefined, fakeData());
    ask("향료 없는 세럼");
    const card = await screen.findByRole("button", { name: new RegExp(p.displayName.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")) });
    expect(card.textContent).toContain("제외");
    expect(card.textContent).toContain("향료·착향제");
  });

  it("머리 문구: 기준이 없으면 문장으로 알린다(「내 기준 적용」·「홈」이라고 쓰지 않는다)", () => {
    const { t } = fakeTransport([[]]);
    renderSheet(t, undefined, fakeData());
    expect(screen.getByText(/내 기준을 아직 안 정했어요. 안전 규칙만 봐요/)).toBeInTheDocument();
    expect(screen.queryByText(/내 기준 적용|홈 ·/)).toBeNull();
  });
  it("머리 문구: 기준을 켰으면 몇 개로 보는지", () => {
    const { t } = fakeTransport([[]]);
    renderSheet(t, undefined, fakeData({ rules: new Set(["frag"] as const) }));
    expect(screen.getByText(/내 기준 1개로 봐요/)).toBeInTheDocument();
  });

  it("기준 저장을 기다리는 동안 보내기는 바쁨, 그 사이 닫으면 보내지 않는다", async () => {
    let release!: () => void;
    const flush = vi.fn(() => new Promise<void>((r) => (release = r)));
    const { t, calls } = fakeTransport([askReply]);
    const { unmount } = render(
      <AppDataContext.Provider value={fakeData({ flush })}>
        <MemoryRouter>
          <div className="phone">
            <AskSheet context={{}} onClose={() => {}} transport={t} saver={{ save: vi.fn(async () => {}) }} />
          </div>
        </MemoryRouter>
      </AppDataContext.Provider>,
    );
    ask("턱에 뭐 났어");
    expect(screen.getByRole("button", { name: "보내기" })).toBeDisabled();
    unmount();
    release();
    await new Promise((r) => setTimeout(r, 20));
    expect(calls).toHaveLength(0);
  });
});
