// chat 함수로 보내는 transport. 함수 계약(계획 3 graph.ts 맨 위 주석 8번):
// 요청 { messages, context }. 마지막은 user. 함수가 기록을 다시 거르지만(sanitizeHistory) 글 파트의
// providerMetadata.seongbun 과 그 글의 data-ground 가 있어야 assistant 글을 남긴다. 그래서 받은 파트를
// 고치지 않고, 숨긴 초안·도구·다른 data 파트만 빼서 보낸다. 413(40개·200KB)을 넘지 않게 앞쪽부터 줄인다
import { DefaultChatTransport, type UIMessage } from "ai";
import { confirmedIds, dataOf, sealOf, type GroundData } from "./ground";

/** 함수 한도(handler.ts MAX_MESSAGES·MAX_BODY_BYTES)보다 조금 작게 */
export const MAX_MESSAGES = 40;
export const MAX_BYTES = 190 * 1024;

export interface AskContext {
  productId?: string;
  topic?: string;
}

type Part = UIMessage["parts"][number];

const isToolPart = (p: Part) => p.type === "dynamic-tool" || p.type.startsWith("tool-");

/**
 * 한 메시지에서 남길 파트. user 는 글만. assistant 는 확정된 글과 그 글의 data-ground 만
 * (extra 가 참이면 화면을 다시 그릴 data-ask·data-care·data-tone·도구 파트도). 남길 글이 없으면 null
 */
function keepParts(m: UIMessage, extra: boolean): UIMessage | null {
  if (m.role === "user") {
    const parts = m.parts.filter((p) => p.type === "text");
    return parts.length ? { id: m.id, role: "user", parts } : null;
  }
  if (m.role !== "assistant") return null;
  const ok = confirmedIds(m);
  const parts = m.parts.filter((p) => {
    const seal = sealOf(p);
    if (seal) return ok.has(seal.id);
    const g = dataOf<GroundData>(p, "ground");
    if (g) return ok.has(g.draftId);
    if (!extra) return false;
    return p.type === "data-ask" || p.type === "data-care" || p.type === "data-tone" || isToolPart(p);
  });
  if (!extra && !parts.some((p) => sealOf(p))) return null;
  return parts.length ? { id: m.id, role: "assistant", parts } : null;
}

const size = (x: unknown) => new TextEncoder().encode(JSON.stringify(x)).byteLength;

/** 함수에 보낼 기록. 한도를 넘으면 오래된 것부터 뺀다(마지막 user 질문은 남는다) */
export function forServer(messages: UIMessage[]): UIMessage[] {
  const out = messages.map((m) => keepParts(m, false)).filter((m): m is UIMessage => m !== null);
  while (out.length > 1 && (out.length > MAX_MESSAGES || size(out) > MAX_BYTES)) out.shift();
  return out;
}

/** 저장할 메시지. 숨긴 초안은 빠진다. 남길 것이 없으면 null */
export function forStorage(m: UIMessage): UIMessage | null {
  return keepParts(m, true);
}

export function makeTransport(
  getToken: () => Promise<string>,
  url: string,
  opts: { fetch?: typeof fetch; apikey?: string } = {},
) {
  return new DefaultChatTransport<UIMessage>({
    api: url,
    fetch: opts.fetch,
    prepareSendMessagesRequest: async ({ messages, body }) => {
      const context = ((body as { context?: AskContext } | undefined)?.context) ?? {};
      return {
        body: { messages: forServer(messages), context },
        headers: {
          Authorization: `Bearer ${await getToken()}`,
          ...(opts.apikey ? { apikey: opts.apikey } : {}),
        },
      };
    },
  });
}
