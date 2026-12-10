// chat 함수의 요청 처리. index.ts 가 모델·임베딩을 한 번 만들어 넘기고, 여기는 요청마다 인증 → 본문 검사 →
// 사용자 기준 읽기 → 그래프 실행 → AI SDK UI 메시지 스트림(SSE)을 한다.
// 대화 저장은 하지 않는다(계획 4가 화면과 함께 conversations·messages 에 쓴다)
import type { BaseCache } from "@langchain/core/caches";
import type { BaseChatModel } from "@langchain/core/language_models/chat_models";
import { AIMessageChunk, SystemMessage } from "@langchain/core/messages";
import type { BaseMessage } from "@langchain/core/messages";
import { GraphRecursionError } from "@langchain/langgraph";
import { toBaseMessages, toUIMessageStream } from "@ai-sdk/langchain";
import { createUIMessageStreamResponse } from "ai";
import type { UIMessage, UIMessageChunk } from "ai";
import type { SupabaseClient } from "@supabase/supabase-js";
import { TOPIC } from "../_shared/core/mod.ts";
import { buildGraph, textOf } from "./graph.ts";
import type { GraphDeps } from "./graph.ts";
import { classify, keywordRoute } from "./router.ts";
import type { Route, RouteDeps } from "./router.ts";
import { DUPLICATE_RESULT } from "./tools.ts";
import type { ToolCtx } from "./tools.ts";
import { BudgetGuard } from "./lib/budget.ts";
import type { CacheDb } from "./lib/cache_db.ts";
import { cachedEmbedder, RequestCache } from "./lib/llm_cache.ts";
import { background, saveUsage } from "./lib/service.ts";
import type { RequestRow, UsageSink } from "./lib/service.ts";
import { UsageRecorder } from "./lib/usage.ts";
import { llmReranker } from "./lib/rerank.ts";
import type { DocHit } from "./lib/store.ts";
import type { Store } from "./lib/store.ts";
import type { Embedder } from "./lib/embed.ts";
import { CORS, errorResponse } from "./lib/http.ts";
import { logError } from "./lib/log.ts";
import { toHaeyo } from "./lib/haeyo.ts";
import { NoKeyChatModel } from "./lib/nokey_model.ts";
import { wrapData } from "./prompts.ts";

export const NO_KEY_TEXT = "지금은 AI 답변을 쓸 수 없어요. 잠시 뒤 다시 물어봐 주세요.";
/** 답을 끝내지 못했을 때(그래프 오류·호출 상한). 찾은 출처가 있으면 partialText 가 앞에 붙인다 */
export const ERROR_TEXT = "여기까지만 확인했어요. 답은 끝까지 만들지 못했어요. 잠시 뒤 다시 물어봐 주세요.";

/** NVIDIA_API_KEY 가 있을 때만 만든다. 모듈에서 한 번(예시 임베딩 캐시가 임베더 인스턴스마다라서) */
export interface Llm {
  model: BaseChatModel;
  checker: BaseChatModel;
  embed: Embedder;
  llmRoute: (text: string, prev?: string[]) => Promise<Route | null>;
  /** 이 요청의 응답 캐시를 단 모델들(캐시는 모델 인스턴스 속성이라 요청마다 새로 만든다) */
  cached?: (cache: BaseCache) => Pick<Llm, "model" | "checker" | "llmRoute">;
}

export interface HandlerDeps {
  auth: (req: Request) => Promise<{ client: SupabaseClient; userId: string } | Response>;
  store: (client: SupabaseClient) => Store;
  /** null 이면 키 없음: 1층 길(피부과 안내·되묻기 답)과 되묻기만 돌고, LLM 이 필요한 길은 NO_KEY_TEXT 로 끝난다 */
  llm: Llm | null;
  /** 사용량 기록. 없으면(서비스 키 없음) 기록하지 않는다 */
  record?: UsageSink | null;
  /** 응답 캐시 저장소. 없으면(서비스 키 없음·LLM_CACHE=off) 캐시하지 않는다 */
  cache?: CacheDb | null;
}

const noKeyModel = new NoKeyChatModel(NO_KEY_TEXT);
const noKeyEmbed: Embedder = () => Promise.reject(new Error("NVIDIA_API_KEY 가 없다"));

interface Body {
  messages: UIMessage[];
  context?: { productId?: unknown; topic?: unknown };
}

// system 글은 요청에서 받지 않는다(시스템 프롬프트를 덮어쓰지 못하게)
const ROLES = new Set(["user", "assistant"]);

/** 요청 한도. 넘으면 413 */
export const MAX_MESSAGES = 40;
export const MAX_BODY_BYTES = 200 * 1024;
/** user 글 하나의 글자 수 한도. 넘는 부분은 자른다(상세페이지를 통째로 붙여도 모델 입력이 넘치지 않게) */
export const MAX_USER_CHARS = 6000;

/** 요청 본문 모양만 본다. messages 는 비어 있지 않은 배열이고 각 항목은 role(user·assistant)·parts 배열을 가진다 */
function parseBody(raw: unknown): Body | null {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
  const { messages, context } = raw as Record<string, unknown>;
  if (!Array.isArray(messages) || !messages.length) return null;
  for (const m of messages) {
    if (!m || typeof m !== "object") return null;
    const { role, parts } = m as Record<string, unknown>;
    if (typeof role !== "string" || !ROLES.has(role) || !Array.isArray(parts)) return null;
  }
  const ctx = context && typeof context === "object" && !Array.isArray(context)
    ? context as Body["context"]
    : undefined;
  return { messages: messages as UIMessage[], context: ctx };
}

interface GroundData {
  draftId?: unknown;
  pass?: unknown;
  text?: unknown;
  scrubbed?: unknown;
}

interface AnyPart {
  type?: unknown;
  text?: unknown;
  providerMetadata?: { seongbun?: { id?: unknown; kind?: unknown } };
  data?: { data?: GroundData };
}

/**
 * assistant 메시지에서 화면이 확정해 보여 준 글 하나를 고른다. text 파트를 뒤에서부터 보고:
 * - providerMetadata.seongbun.kind = "fixed"(고정 글): 그 글
 * - kind = "draft": 같은 id 를 draftId 로 가진 data-ground 가 pass=true 일 때만. 지운 결과(scrubbed·text)가 있으면 그 글
 * - 표시가 없거나, 검사 결과가 없거나 pass=false 인 초안은 건너뛴다
 */
function confirmedText(parts: AnyPart[]): string | undefined {
  const grounds = new Map<string, GroundData>();
  for (const p of parts) {
    const g = p?.type === "data-ground" ? p.data?.data : undefined;
    if (g && typeof g.draftId === "string") grounds.set(g.draftId, g);
  }
  for (const p of [...parts].reverse()) {
    if (p?.type !== "text" || typeof p.text !== "string") continue;
    const meta = p.providerMetadata?.seongbun;
    if (!meta || typeof meta.id !== "string") continue;
    if (meta.kind === "fixed") return p.text;
    if (meta.kind !== "draft") continue;
    const g = grounds.get(meta.id);
    if (g?.pass !== true) continue;
    return Array.isArray(g.scrubbed) && typeof g.text === "string" ? g.text : p.text;
  }
  return undefined;
}

/**
 * 대화 기록을 믿지 않는다(화면이 보낸 기록은 고칠 수 있다). 모델·근거 검사에 가는 기록을 글만 남긴다:
 * - user: text 파트만
 * - assistant: 확정된 글(confirmedText) 하나로 다시 만든다. 없으면 그 메시지를 뺀다.
 *   도구·reasoning·파일·data 파트는 버린다
 * 그래서 기록 속 가짜 도구 결과가 ToolMessage 가 되어 근거 검사의 증거로 들어가지 못하고,
 * 숨긴 초안·머리말·검사가 끝나지 않은 초안도 다음 요청에 들어가지 않는다
 */
export function sanitizeHistory(messages: UIMessage[]): UIMessage[] {
  const out: UIMessage[] = [];
  for (const m of messages) {
    const parts = (m.parts ?? []) as AnyPart[];
    if (m.role === "user") {
      // 글 하나(여러 text 파트면 합쳐서)를 MAX_USER_CHARS 자로 자른다
      let room = MAX_USER_CHARS;
      const texts: string[] = [];
      for (const p of parts) {
        if (p?.type !== "text" || typeof p.text !== "string" || room <= 0) continue;
        const t = [...p.text].slice(0, room).join("");
        room -= [...t].length;
        if (t) texts.push(t);
      }
      if (texts.length) out.push({ id: m.id, role: "user", parts: texts.map((text) => ({ type: "text", text })) });
      continue;
    }
    if (m.role !== "assistant") continue;
    const text = confirmedText(parts);
    if (text?.trim()) out.push({ id: m.id, role: "assistant", parts: [{ type: "text", text }] });
  }
  return out;
}

/**
 * 지금 보는 화면(제품·주제)을 모델에 알리는 시스템 글. 요청에서 온 값이라 모양을 검사한다:
 * productId 는 올리브영 상품 번호 모양(영숫자 32자 이하), topic 은 아는 주제 id 만
 */
export function screenContext(context: Body["context"]): SystemMessage | null {
  if (!context) return null;
  const lines: string[] = [];
  const { productId, topic } = context;
  if (typeof productId === "string" && /^[A-Za-z0-9]{1,32}$/.test(productId)) {
    lines.push(
      `사용자가 지금 보는 제품: 올리브영 상품 번호 ${productId}. 「이 제품」, 「이거」는 이 제품이다(「그거」도 앞 대화에 가리킬 것이 없으면 이 제품이다). getProduct 의 query 로 "goodsNo=${productId}" 를, checkRoutine 의 productIds 로 ["${productId}"] 를 넘긴다.`,
    );
  }
  if (typeof topic === "string" && Object.hasOwn(TOPIC, topic)) {
    lines.push(`사용자가 지금 보는 주제: ${TOPIC[topic].name} (${topic}).`);
  }
  if (!lines.length) return null;
  return new SystemMessage({ content: wrapData("지금 보는 화면", lines.join("\n")), id: "screen-context" });
}

/** 모델의 reasoning 파트는 화면에 보이지 않는다(constraints) */
export function dropReasoning<T extends { type: string }>(): TransformStream<T, T> {
  return new TransformStream<T, T>({
    transform(chunk, controller) {
      if (!chunk.type.startsWith("reasoning-")) controller.enqueue(chunk);
    },
  });
}

/** 답 글을 흘리는 노드. 이 노드의 글은 data-ground 가 와야 확정된다(graph.ts 화면 약속) */
const DRAFT_NODES = new Set(["agent", "rewrite"]);
/** 고정 글을 흘리는 노드(피부과 안내·되묻기 안내·빈 답 안내·지운 글·오류 안내). 이 밖의 노드 글은 화면에 안 보낸다 */
const FIXED_NODES = new Set(["derm", "other", "ask", "tone", "fallback", "scrub", "error"]);

export type TextKind = "draft" | "fixed";

/**
 * 글 파트의 종류. agent·rewrite 노드가 모델로 낸 글은 draft(키 없음 고정 문장·`fixed-` id 는 fixed),
 * FIXED_NODES 의 글은 fixed. 그 밖의 노드(분류 등)나 모르는 id 의 글은 null: 화면에 보내지 않는다
 */
export function textKind(node: string | undefined, id: string, noKey: boolean): TextKind | null {
  if (FIXED_NODES.has(node ?? "")) return "fixed";
  if (DRAFT_NODES.has(node ?? "")) return noKey || id.startsWith("fixed-") ? "fixed" : "draft";
  return null;
}

export { toHaeyo };

/** 쥐고 있던 초안 글 청크를 내보낼 모양으로: 글 조각(text-delta)을 하나로 합쳐 해요체로 다듬는다 */
function releaseDraft(buf: UIMessageChunk[]): UIMessageChunk[] {
  const deltas = buf.filter((c) => c.type === "text-delta") as { type: "text-delta"; id: string; delta: string }[];
  if (!deltas.length) return buf;
  const text = toHaeyo(deltas.map((d) => d.delta).join(""));
  const out: UIMessageChunk[] = [];
  let put = false;
  for (const c of buf) {
    if (c.type !== "text-delta") out.push(c);
    else if (!put) {
      out.push({ ...deltas[0], delta: text } as UIMessageChunk);
      put = true;
    }
  }
  return out;
}

/** data-ground 파트(@ai-sdk/langchain 이 writer 객체를 data 에 넣는다)의 draftId·pass */
function groundOf(chunk: UIMessageChunk): { draftId: string; pass: boolean } | null {
  if (chunk.type !== "data-ground") return null;
  const d = (chunk as { data?: { data?: { draftId?: unknown; pass?: unknown } } }).data?.data;
  return d && typeof d.draftId === "string" ? { draftId: d.draftId, pass: d.pass === true } : null;
}

/**
 * text-start 에 providerMetadata.seongbun = { id, kind } 를 단다. ai SDK 는 이 값을 TextUIPart.providerMetadata 로
 * 남기므로(TextUIPart 에는 id 가 없다) 화면이 글 파트와 data-ground 의 draftId 를 맞출 수 있다.
 * 종류가 null 인 글(정해진 노드가 아님)은 text-start·delta·end 를 모두 버린다.
 * nodes 는 guarded 가 messages 스트림에서 모은 「메시지 id → 노드」
 *
 * 초안(kind "draft") 글은 바로 내보내지 않고 쥐고 있다가, 같은 id 의 data-ground 가 오면:
 * - pass=true: 쥔 글 파트를 먼저 내보내고 data-ground 를 내보낸다(검사를 통과한 답이 한 번에 보인다)
 * - pass=false(근거 검사 실패·머리말·빈 글·오류): 글은 버리고 data-ground 만 내보낸다
 * 스트림이 끝날 때까지 data-ground 가 안 온 초안은 버린다. 그래서 버려질 주장이나 지시문을 옮긴 초안이 화면에 안 간다.
 * 생각(reasoning)을 끈 뒤로 답 하나가 1-3초라 첫 글자가 그만큼 늦는 것은 받아들인다(2026-12-07 결정)
 */
export function markTexts(nodes: ReadonlyMap<string, string>, noKey: boolean): TransformStream<UIMessageChunk, UIMessageChunk> {
  const dropped = new Set<string>();
  /** 초안 id → 쥐고 있는 글 파트 청크. 풀어 준(released) 초안은 여기서 빠진다 */
  const held = new Map<string, UIMessageChunk[]>();
  /** 글 파트보다 먼저 온 data-ground 의 결과(draftId → pass) */
  const early = new Map<string, boolean>();
  return new TransformStream<UIMessageChunk, UIMessageChunk>({
    transform(chunk, controller) {
      if (chunk.type === "text-start") {
        const kind = textKind(nodes.get(chunk.id), chunk.id, noKey);
        if (!kind) {
          dropped.add(chunk.id);
          return;
        }
        const marked = {
          ...chunk,
          providerMetadata: { ...chunk.providerMetadata, seongbun: { id: chunk.id, kind } },
        } as UIMessageChunk;
        if (kind === "draft") {
          const pass = early.get(chunk.id);
          if (pass === false) dropped.add(chunk.id);
          else if (pass === true) controller.enqueue(marked);
          else held.set(chunk.id, [marked]);
          return;
        }
        controller.enqueue(marked);
        return;
      }
      if (chunk.type === "text-delta" || chunk.type === "text-end") {
        if (dropped.has(chunk.id)) return;
        const buf = held.get(chunk.id);
        if (buf) {
          buf.push(chunk);
          return;
        }
        controller.enqueue(chunk);
        return;
      }
      const g = groundOf(chunk);
      if (g) {
        const buf = held.get(g.draftId);
        if (buf) {
          held.delete(g.draftId);
          if (g.pass) for (const c of releaseDraft(buf)) controller.enqueue(c);
          else dropped.add(g.draftId);
        } else if (!dropped.has(g.draftId)) {
          early.set(g.draftId, g.pass);
        }
      }
      controller.enqueue(chunk);
    },
    // data-ground 를 끝내 못 받은 초안은 내보내지 않는다(held 를 그대로 버린다)
  });
}

/** 중복 호출 안내는 모델용이다. 화면의 도구 카드(output-available 만 그린다)에는 보내지 않는다 */
export function dropDuplicateOutputs(): TransformStream<UIMessageChunk, UIMessageChunk> {
  return new TransformStream<UIMessageChunk, UIMessageChunk>({
    transform(chunk, controller) {
      if (chunk.type !== "tool-output-available" || chunk.output !== DUPLICATE_RESULT) controller.enqueue(chunk);
    },
  });
}

/** 부분 답에 넣을 출처 제목: 도구 결과 가운데 근거 문서(hits)의 제목 3개까지 */
function sourceTitles(toolResults: string[]): string[] {
  const titles = toolResults.flatMap((raw) => {
    try {
      return (JSON.parse(raw)?.hits ?? []).map((h: { title?: unknown }) => String(h.title ?? ""));
    } catch {
      return [];
    }
  });
  return [...new Set<string>(titles.filter(Boolean))].slice(0, 3);
}

/** 코드가 조립하는 부분 답(모델을 더 부르지 않는다): 지금까지 찾은 것 + 못 했다는 말 */
function partialText(titles: string[]): string {
  if (!titles.length) return ERROR_TEXT;
  return `찾아 둔 자료예요.\n${titles.map((t) => `- ${t}`).join("\n")}\n\n${ERROR_TEXT}`;
}

/**
 * 그래프 스트림을 감싼다. 호출 상한(BudgetError)·반복 한도(GraphRecursionError)나 다른 오류가 나면 SSE 를 깨뜨리지 않고:
 * (1) 이미 흘렸는데 근거 검사 결과가 없는 초안은 data-ground pass=false 로 숨기고 (2) 부분 답을 고정 글로 흘린다.
 * 오류 내용은 화면에 보내지 않고 서버 로그(lib/log.ts, 한 줄 JSON)에만 남긴다
 */
export async function* guarded(
  open: () => Promise<AsyncIterable<unknown>>,
  /** 메시지 id → 처음 흘린 노드. markTexts 가 글 파트 종류를 정할 때 쓴다 */
  nodes: Map<string, string> = new Map(),
): AsyncGenerator<unknown> {
  const drafts = new Set<string>();
  const grounded = new Set<string>();
  let toolResults: string[] = [];
  try {
    for await (const ev of await open()) {
      if (Array.isArray(ev) && ev.length === 2) {
        const [mode, chunk] = ev as [string, unknown];
        if (mode === "messages") {
          const [msg, meta] = chunk as [BaseMessage, { langgraph_node?: string } | undefined];
          const node = meta?.langgraph_node ?? "";
          if (msg?.id && !nodes.has(msg.id)) nodes.set(msg.id, node);
          if (msg?.id && DRAFT_NODES.has(node) && !msg.id.startsWith("fixed-") && textOf(msg)) drafts.add(msg.id);
        } else if (mode === "custom") {
          const c = chunk as { type?: string; data?: { draftId?: string } };
          if (c?.type === "ground" && c.data?.draftId) grounded.add(c.data.draftId);
        } else if (mode === "values") {
          toolResults = (chunk as { toolResults?: string[] }).toolResults ?? toolResults;
        }
      }
      yield ev;
    }
  } catch (e) {
    const kind = e instanceof GraphRecursionError ? "recursion" : "error";
    logError("graph_error", e, { kind });
    for (const id of drafts) {
      if (grounded.has(id)) continue;
      yield ["custom", {
        type: "ground",
        id: `ground-${id}`,
        data: { draftId: id, pass: false, unsupported: [], error: true },
      }];
    }
    yield ["custom", { type: "progress", data: { step: "error", kind } }];
    const errorId = `fixed-error-${crypto.randomUUID()}`;
    nodes.set(errorId, "error");
    yield ["messages", [new AIMessageChunk({ content: partialText(sourceTitles(toolResults)), id: errorId }), { langgraph_node: "error" }]];
  }
}

/** 본문을 최대 limit 바이트까지 읽는다. Content-Length 가 크거나 읽다가 넘으면 null */
async function readLimited(req: Request, limit: number): Promise<string | null> {
  const declared = Number(req.headers.get("content-length") ?? "0");
  if (declared > limit) {
    await req.body?.cancel();
    return null;
  }
  if (!req.body) return "";
  const reader = req.body.getReader();
  const chunks: Uint8Array[] = [];
  let size = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > limit) {
      await reader.cancel();
      return null;
    }
    chunks.push(value);
  }
  const all = new Uint8Array(size);
  let at = 0;
  for (const c of chunks) {
    all.set(c, at);
    at += c.byteLength;
  }
  return new TextDecoder().decode(all);
}

function routeFor(deps: RouteDeps | null): GraphDeps["route"] {
  // 분류는 user 글만 본다(대화 기록의 assistant·tool 글은 믿지 않는다)
  const users = (msgs: { role: string; text: string }[]) => msgs.filter((m) => m.role === "user");
  if (!deps) return (msgs) => Promise.resolve(keywordRoute(users(msgs)));
  return async (msgs) => {
    try {
      return await classify(users(msgs), deps);
    } catch (e) {
      // 임베딩이 안 되면 키 없음과 같은 낱말 분류로. 트러블 질문은 그래도 되묻기로 간다
      logError("classify_error", e, { fallback: "keywordRoute" });
      return keywordRoute(users(msgs));
    }
  };
}

/** 한 사람이 물어볼 수 있는 횟수: 10분에 20번, 하루 200번 */
export const ASK_LIMIT_10MIN = 20;
export const ASK_LIMIT_DAY = 200;
/**
 * 한 사람의 24시간 토큰 예산(물어보기의 모델·임베딩 입력+출력). 어림값: 질문 하나 3만(호출 4-6번 × 5천-1만) ×
 * 하루 200번의 절반. 배포 뒤 ask_requests 의 평균으로 실측해 고친다. 캐시 적중은 0토큰이라 쓰지 않는다
 */
export const ASK_TOKEN_DAY = 3_000_000;

interface Signal {
  type?: string;
  data?: { step?: string; route?: string; pass?: boolean; preamble?: boolean; empty?: boolean; replaces?: string; scrubbed?: string[]; fallback?: boolean; fixed?: boolean };
}

/**
 * 근거 검사 결과가 「이 요청에는 떨어진 초안이 있었다」는 뜻인가: 검사 실패, 다시 쓰기, 문장 지우기, 빈 답 안내.
 * 머리말(preamble)·빈 글(empty) 숨김은 정상 흐름이다
 */
const rejected = (d: NonNullable<Signal["data"]>): boolean =>
  (d.pass === false && !d.preamble && !d.empty) || !!d.replaces || !!d.scrubbed?.length || !!d.fallback || !!d.fixed;

/**
 * 그래프 이벤트를 지켜본다: 떨어진 초안이 있으면 캐시를 버리고, 스트림이 끝나면(오류·끊김 포함) 어느 길이었고
 * 어떻게 끝났는지 알려 준다
 */
async function* tracked(
  events: AsyncIterable<unknown>,
  signal: AbortSignal,
  cache: RequestCache | null,
  done: (route: string | null, status: RequestRow["status"]) => void,
): AsyncGenerator<unknown> {
  let route: string | null = null;
  let status: RequestRow["status"] = "ok";
  try {
    for await (const ev of events) {
      const [mode, chunk] = ev as [string, Signal];
      if (mode === "custom") {
        if (chunk.type === "ground" && chunk.data && rejected(chunk.data)) cache?.discard();
        if (chunk.data?.step === "nocache") {
          cache?.discard();
          continue;
        }
        if (chunk.data?.step === "classify") route = chunk.data.route ?? route;
        if (chunk.data?.step === "error") status = "error";
      }
      yield ev;
    }
  } finally {
    if (signal.aborted) status = "aborted";
    if (status !== "ok") cache?.discard();
    done(route, status);
  }
}

export function makeHandler(deps: HandlerDeps): (req: Request) => Promise<Response> {
  return async (req) => {
    const started = Date.now();
    if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
    if (req.method !== "POST") return errorResponse(405, "POST 만 받아요");

    const who = await deps.auth(req);
    if (who instanceof Response) return who;

    const text = await readLimited(req, MAX_BODY_BYTES);
    if (text === null) return errorResponse(413, "요청이 너무 커요");
    let raw: unknown;
    try {
      raw = JSON.parse(text);
    } catch {
      return errorResponse(400, "요청 본문이 JSON 이 아니에요");
    }
    const body = parseBody(raw);
    if (!body) return errorResponse(400, "messages 배열이 필요해요");
    if (body.messages.length > MAX_MESSAGES) return errorResponse(413, "대화가 길어졌어요. 새 대화를 눌러 이어서 물어봐 주세요.");
    const history = sanitizeHistory(body.messages);
    // 이번 요청의 질문은 마지막 user 글이다. 마지막이 assistant 면(또는 user 글이 비어 빠졌으면) 답할 질문이 없다
    if (body.messages.at(-1)!.role !== "user" || history.at(-1)?.role !== "user") {
      return errorResponse(400, "마지막 글은 user 질문이어야 해요");
    }
    let messages: BaseMessage[];
    try {
      messages = await toBaseMessages(history);
    } catch {
      return errorResponse(400, "messages 모양이 맞지 않아요");
    }

    // 사용자 기준(켜진 규칙)은 요청을 믿지 않고 사용자 JWT 로 DB 에서 읽는다
    const store = deps.store(who.client);
    let rules;
    try {
      rules = await store.userRules();
    } catch (e) {
      logError("user_rules_error", e);
      return errorResponse(503, "내 기준을 불러오지 못했어요. 잠시 뒤 다시 물어봐 주세요.");
    }
    // 한 사람이 짧은 시간에 너무 많이 물으면 거절한다(모델 키 남용 막기).
    // 기록(ask_tick RPC)이 실패하면 막지 않고 지나간다: 횟수 표가 잠깐 안 되는 동안 모든 사용자의 질문을 막는 쪽이
    // 한도 없이 답하는 쪽보다 손해가 크다고 봤다(모델 호출은 30초 시간 제한·요청 크기 한도가 따로 막는다).
    // 대신 실패는 매번 한 줄 로그(ask_tick_error)로 남겨, 연속으로 실패하면 로그에서 바로 보이게 한다
    const usage = new UsageRecorder();
    const save = (route: string | null, status: RequestRow["status"]) =>
      saveUsage(deps.record, { user_id: who.userId, fn: "chat", route, status, ms_total: Date.now() - started }, usage.rows);
    const limited = (message: string, code: string) => {
      save(null, "limited");
      return errorResponse(429, message, code);
    };
    if (deps.llm) {
      // 토큰 합도 같이 읽는다. 못 읽으면 횟수 기록과 같은 이유로 막지 않는다
      const spent = store.tokensToday().catch((e) => {
        logError("token_budget_error", e);
        return 0;
      });
      try {
        const used = await store.askTick();
        if (used.recent > ASK_LIMIT_10MIN) return limited("질문이 많아서 잠깐 쉬어 가요. 10분쯤 뒤에 다시 물어봐 주세요.", "limit_10min");
        if (used.day > ASK_LIMIT_DAY) return limited("오늘 물어볼 수 있는 횟수를 다 썼어요. 내일 다시 물어봐 주세요.", "limit_day");
      } catch (e) {
        logError("ask_tick_error", e);
      }
      // code 는 화면이 아는 limit_day 를 쓴다(「내일 다시」)
      if (await spent >= ASK_TOKEN_DAY) return limited("오늘 쓸 수 있는 양을 다 썼어요. 내일 다시 물어봐 주세요.", "limit_day");
    }
    const lastPart = history.at(-1)!.parts.map((p) => (p.type === "text" ? p.text : "")).join("\n");
    // 이 대화에서 사용자가 쓴 글 전부. 사용자가 말한 조건(알코올 없는 등)만 avoid 로 받는 데 쓴다
    const asked = history.filter((m) => m.role === "user")
      .map((m) => m.parts.map((p) => (p.type === "text" ? p.text : "")).join("\n")).join("\n");
    const llm = deps.llm;
    const cache = llm?.cached && deps.cache ? new RequestCache(deps.cache, who.userId) : null;
    const models = cache ? llm!.cached!(cache) : llm;
    const embed = llm ? usage.embedder(cache ? cachedEmbedder(llm.embed, cache) : llm.embed) : noKeyEmbed;
    const ctx: ToolCtx = {
      store,
      embed,
      rules: new Set(rules),
      question: lastPart,
      asked,
      onTool: usage.tool,
      // 근거 검색 구성(tools.ts EVIDENCE_CONFIG)이 "rerank" 일 때만 부른다
      ...(models ? { rerank: (q: string, hits: DocHit[]) => llmReranker(models.checker)(q, hits) } : {}),
    };
    const graph = buildGraph({
      model: models?.model ?? noKeyModel,
      checker: models?.checker ?? noKeyModel,
      ctx,
      route: routeFor(llm ? { embed, exampleEmbed: llm.embed, llmRoute: models!.llmRoute } : null),
    });
    const screen = screenContext(body.context);
    const input = screen ? [screen, ...messages] : messages;
    const nodes = new Map<string, string>();
    const events = guarded(
      () =>
        graph.stream(
          { messages: input },
          { streamMode: ["values", "messages", "custom"], signal: req.signal, callbacks: [new BudgetGuard(), usage] },
        ) as Promise<AsyncIterable<unknown>>,
      nodes,
    );
    // 캐시 쓰기와 기록은 답이 다 흐른 뒤에
    const stream = tracked(events, req.signal, cache, (route, status) => {
      if (cache) background(cache.flush());
      save(route, status);
    });
    return createUIMessageStreamResponse({
      // deno-lint-ignore no-explicit-any
      stream: toUIMessageStream(stream as any)
        .pipeThrough(dropReasoning<UIMessageChunk>())
        .pipeThrough(dropDuplicateOutputs())
        .pipeThrough(markTexts(nodes, deps.llm === null)),
      headers: CORS,
    });
  };
}
