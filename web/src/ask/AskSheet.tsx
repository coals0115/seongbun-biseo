// 물어보기 시트 (프로토타입 openAsk). 계획 3 chat 함수와 useChat 으로 대화한다.
// 지금 보는 화면(제품 id·주제 id)을 context 로 보내고, 근거 검사 약속(ground.ts)대로 글을 보인다
import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { useChat } from "@ai-sdk/react";
import type { ChatTransport, UIMessage } from "ai";
import { Link } from "react-router-dom";
import { judge, TOPIC } from "@core/mod.ts";
import { Sheet } from "../components/layout";
import { conversationStore, loadLatestConversation, type ConversationSaver, type ResumedConversation } from "../data/conversations";
import { ensureSession } from "../lib/session";
import { supabase } from "../lib/supabase";
import { useAppData, useProductMap } from "../state";
import { dataOf, sealOf, visibleText } from "./ground";
import { HowFound, type Progress } from "./HowFound";
import { AskPart, CarePart, suggestions, TextBubble, ToolPart, type AskData, type CareData } from "./parts";
import { TonePart, type ToneData } from "./tone";
import { forStorage, makeTransport, type AskContext } from "./transport";

const SUPABASE_URL = (import.meta.env.VITE_SUPABASE_URL as string | undefined) ?? "http://127.0.0.1:54321";
export const CHAT_URL = (import.meta.env.VITE_CHAT_URL as string | undefined) || `${SUPABASE_URL}/functions/v1/chat`;

/** 익명 로그인(세션 준비)이 실패했다. 요청은 나가지 않았다 */
export class SessionError extends Error {
  constructor(cause: unknown) {
    super("세션을 준비하지 못했다", { cause });
    this.name = "SessionError";
  }
}

async function token(): Promise<string> {
  try {
    return (await ensureSession()).accessToken;
  } catch (e) {
    throw new SessionError(e);
  }
}

function defaultTransport(): ChatTransport<UIMessage> {
  return makeTransport(token, CHAT_URL, {
    apikey: import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined,
  });
}

export const STOPPED_TEXT = "답을 중단했어요.";
export const TOO_LONG_TEXT = "대화가 길어졌어요. 새 대화를 눌러 이어서 물어봐 주세요.";
export const SEND_FAIL_TEXT = "질문을 보내지 못했어요. 새로고침한 뒤 다시 보내 주세요.";
export const LIMIT_10MIN_TEXT = "질문이 많아서 잠깐 쉬어 가요. 10분쯤 뒤에 다시 물어봐 주세요.";
export const LIMIT_DAY_TEXT = "오늘 물어볼 수 있는 횟수를 다 썼어요. 내일 다시 물어봐 주세요.";

/**
 * 오류를 사용자 문장으로. 함수 오류 글(JSON { error })은 화면에 그대로 쓰지 않는다: 「POST 만 받아요」,
 * 「messages 배열이 필요해요」 같은 개발자 말이 섞여 있다. 상태 코드(와 서버가 붙인 code)로 사용자가 할 수 있는 일을 말하고,
 * 서버 글은 콘솔에만 남긴다
 */
export function errorText(e: Error): string {
  const { statusCode, responseBody } = e as { statusCode?: number; responseBody?: string };
  if (e.name === "SessionError") return "연결을 준비하지 못했어요. 다시 보내 주세요.";
  if (typeof statusCode !== "number") return "연결이 끊겼어요. 인터넷 연결을 확인하고 다시 보내 주세요.";
  let code = "";
  let serverText = responseBody ?? "";
  try {
    const j = JSON.parse(responseBody ?? "");
    if (typeof j?.code === "string") code = j.code;
    if (typeof j?.error === "string") serverText = j.error;
  } catch {
    // JSON 이 아니면 받은 글 그대로 콘솔에 남긴다
  }
  console.warn("[성분 비서] 물어보기 오류:", statusCode, serverText.slice(0, 200));
  if (statusCode === 413) return TOO_LONG_TEXT;
  if (statusCode === 401 || statusCode === 403) return "연결이 끊겼어요. 새로고침한 뒤 다시 보내 주세요.";
  if (statusCode === 429) return code === "limit_day" ? LIMIT_DAY_TEXT : LIMIT_10MIN_TEXT;
  // 400·405(요청 모양이 틀림: 옛 화면 파일일 때)와 500(서버 설정)은 다시 보내도 같아서 새로고침을 권한다
  if (statusCode < 500 || statusCode === 500) return SEND_FAIL_TEXT;
  return "답을 받지 못했어요. 잠시 뒤 다시 보내 주세요.";
}

/**
 * 이번 방문 동안 이어 가는 대화. 시트는 닫으면 화면에서 사라지므로(AskHost), 답을 다 받은 대화를 여기에 남겨 두고
 * 다시 열 때 그대로 보인다. 새로고침하면 비고, 「새 대화」를 누르면 지운다
 */
interface Kept {
  messages: UIMessage[];
  /** 질문 차례마다 모은 「이 결과를 어떻게 찾았나」 */
  progress: Map<number, Progress[]>;
  turn: number;
  /** 같은 대화 행에 이어서 저장한다 */
  store: ConversationSaver | null;
}
let kept: Kept | null = null;
/** 이번 방문에 「새 대화」를 눌렀으면 저장해 둔 지난 대화를 되살리지 않는다 */
let cleared = false;
/** 남겨 둔 대화를 지운다(시험용) */
export function forgetAsk(): void {
  kept = null;
  cleared = false;
}

export interface AskSheetProps {
  context: AskContext;
  /** 열자마자 보낼 질문(검색 화면의 「이대로 물어보기」) */
  initialText?: string;
  onClose: () => void;
  transport?: ChatTransport<UIMessage>;
  saver?: ConversationSaver;
  /** 첫 화면: 시트가 아니라 화면 전체가 채팅이다 */
  page?: boolean;
  /** 첫 화면을 열 때 가장 최근 대화를 읽는다 */
  loadLatest?: () => Promise<ResumedConversation | null>;
}

export function AskSheet({ context, initialText, onClose, transport, saver, page, loadLatest = loadLatestConversation }: AskSheetProps) {
  const map = useProductMap();
  const { flush, rules, concerns } = useAppData();
  const t = useMemo(() => transport ?? defaultTransport(), [transport]);
  // 닫았다 다시 연 대화는 앞에서 쓰던 저장소를 이어 쓴다. 「새 대화」를 누르면 저장소도 새로 만든다(대화 행이 새로 생긴다)
  const [first] = useState(() => kept);
  const [chatNo, setChatNo] = useState(0);
  // 저장해 둔 지난 대화를 읽어 왔으면 그 대화 행에 이어서 저장한다
  const [resumed, setResumed] = useState<ConversationSaver | null>(null);
  const store = useMemo(
    () => saver ?? (chatNo === 0 ? resumed ?? first?.store : null) ?? conversationStore(),
    [saver, chatNo, first, resumed],
  );
  const storeRef = useRef(store);
  storeRef.current = store;
  const ctxRef = useRef(context);
  ctxRef.current = context;
  // data-progress 는 메시지에 안 남는다. 질문 차례(몇 번째 user 글인가)마다 모은다
  const progress = useRef(first?.progress ?? new Map<number, Progress[]>());
  const turn = useRef(first?.turn ?? 0);
  const [, bump] = useState(0);
  const [saveFailed, setSaveFailed] = useState(false);
  const [stopped, setStopped] = useState(false);

  const { messages, sendMessage, regenerate, setMessages, clearError, stop, status, error } = useChat({
    transport: t,
    messages: first?.messages,
    onData: (part) => {
      if (part.type !== "data-progress") return;
      const d = (part.data as { data?: Progress } | undefined)?.data;
      if (!d) return;
      const list = progress.current.get(turn.current) ?? [];
      progress.current.set(turn.current, [...list, d]);
      bump((n) => n + 1);
    },
    onFinish: ({ messages: all, isAbort, isDisconnect, isError }) => {
      if (isAbort) {
        // 끊긴 답은 확정된 글이 있을 때만 남긴다(검사 전 초안은 버린다)
        const tail = all.at(-1);
        if (tail?.role === "assistant") {
          const k = forStorage(tail);
          setMessages(k?.parts.some((p) => sealOf(p)) ? [...all.slice(0, -1), k] : all.slice(0, -1));
        }
        setStopped(true);
        return;
      }
      if (isDisconnect || isError) return;
      // 숨긴 초안·검사 중 글은 빼고 저장한다
      const keep = all.map(forStorage).filter((m): m is UIMessage => m !== null);
      storeRef.current.save(keep).then(() => setSaveFailed(false), () => setSaveFailed(true));
    },
  });

  // 기준 저장을 기다리는 동안에도 바쁨으로 본다(두 번 보내기 막기)
  const [flushing, setFlushing] = useState(false);
  const busy = flushing || status === "submitted" || status === "streaming";
  const alive = useRef(true);
  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
    };
  }, []);
  // 기준 저장을 기다리는 동안 중단하면 번호가 바뀌어 보내지 않는다
  const queued = useRef({ no: 0, text: "" });
  const send = useCallback((text: string) => {
    const v = text.trim();
    if (!v) return;
    const no = queued.current.no + 1;
    queued.current = { no, text: v };
    setStopped(false);
    turn.current += 1;
    progress.current.set(turn.current, []);
    setFlushing(true);
    // 서버는 profiles 에서 내 기준을 읽는다. 방금 바꾼 기준이 저장된 뒤에 보낸다(저장 실패여도 보낸다).
    // 기다리는 사이 시트를 닫았으면 보내지 않는다
    void flush().catch(() => {}).then(() => {
      if (!alive.current || queued.current.no !== no) return;
      setFlushing(false);
      void sendMessage({ text: v }, { body: { context: ctxRef.current } });
    });
  }, [sendMessage, flush]);

  const retry = async () => {
    if (!error) return;
    if ((error as { statusCode?: number }).statusCode === 401 && !transport) {
      await supabase.auth.refreshSession().catch(() => {});
    }
    setStopped(false);
    progress.current.set(turn.current, []);
    await flush().catch(() => {});
    void regenerate({ body: { context: ctxRef.current } });
  };

  // 답을 다 받은 대화만 남긴다. 답을 받는 중에 닫으면 그 질문은 남기지 않는다(끊긴 답을 다시 보이지 않게)
  useEffect(() => {
    if (status !== "ready" || error) return;
    kept = messages.length ? { messages, progress: progress.current, turn: turn.current, store: saver ? null : store } : null;
  }, [messages, status, error, store, saver]);

  const newChat = () => {
    clearError();
    setMessages([]);
    progress.current = new Map();
    turn.current = 0;
    kept = null;
    cleared = true;
    setStopped(false);
    setSaveFailed(false);
    setChatNo((n) => n + 1);
  };
  const tooLong = (error as { statusCode?: number } | undefined)?.statusCode === 413;

  // 첫 화면은 가장 최근 대화를 읽어 보여 준다. 실패하면 조용히 빈 대화, 읽는 사이에 먼저 물었으면 덮지 않는다
  useEffect(() => {
    if (!page || first || cleared) return;
    let on = true;
    loadLatest().then((r) => {
      if (!on || !r || turn.current !== 0) return;
      turn.current = r.messages.filter((m) => m.role === "user").length;
      setResumed(r.store);
      setMessages(r.messages);
    }).catch((e) => console.warn("[성분 비서] 지난 대화를 읽지 못했다:", e));
    return () => {
      on = false;
    };
  }, []);

  const sentInitial = useRef(false);
  useEffect(() => {
    if (initialText && !sentInitial.current) {
      sentInitial.current = true;
      send(initialText);
    }
  }, [initialText, send]);

  const end = useRef<HTMLDivElement>(null);
  useEffect(() => {
    end.current?.scrollIntoView?.({ block: "end" });
  }, [messages, status, error]);

  const [input, setInput] = useState("");
  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (busy) return;
    send(input);
    setInput("");
  };

  const halt = () => {
    if (!flushing) return void stop();
    // 아직 보내기 전이면 질문을 입력 칸에 돌려 둔다
    queued.current.no += 1;
    turn.current -= 1;
    setFlushing(false);
    setInput((v) => v || queued.current.text);
  };

  // 어느 화면에서 열었는지는 제품·성분을 볼 때만 적는다(검색 탭에서 열어도 「홈」이라고 나왔다)
  const ctxLabel = context.productId
    ? `${map.get(context.productId)?.displayName ?? "제품"} 보는 중`
    : context.topic && Object.hasOwn(TOPIC, context.topic)
    ? `${TOPIC[context.topic].name} 보는 중`
    : "";
  // 내 기준으로 켠 것(피하고 싶은 것·더 골라서 피하기·내가 고른 성분)이 하나도 없으면 서버는 안전 규칙만 본다
  const mine = [concerns.length ? `내 고민 ${concerns.length}개` : "", rules.size ? `피하는 것 ${rules.size}개` : ""].filter(Boolean);
  const rulesLabel = mine.length ? `${mine.join(", ")}로 확인해요` : "내 피부를 아직 안 정했어요. 안전 규칙만 확인해요";
  const shownProduct = context.productId ? map.get(context.productId) : undefined;
  const flagged = shownProduct ? judge(shownProduct, rules).level !== "pass" : false;

  const lastAssistant = messages.findLastIndex((m) => m.role === "assistant");
  let userCount = 0;
  const last = messages.at(-1);
  const waiting = busy && (last?.role !== "assistant" || visibleText(last).length === 0);

  const composer = (
    <form className="composer" onSubmit={submit}>
      <input
        aria-label="질문"
        placeholder="궁금한 걸 물어보세요"
        autoComplete="off"
        value={input}
        onChange={(e) => setInput(e.target.value)}
      />
      {/* key 를 달리해야 「중단」을 누른 클릭이 바뀐 보내기 버튼의 전송으로 이어지지 않는다 */}
      {busy
        ? <button key="stop" type="button" className="stop" onClick={halt}>중단</button>
        : <button key="send" type="submit">보내기</button>}
    </form>
  );
  const body = (
    <>
      <div className="ask-top">
        <span className="ctx">{[ctxLabel, rulesLabel].filter(Boolean).join(" · ")}</span>
        {/* 첫 화면에서 고민별 제품(예전 홈)으로 가는 길 */}
        {page ? <Link to="/concern" className="ask-new">고민별 제품</Link> : null}
        {/* 닫았다 열어도 대화가 이어지므로, 처음부터 다시 묻는 길을 늘 둔다 */}
        {messages.length && !tooLong ? <button type="button" className="ask-new" disabled={busy} onClick={newChat}>새 대화</button> : null}
      </div>
      <div className="msg bot">
        <p>성분, 제품, 트러블 무엇이든 물어보세요. 성분 효과를 말할 때는 출처를 달아요.</p>
      </div>
      {messages.length === 0
        ? (
          <div className="sugg">
            {suggestions(context, flagged, concerns).map((q) => <button key={q} type="button" onClick={() => send(q)}>{q}</button>)}
          </div>
        )
        : null}
      {messages.map((m, i) => {
        if (m.role === "user") {
          userCount += 1;
          return visibleText(m).map((x) => <div key={x.id} className="msg me">{x.text}</div>);
        }
        if (m.role !== "assistant") return null;
        const live = i === lastAssistant && i === messages.length - 1;
        // 스트림이 끝난 답(오류·중단 포함)은 ground 를 못 받은 초안을 숨긴다(final)
        const done = !(busy && live);
        const texts = visibleText(m, { final: done });
        const shown = new Map(texts.map((x) => [x.id, x]));
        const unconfirmed = texts.find((x) => x.id === `${m.id}-unconfirmed`);
        const drawn = new Set<string>();
        return (
          <div key={m.id} className="answer">
            {m.parts.map((p, j) => {
              const seal = sealOf(p);
              if (seal) {
                const x = shown.get(seal.id);
                if (!x || drawn.has(seal.id)) return null;
                drawn.add(seal.id);
                return <TextBubble key={j} t={x} />;
              }
              const a = dataOf<AskData>(p, "ask");
              if (a) return <AskPart key={j} d={a} disabled={!live || busy} onPick={send} />;
              const c = dataOf<CareData>(p, "care");
              if (c) return <CarePart key={j} d={c} onOpen={onClose} />;
              if (p.type === "dynamic-tool" || p.type.startsWith("tool-")) {
                const tp = p as { toolName?: string; type: string; state?: string; output?: unknown };
                if (tp.state !== "output-available") return null;
                return <ToolPart key={j} name={tp.toolName ?? tp.type.slice(5)} output={tp.output} onOpen={onClose} />;
              }
              return null;
            })}
            {unconfirmed ? <TextBubble t={unconfirmed} /> : null}
            {/* 선택지·근거·제품은 답 글 아래에 둔다(서버는 글보다 먼저 보낸다) */}
            {m.parts.map((p, j) => {
              const d = dataOf<ToneData>(p, "tone");
              return d ? <TonePart key={`tone-${j}`} d={d} disabled={!live || busy} onPick={send} /> : null;
            })}
            {done ? <HowFound progress={progress.current.get(userCount) ?? []} message={m} /> : null}
          </div>
        );
      })}
      {waiting && !error ? <div className="typing">근거 찾는 중…</div> : null}
      {stopped && !busy ? <p className="note" role="status">{STOPPED_TEXT}</p> : null}
      {error
        ? (
          <div className="ask-err">
            <p className="live" role="alert">{errorText(error)}</p>
            <div className="pick">
              {tooLong
                ? <button type="button" onClick={newChat}>새 대화</button>
                : <button type="button" onClick={() => void retry()}>다시 보내기</button>}
            </div>
          </div>
        )
        : null}
      {saveFailed ? <p className="note">대화를 저장하지 못했어요. 다음 답을 받으면 다시 저장할게요.</p> : null}
      <div ref={end} />
    </>
  );
  if (page) {
    return (
      <>
        <main className="screen chat-page">{body}</main>
        {composer}
      </>
    );
  }
  return (
    <Sheet title="물어보기" onClose={onClose} footer={composer}>
      {body}
    </Sheet>
  );
}
