// 물어보기 시트 (프로토타입 openAsk). 계획 3 chat 함수와 useChat 으로 대화한다.
// 지금 보는 화면(제품 id·주제 id)을 context 로 보내고, 근거 검사 약속(ground.ts)대로 글을 보인다
import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { useChat } from "@ai-sdk/react";
import type { ChatTransport, UIMessage } from "ai";
import { TOPIC } from "@core/mod.ts";
import { Sheet } from "../components/layout";
import { conversationStore, type ConversationSaver } from "../data/conversations";
import { ensureSession } from "../lib/session";
import { supabase } from "../lib/supabase";
import { useProductMap } from "../state";
import { dataOf, sealOf, visibleText } from "./ground";
import { HowFound, type Progress } from "./HowFound";
import { AskPart, CarePart, TextBubble, ToolPart, type AskData, type CareData } from "./parts";
import { forStorage, makeTransport, type AskContext } from "./transport";

export const CHAT_URL = (import.meta.env.VITE_CHAT_URL as string | undefined) ??
  "http://127.0.0.1:54321/functions/v1/chat";

function defaultTransport(): ChatTransport<UIMessage> {
  return makeTransport(async () => (await ensureSession()).accessToken, CHAT_URL, {
    apikey: import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined,
  });
}

/** 오류를 사용자 문장으로. 함수 오류 글(JSON { error })이 있으면 그 글 */
export function errorText(e: Error): string {
  const { statusCode, responseBody } = e as { statusCode?: number; responseBody?: string };
  if (statusCode === 401 || statusCode === 403) return "로그인 정보를 확인하지 못했어요. 다시 보내 주세요.";
  if (typeof statusCode === "number") {
    try {
      const j = JSON.parse(responseBody ?? "");
      if (typeof j?.error === "string" && j.error) return j.error;
    } catch {
      // JSON 이 아니면 아래 일반 문장
    }
    return "답을 받지 못했어요. 잠시 뒤 다시 보내 주세요.";
  }
  return "연결이 끊겼어요. 인터넷 연결을 확인하고 다시 보내 주세요.";
}

/** 화면마다 추천 질문(프로토타입 suggestions 중 실제 함수로 답할 수 있는 것) */
function suggestions(ctx: AskContext): string[] {
  if (ctx.productId) return ["이거 왜 걸렸어?", "내 화장대 제품이랑 같이 써도 돼?"];
  if (ctx.topic) return ctx.topic === "pdrn" ? ["바르는 PDRN은 진짜 효과 없어?", "그중 2만 원 이하로 통과한 거?"] : ["그중 2만 원 이하로 통과한 거?"];
  return ["턱에 뭐 났어 ㅠ 뭐 발라?", "여드름 자국 지울 수 있어?", "하얘지고 싶어", "PDRN 진짜 효과 있어?"];
}

export interface AskSheetProps {
  context: AskContext;
  /** 열자마자 보낼 질문(검색 화면의 「물어보기로 질문하기」) */
  initialText?: string;
  onClose: () => void;
  transport?: ChatTransport<UIMessage>;
  saver?: ConversationSaver;
}

export function AskSheet({ context, initialText, onClose, transport, saver }: AskSheetProps) {
  const map = useProductMap();
  const t = useMemo(() => transport ?? defaultTransport(), [transport]);
  const store = useMemo(() => saver ?? conversationStore(), [saver]);
  const ctxRef = useRef(context);
  ctxRef.current = context;
  // data-progress 는 메시지에 안 남는다. 질문 차례(몇 번째 user 글인가)마다 모은다
  const progress = useRef(new Map<number, Progress[]>());
  const turn = useRef(0);
  const [, bump] = useState(0);
  const [saveFailed, setSaveFailed] = useState(false);

  const { messages, sendMessage, regenerate, status, error } = useChat({
    transport: t,
    onData: (part) => {
      if (part.type !== "data-progress") return;
      const d = (part.data as { data?: Progress } | undefined)?.data;
      if (!d) return;
      const list = progress.current.get(turn.current) ?? [];
      progress.current.set(turn.current, [...list, d]);
      bump((n) => n + 1);
    },
    onFinish: ({ messages: all, isAbort, isDisconnect, isError }) => {
      if (isAbort || isDisconnect || isError) return;
      // 숨긴 초안·검사 중 글은 빼고 저장한다
      const keep = all.map(forStorage).filter((m): m is UIMessage => m !== null);
      store.save(keep).then(() => setSaveFailed(false), () => setSaveFailed(true));
    },
  });

  const busy = status === "submitted" || status === "streaming";
  const send = useCallback((text: string) => {
    const v = text.trim();
    if (!v) return;
    turn.current += 1;
    progress.current.set(turn.current, []);
    void sendMessage({ text: v }, { body: { context: ctxRef.current } });
  }, [sendMessage]);

  const retry = async () => {
    if (!error) return;
    if ((error as { statusCode?: number }).statusCode === 401 && !transport) {
      await supabase.auth.refreshSession().catch(() => {});
    }
    progress.current.set(turn.current, []);
    void regenerate({ body: { context: ctxRef.current } });
  };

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

  const ctxLabel = context.productId
    ? `${map.get(context.productId)?.displayName ?? "제품"} 보는 중`
    : context.topic && Object.hasOwn(TOPIC, context.topic)
    ? `${TOPIC[context.topic].name} 보는 중`
    : "홈";

  const lastAssistant = messages.findLastIndex((m) => m.role === "assistant");
  let userCount = 0;
  const last = messages.at(-1);
  const waiting = busy && (last?.role !== "assistant" || visibleText(last).length === 0);

  return (
    <Sheet
      title="물어보기"
      onClose={onClose}
      footer={
        <form className="composer" onSubmit={submit}>
          <input
            aria-label="질문"
            placeholder="이 화면에 대해 물어보세요"
            autoComplete="off"
            value={input}
            onChange={(e) => setInput(e.target.value)}
          />
          <button type="submit" disabled={busy}>보내기</button>
        </form>
      }
    >
      <span className="ctx">{ctxLabel} · 내 기준 적용</span>
      <div className="msg bot">
        <p>지금 보는 화면과 내 기준을 알고 있어요.</p>
      </div>
      {messages.length === 0
        ? (
          <div className="sugg">
            {suggestions(context).map((q) => <button key={q} type="button" onClick={() => send(q)}>{q}</button>)}
          </div>
        )
        : null}
      {messages.map((m, i) => {
        if (m.role === "user") {
          userCount += 1;
          return visibleText(m).map((x) => <div key={x.id} className="msg me">{x.text}</div>);
        }
        if (m.role !== "assistant") return null;
        const shown = new Map(visibleText(m).map((x) => [x.id, x]));
        const drawn = new Set<string>();
        const live = i === lastAssistant && i === messages.length - 1;
        const done = !(busy && live);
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
            {done ? <HowFound progress={progress.current.get(userCount) ?? []} message={m} /> : null}
          </div>
        );
      })}
      {waiting && !error ? <div className="typing">근거 찾는 중…</div> : null}
      {error
        ? (
          <div className="ask-err">
            <p className="live" role="alert">{errorText(error)}</p>
            <div className="pick">
              <button type="button" onClick={() => void retry()}>다시 보내기</button>
            </div>
          </div>
        )
        : null}
      {saveFailed ? <p className="note">대화를 저장하지 못했어요. 다음 답이 끝나면 다시 저장해요.</p> : null}
      <div ref={end} />
    </Sheet>
  );
}
