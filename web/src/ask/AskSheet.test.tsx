import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { APICallError, type ChatTransport, type UIMessage, type UIMessageChunk } from "ai";
import { AppDataContext } from "../state";
import { judge } from "@core/mod.ts";
import type { AppData } from "../state";
import { fakeData, TEST_PRODUCTS } from "../screens/testkit";
import { AskSheet, forgetAsk, SessionError, STOPPED_TEXT } from "./AskSheet";
import type { AskContext } from "./transport";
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
  ...fixedText("fixed-a", "상태를 고르면 지금 할 일을 알려 드릴게요."),
  { type: "finish" },
];

function renderSheet(t: ChatTransport<UIMessage>, save = vi.fn(async () => {}), data: AppData = fakeData(), context: AskContext = { topic: "nia" }) {
  const r = render(
    <AppDataContext.Provider value={data}>
      <MemoryRouter>
        <div className="phone">
          <AskSheet context={context} onClose={() => {}} transport={t} saver={{ save }} />
        </div>
      </MemoryRouter>
    </AppDataContext.Provider>,
  );
  return Object.assign(save, { unmount: r.unmount });
}

const sugg = () => [...document.querySelectorAll(".sugg button")].map((b) => b.textContent);

function ask(text: string) {
  fireEvent.change(screen.getByLabelText("질문"), { target: { value: text } });
  fireEvent.click(screen.getByRole("button", { name: "보내기" }));
}

const lastUserText = (c: Call) => {
  const m = c.messages.at(-1)!;
  return m.parts.map((p) => (p.type === "text" ? p.text : "")).join("");
};

describe("AskSheet", () => {
  // 시트는 닫았다 열어도 대화를 이어 간다. 시험끼리는 섞이지 않게 지운다
  beforeEach(() => forgetAsk());

  it("예시 질문: 제품 화면에서 열면 그 제품을 두고 묻는 3개(걸리는 것이 없으면 「왜 피하나요」를 빼고 2개)", () => {
    const frag = new Set(["frag"] as const);
    const p = TEST_PRODUCTS.find((x) => judge(x, frag).level === "out")!;
    const { t } = fakeTransport([[]]);
    const a = renderSheet(t, undefined, fakeData({ rules: new Set(frag) }), { productId: p.id });
    expect(sugg()).toEqual([
      "이 제품, 지금 쓰는 것과 같이 써도 돼요?",
      "이 제품에서 걸리는 성분은 왜 피하나요?",
      "같은 성분인데 더 싼 제품이 있나요?",
    ]);
    a.unmount();
    const clean = TEST_PRODUCTS.find((x) => judge(x, new Set()).level === "pass")!;
    renderSheet(t, undefined, fakeData(), { productId: clean.id });
    expect(sugg()).toEqual(["이 제품, 지금 쓰는 것과 같이 써도 돼요?", "같은 성분인데 더 싼 제품이 있나요?"]);
  });

  it("예시 질문: 성분 화면에서 열면 그 성분 이름을 넣은 3개, 누르면 주제 맥락과 함께 보낸다", async () => {
    const { t, calls } = fakeTransport([[{ type: "start" }, { type: "finish" }]]);
    renderSheet(t, undefined, fakeData(), { topic: "vc" });
    expect(sugg()).toEqual([
      "비타민C는 아침에 써도 되나요?",
      "비타민C는 얼마나 들어야 효과가 있나요?",
      "비타민C와 같이 쓰면 안 되는 성분이 있나요?",
    ]);
    fireEvent.click(screen.getByRole("button", { name: "비타민C는 아침에 써도 되나요?" }));
    await waitFor(() => expect(calls).toHaveLength(1));
    expect(calls[0].body).toEqual({ context: { topic: "vc" } });
    expect(lastUserText(calls[0])).toBe("비타민C는 아침에 써도 되나요?");
  });

  it("예시 질문: 받침에 맞춰 조사를 고른다(레티놀은·레티놀과, PDRN은·PDRN과)", () => {
    const { t } = fakeTransport([[]]);
    const a = renderSheet(t, undefined, fakeData(), { topic: "ret" });
    expect(sugg()[0]).toBe("레티놀은 아침에 써도 되나요?");
    expect(sugg()[2]).toBe("레티놀과 같이 쓰면 안 되는 성분이 있나요?");
    a.unmount();
    renderSheet(t, undefined, fakeData(), { topic: "pdrn" });
    expect(sugg()[0]).toBe("PDRN은 아침에 써도 되나요?");
    expect(sugg()[2]).toBe("PDRN과 같이 쓰면 안 되는 성분이 있나요?");
  });

  it("예시 질문: 고민을 골랐으면 그 고민의 질문을 앞에 두고, 고르지 않은 여드름·자국 질문은 빼다", () => {
    const { t } = fakeTransport([[]]);
    const a = renderSheet(t, undefined, fakeData({ concerns: ["dry", "red"] }), {});
    expect(sugg()).toEqual(["건조하고 당길 때 뭐 발라?", "볼이 자주 빨개지는데 뭐 발라?", "칙칙한 피부톤 개선하고 싶어", "PDRN 진짜 효과 있어?"]);
    a.unmount();
    renderSheet(t, undefined, fakeData({ concerns: ["acne"] }), {});
    expect(sugg()).toEqual(["턱에 뭐가 자꾸 나는데 뭐 발라?", "칙칙한 피부톤 개선하고 싶어", "PDRN 진짜 효과 있어?"]);
  });

  it("예시 질문: 그 밖의 화면(없는 주제 포함)에서는 두루 묻는 4개", () => {
    const { t } = fakeTransport([[]]);
    const a = renderSheet(t, undefined, fakeData(), {});
    expect(sugg()).toEqual(["턱에 뭐가 났는데 뭐 발라?", "여드름 자국 지울 수 있어?", "칙칙한 피부톤 개선하고 싶어", "PDRN 진짜 효과 있어?"]);
    a.unmount();
    renderSheet(t, undefined, fakeData(), { topic: "constructor" });
    expect(sugg()).toHaveLength(4);
  });

  it("닫았다 다시 열면 앞 대화가 그대로 보이고 이어서 물을 수 있다. 「새 대화」를 누르면 비운다", async () => {
    const { t, calls } = fakeTransport([
      [{ type: "start" }, ...fixedText("fixed-1", "첫 답이에요."), { type: "finish" }],
      [{ type: "start" }, ...fixedText("fixed-2", "둘째 답이에요."), { type: "finish" }],
    ]);
    const a = renderSheet(t);
    ask("첫 질문");
    await screen.findByText("첫 답이에요.");
    await waitFor(() => expect(screen.getByRole("button", { name: "보내기" })).not.toBeDisabled());
    a.unmount();
    expect(screen.queryByText("첫 답이에요.")).toBeNull();

    const b = renderSheet(t);
    screen.getByText("첫 질문");
    screen.getByText("첫 답이에요.");
    // 대화가 있으면 예시 질문은 보이지 않는다
    expect(sugg()).toHaveLength(0);
    ask("둘째 질문");
    await screen.findByText("둘째 답이에요.");
    // 서버에는 앞 대화까지 같이 간다
    expect(calls[1].messages.filter((m) => m.role === "user")).toHaveLength(2);

    fireEvent.click(screen.getByRole("button", { name: "새 대화" }));
    await waitFor(() => expect(screen.queryByText("첫 질문")).toBeNull());
    expect(sugg().length).toBeGreaterThan(0);
    b.unmount();
    renderSheet(t);
    expect(screen.queryByText("첫 질문")).toBeNull();
  });

  it("답을 받는 중에 닫은 질문은 남기지 않는다", async () => {
    let release!: () => void;
    const flush = vi.fn(() => new Promise<void>((r) => (release = r)));
    const { t } = fakeTransport([askReply]);
    const a = renderSheet(t, undefined, fakeData({ flush }));
    ask("보내다 만 질문");
    a.unmount();
    release();
    renderSheet(t);
    expect(screen.queryByText("보내다 만 질문")).toBeNull();
  });

  it("첫 말과 입력 칸 안내", () => {
    const { t } = fakeTransport([[]]);
    renderSheet(t);
    screen.getByText("성분, 제품, 트러블 무엇이든 물어보세요. 성분 효과를 말할 때는 출처를 달아요.");
    expect(screen.getByLabelText("질문").getAttribute("placeholder")).toBe("궁금한 걸 물어보세요");
  });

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
    expect(screen.queryByText("근거 확인중")).toBeNull();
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
    expect(await screen.findByRole("alert")).toHaveTextContent("대화가 길어졌어요. 새 대화를 눌러 이어서 물어봐 주세요.");
    expect(screen.queryByRole("button", { name: "다시 보내기" })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "새 대화" }));
    await waitFor(() => expect(screen.queryByText("아주 긴 질문")).toBeNull());
    expect(screen.queryByRole("alert")).toBeNull();
    expect(screen.getByRole("button", { name: "나이아신아마이드는 아침에 써도 되나요?" })).toBeInTheDocument();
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

  it("도구 결과 제품이 화면 데이터에 있으면 지금 내 기준으로 다시 확인한다", async () => {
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

  it("이번 질문에서만 뺀 조건(avoid)은 내 기준이 없어도 카드 결과에 얹고, 머리에 조건을 적는다", async () => {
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

  it("머리 문구: 고민도 피하는 것도 없으면 문장으로 알린다(「내 기준 적용」·「홈」이라고 쓰지 않는다)", () => {
    const { t } = fakeTransport([[]]);
    renderSheet(t, undefined, fakeData(), {});
    expect(document.querySelector(".ctx")!.textContent).toBe("내 피부를 아직 안 정했어요. 안전 규칙만 확인해요");
    expect(screen.queryByText(/내 기준 적용|홈 ·/)).toBeNull();
  });
  it("머리 문구: 고른 고민과 피하는 것이 몇 개인지, 제품 화면이면 그 제품 이름도", () => {
    const { t } = fakeTransport([[]]);
    const p = TEST_PRODUCTS[0];
    const a = renderSheet(t, undefined, fakeData({ rules: new Set(["frag"] as const), concerns: ["acne", "dry"] }), { productId: p.id });
    expect(document.querySelector(".ctx")!.textContent).toBe(`${p.displayName} 보는 중 · 내 고민 2개, 피하는 것 1개로 확인해요`);
    a.unmount();
    renderSheet(t, undefined, fakeData({ rules: new Set(["frag"] as const) }));
    expect(document.querySelector(".ctx")!.textContent).toBe("나이아신아마이드 보는 중 · 피하는 것 1개로 확인해요");
  });

  it("기준 저장을 기다리는 동안은 바쁨(보내기 자리에 「중단」), 그 사이 닫으면 보내지 않는다", async () => {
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
    screen.getByRole("button", { name: "중단" });
    expect(screen.queryByRole("button", { name: "보내기" })).toBeNull();
    unmount();
    release();
    await new Promise((r) => setTimeout(r, 20));
    expect(calls).toHaveLength(0);
  });
});

/** 중단할 수 있는 응답: 첫 요청은 청크를 보낸 채 멈춰 있고(abortSignal 이 오면 끊긴다), 그다음부터는 바로 끝난다 */
function hangingTransport(first: UIMessageChunk[], then: UIMessageChunk[]) {
  const calls: Call[] = [];
  const t: ChatTransport<UIMessage> = {
    async sendMessages({ messages, body, abortSignal }) {
      calls.push({ messages: structuredClone(messages), body });
      const hang = calls.length === 1;
      return new ReadableStream<UIMessageChunk>({
        start(c) {
          (hang ? first : then).forEach((x) => c.enqueue(x));
          if (!hang) return c.close();
          abortSignal?.addEventListener("abort", () => c.error(new DOMException("aborted", "AbortError")));
        },
      });
    },
    async reconnectToStream() {
      return null;
    },
  };
  return { t, calls };
}
const answer = (id: string, text: string): UIMessageChunk[] => [{ type: "start" }, ...fixedText(id, text), { type: "finish" }];

describe("AskSheet 중단", () => {
  beforeEach(() => forgetAsk());

  it("답을 기다리는 동안 「중단」이 보내기 자리에 있고, 누르면 확인 전 초안은 사라지고 다음 질문이 간다", async () => {
    const { t, calls } = hangingTransport([{ type: "start" }, ...draftText("d1", "확인 전 초안")], answer("f2", "두 번째 답"));
    renderSheet(t);
    ask("첫 질문");
    await screen.findByText("확인 전 초안");
    expect(screen.queryByRole("button", { name: "보내기" })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "중단" }));
    await screen.findByText(STOPPED_TEXT);
    expect(screen.queryByText("확인 전 초안")).toBeNull();
    expect(screen.queryByText(UNCONFIRMED_TEXT)).toBeNull();
    expect(screen.getByRole("button", { name: "보내기" })).toBeEnabled();
    ask("다음 질문");
    await screen.findByText("두 번째 답");
    expect(screen.queryByText(STOPPED_TEXT)).toBeNull();
    expect(lastUserText(calls[1])).toBe("다음 질문");
    expect(JSON.stringify(calls[1].messages)).not.toContain("확인 전 초안");
  });

  it("내 기준을 저장하는 동안 중단하면 보내지 않고 질문을 입력 칸에 되돌려 둔다", async () => {
    let release = () => {};
    const flush = () => new Promise<void>((r) => { release = r; });
    const { t, calls } = fakeTransport([answer("f1", "답")]);
    renderSheet(t, undefined, fakeData({ flush }));
    ask("보내기 전 질문");
    fireEvent.click(screen.getByRole("button", { name: "중단" }));
    release();
    await new Promise((r) => setTimeout(r, 20));
    expect(calls).toHaveLength(0);
    expect(screen.getByLabelText("질문")).toHaveValue("보내기 전 질문");
    expect(screen.getByRole("button", { name: "보내기" })).toBeEnabled();
  });
});

describe("첫 화면: 최근 대화 복원", () => {
  beforeEach(() => forgetAsk());

  const saved: UIMessage[] = [
    { id: "u1", role: "user", parts: [{ type: "text", text: "지난 질문" }] },
    {
      id: "a1",
      role: "assistant",
      parts: [
        { type: "text", text: "지난 답", providerMetadata: { seongbun: { id: "s1", kind: "fixed" } } },
        { type: "data-tone", id: "tone-1", data: { type: "tone", id: "tone-1", data: { options: ["기미", "여드름 자국"] } } },
      ],
    } as UIMessage,
  ];
  type Latest = NonNullable<Parameters<typeof AskSheet>[0]["loadLatest"]>;
  function renderPage(loadLatest: Latest, t: ChatTransport<UIMessage>, page = true) {
    return render(
      <AppDataContext.Provider value={fakeData()}>
        <MemoryRouter>
          <div className="phone">
            <AskSheet page={page} context={{}} onClose={() => {}} transport={t} loadLatest={loadLatest} />
          </div>
        </MemoryRouter>
      </AppDataContext.Provider>,
    );
  }
  const resumed = (save = vi.fn(async () => {})) => vi.fn(async () => ({ messages: saved, store: { save } }));

  it("지난 대화와 선택지를 보이고, 이어 물으면 같은 저장소에 저장한다", async () => {
    const save = vi.fn(async () => {});
    const { t, calls } = fakeTransport([answer("f2", "새 답")]);
    renderPage(resumed(save), t);
    await screen.findByText("지난 답");
    screen.getByText("지난 질문");
    expect(screen.getByRole("button", { name: "기미" })).toBeEnabled();
    ask("이어서");
    await screen.findByText("새 답");
    expect(calls[0].messages.map((m) => m.id).slice(0, 2)).toEqual(["u1", "a1"]);
    await waitFor(() => expect(save).toHaveBeenCalled());
  });

  it("「새 대화」로 비우고, 화면을 다시 열어도 지난 대화를 되살리지 않는다", async () => {
    const load = resumed();
    const { t } = fakeTransport([[]]);
    const a = renderPage(load, t);
    await screen.findByText("지난 답");
    fireEvent.click(screen.getByRole("button", { name: "새 대화" }));
    expect(screen.queryByText("지난 답")).toBeNull();
    a.unmount();
    renderPage(load, t);
    await new Promise((r) => setTimeout(r, 20));
    expect(screen.queryByText("지난 답")).toBeNull();
    expect(load).toHaveBeenCalledTimes(1);
  });

  it("읽기에 실패하면 조용히 빈 대화이고 새 질문은 간다", async () => {
    const { t } = fakeTransport([answer("f1", "답")]);
    renderPage(vi.fn(async () => Promise.reject(new Error("x"))), t);
    await new Promise((r) => setTimeout(r, 20));
    expect(screen.queryByRole("alert")).toBeNull();
    ask("질문");
    await screen.findByText("답");
  });

  it("읽는 사이에 먼저 물었으면 늦게 온 지난 대화로 덮지 않는다", async () => {
    let give = () => {};
    const load = vi.fn(() => new Promise<Awaited<ReturnType<Latest>>>((r) => { give = () => r({ messages: saved, store: { save: async () => {} } }); }));
    const { t } = fakeTransport([answer("f1", "새 답")]);
    renderPage(load, t);
    ask("먼저 물음");
    await screen.findByText("새 답");
    give();
    await new Promise((r) => setTimeout(r, 20));
    expect(screen.queryByText("지난 답")).toBeNull();
    screen.getByText("먼저 물음");
  });

  it("시트(첫 화면이 아닌 곳)에서는 읽지 않는다", () => {
    const load = resumed();
    const { t } = fakeTransport([[]]);
    renderPage(load, t, false);
    expect(load).not.toHaveBeenCalled();
  });
});
