// 요청 하나의 사용량 기록(13주차 비용 모니터링·12주차 트레이스). 그래프 노드마다 코드를 넣지 않고,
// 모델 호출은 LangChain 콜백 한 곳, 도구는 tools.ts 의 감싸개 한 곳, 임베딩은 감싼 임베더가 여기에 모은다
import { BaseCallbackHandler } from "@langchain/core/callbacks/base";
import type { BaseMessage } from "@langchain/core/messages";
import type { LLMResult } from "@langchain/core/outputs";
import { EMBED_MODEL } from "./embed.ts";
import type { Embedder } from "./embed.ts";
import type { UsageRow } from "./service.ts";

/** usage 가 안 올 때의 추정(글자 → 토큰). 한글 위주 입력의 어림값이고, 배포 뒤 usage_source='api' 행으로 실측해 고친다 */
const TOKENS_PER_CHAR = 0.6;
const estimate = (chars: number) => Math.round(chars * TOKENS_PER_CHAR);

const chars = (m: BaseMessage): number =>
  (typeof m.content === "string" ? m.content : JSON.stringify(m.content)).length +
  ((m as { tool_calls?: unknown[] }).tool_calls?.length ? JSON.stringify((m as { tool_calls?: unknown[] }).tool_calls).length : 0);

const errorName = (e: unknown) => (e instanceof Error ? e.name : "Error");

interface Open {
  purpose: string;
  model: string;
  inputChars: number;
  started: number;
}

export class UsageRecorder extends BaseCallbackHandler {
  name = "UsageRecorder";
  override awaitHandlers = true;
  rows: UsageRow[] = [];
  private open = new Map<string, Open>();

  override handleChatModelStart(
    _llm: unknown,
    messages: BaseMessage[][],
    runId: string,
    _parentRunId?: string,
    _extra?: unknown,
    tags?: string[],
    metadata?: Record<string, unknown>,
  ): void {
    const node = String(metadata?.langgraph_node ?? "");
    this.open.set(runId, {
      purpose: tags?.includes("rerank") ? "rerank" : node === "classify" ? "route" : node,
      model: String(metadata?.ls_model_name ?? ""),
      inputChars: messages.flat().reduce((n, m) => n + chars(m), 0),
      started: Date.now(),
    });
  }

  override handleLLMEnd(output: LLMResult, runId: string, _parentRunId?: string, _tags?: string[], extra?: Record<string, unknown>): void {
    const call = this.open.get(runId);
    if (!call) return;
    this.open.delete(runId);
    if (extra?.cached) return this.llm(call, { input_tokens: 0, output_tokens: 0, cached: true, usage_source: "cache" });
    const generation = output.generations[0]?.[0] as { text?: string; message?: BaseMessage & { usage_metadata?: { input_tokens: number; output_tokens: number } } } | undefined;
    const used = generation?.message?.usage_metadata;
    const api = output.llmOutput?.tokenUsage as { promptTokens?: number; completionTokens?: number } | undefined;
    const input = api?.promptTokens ?? used?.input_tokens;
    const out = api?.completionTokens ?? used?.output_tokens;
    this.llm(
      call,
      input || out
        ? { input_tokens: input ?? 0, output_tokens: out ?? 0, cached: false, usage_source: "api" }
        : { input_tokens: estimate(call.inputChars), output_tokens: estimate(generation?.message ? chars(generation.message) : 0), cached: false, usage_source: "estimate" },
    );
  }

  override handleLLMError(error: unknown, runId: string): void {
    const call = this.open.get(runId);
    if (!call) return;
    this.open.delete(runId);
    this.llm(call, { input_tokens: 0, output_tokens: 0, cached: false, usage_source: null, error: errorName(error) });
  }

  private llm(call: Open, rest: Pick<UsageRow, "input_tokens" | "output_tokens" | "cached" | "usage_source"> & { error?: string }): void {
    this.rows.push({ kind: "llm", name: call.purpose, purpose: call.purpose, model: call.model, ms: Date.now() - call.started, error: null, args_len: null, ...rest });
  }

  /** 도구 실행 한 번. 인자는 길이만 남긴다 */
  tool = (name: string, ms: number, argsLength: number, error?: unknown): void => {
    this.rows.push({
      kind: "tool",
      name,
      purpose: "tools",
      model: "",
      input_tokens: 0,
      output_tokens: 0,
      cached: false,
      usage_source: null,
      ms,
      error: error === undefined ? null : errorName(error),
      args_len: argsLength,
    });
  };

  /** 부를 때마다 한 행 남기는 임베더 */
  embedder(base: Embedder): Embedder {
    return async (texts, kind) => {
      const meta = { tokens: 0, hits: 0 };
      const started = Date.now();
      let error: string | null = null;
      try {
        return await base(texts, kind, meta);
      } catch (e) {
        error = errorName(e);
        throw e;
      } finally {
        const cached = meta.hits === texts.length;
        this.rows.push({
          kind: "embed",
          name: "embed",
          purpose: "embed",
          model: EMBED_MODEL,
          input_tokens: cached || error ? 0 : meta.tokens || estimate(texts.join("").length),
          output_tokens: 0,
          cached,
          usage_source: error ? null : cached ? "cache" : meta.tokens ? "api" : "estimate",
          ms: Date.now() - started,
          error,
          args_len: null,
        });
      }
    };
  }
}
