// 임베딩: 질문은 input_type "query", 문서는 "passage"(constraints). 모델 nemotron-3.5-embed-1b, 2048차원
import { httpError, HttpError, withRetry } from "./retry.ts";
import type { RetryOpts } from "./retry.ts";

export type Embedder = (
  texts: string[],
  kind: "query" | "passage",
  /** 사용량을 적는 쪽이 넘긴다: 응답의 토큰 수(tokens)와 캐시 적중 수(hits)를 여기에 더한다 */
  meta?: { tokens: number; hits: number },
) => Promise<number[][]>;

export const EMBED_DIM = 2048;
export const EMBED_MODEL = "nvidia/nemotron-3.5-embed-1b";
const EMBED_URL = "https://integrate.api.nvidia.com/v1/embeddings";
const BATCH = 16;

/** 응답이 없으면 이 시간 뒤 끊는다 */
export const EMBED_TIMEOUT_MS = 15_000;

export function nvidiaEmbedder(
  apiKey: string,
  opts: RetryOpts & { fetch?: typeof fetch; timeoutMs?: number } = {},
): Embedder {
  const doFetch = opts.fetch ?? fetch;
  const timeoutMs = opts.timeoutMs ?? EMBED_TIMEOUT_MS;
  return async (texts, kind, meta) => {
    const out: number[][] = [];
    for (let i = 0; i < texts.length; i += BATCH) {
      const batch = texts.slice(i, i + BATCH);
      let json: { data: { index: number; embedding: number[] }[]; usage?: { prompt_tokens?: number } };
      try {
        json = await withRetry(async () => {
          const res = await doFetch(EMBED_URL, {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              Authorization: `Bearer ${apiKey}`,
            },
            body: JSON.stringify({
              model: EMBED_MODEL,
              input: batch,
              input_type: kind,
              encoding_format: "float",
            }),
            signal: AbortSignal.timeout(timeoutMs),
          });
          if (!res.ok) {
            await res.body?.cancel();
            throw httpError(res);
          }
          return await res.json();
        }, opts);
      } catch (e) {
        if (e instanceof HttpError) throw new Error(`NVIDIA 임베딩 실패: HTTP ${e.status}`);
        // 원래 오류는 요청 정보를 담을 수 있어 이름만 남긴다(키가 오류 글에 섞이지 않게)
        const name = e instanceof Error ? e.name : "Error";
        throw new Error(
          name === "TimeoutError"
            ? `NVIDIA 임베딩 시간 초과(${timeoutMs}ms)`
            : `NVIDIA 임베딩 요청 실패: ${name}`,
        );
      }
      if (meta) meta.tokens += json.usage?.prompt_tokens ?? 0;
      const vecs = [...json.data].sort((a, b) => a.index - b.index).map((d) =>
        d.embedding
      );
      if (vecs.length !== batch.length) {
        throw new Error(
          `임베딩 개수 불일치: ${vecs.length} != ${batch.length}`,
        );
      }
      for (const v of vecs) {
        if (v.length !== EMBED_DIM) {
          throw new Error(`임베딩 차원이 ${EMBED_DIM} 이 아니다: ${v.length}`);
        }
        out.push(v);
      }
    }
    return out;
  };
}

/** FNV-1a 32비트 */
function hash(s: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}

/**
 * 테스트용 가짜 임베딩. 글자 3-gram 을 해시해 칸에 더하고 길이 1로 맞춘다.
 * 같은 글이면 같은 벡터, query·passage 구분 없음(같은 글끼리 코사인 1)
 */
export function fakeEmbedder(dim = EMBED_DIM): Embedder {
  return (texts) =>
    Promise.resolve(texts.map((t) => {
      const v = new Array<number>(dim).fill(0);
      const s = [
        ...t.normalize("NFC").toLowerCase().replace(/\s+/g, " ").trim(),
      ];
      const grams = s.length < 3
        ? [s.join("")]
        : s.slice(0, s.length - 2).map((_, i) => s.slice(i, i + 3).join(""));
      for (const g of grams) if (g) v[hash(g) % dim] += 1;
      const n = Math.hypot(...v) || 1;
      return v.map((x) => x / n);
    }));
}
