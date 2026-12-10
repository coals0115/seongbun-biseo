// 일시 오류 재시도(12주차). 429·5xx·시간 초과·연결 실패만 다시 부르고, 400 계열은 바로 실패한다.
// 재시도는 여기 한 곳에서만 한다(LangChain 의 maxRetries 는 0, lib/chat_model.ts). import 가 없는 파일이라 read-label 도 쓴다

export class HttpError extends Error {
  constructor(readonly status: number, readonly retryAfterMs?: number) {
    super(`HTTP ${status}`);
    this.name = "HttpError";
  }
}

export interface RetryOpts {
  /** 첫 번째 뒤에 더 부르는 횟수 */
  retries?: number;
  random?: () => number;
  sleep?: (ms: number) => Promise<unknown>;
  now?: () => number;
  signal?: AbortSignal | null;
}

const RETRIES = 2;
const BASE_MS = 500;
const CAP_MS = 4000;
/** Retry-After 가 이보다 길면 기다리지 않는다(사용자가 화면 앞에서 기다린다) */
const MAX_RETRY_AFTER_MS = 8000;
/** 이미 이만큼 걸렸으면 더 부르지 않는다. 20초 시간 초과는 한 번만 다시 부르게 된다(함수 한도 150초) */
const MAX_ELAPSED_MS = 25_000;

const isRetryStatus = (status: number) => status === 429 || status >= 500;

function isRetryable(e: unknown): boolean {
  if (e instanceof HttpError) return isRetryStatus(e.status);
  // fetch 의 연결 실패는 TypeError, AbortSignal 시간 초과는 TimeoutError
  return e instanceof TypeError || (e instanceof Error && e.name === "TimeoutError");
}

/** 응답의 상태와 Retry-After(초 또는 날짜) */
export function httpError(res: Response): HttpError {
  const header = res.headers.get("retry-after");
  if (!header) return new HttpError(res.status);
  const ms = Number.isNaN(Number(header)) ? Date.parse(header) - Date.now() : Number(header) * 1000;
  return new HttpError(res.status, Number.isNaN(ms) ? undefined : Math.max(0, ms));
}

/** 지수 백오프 + full jitter(0 과 상한 사이 무작위). 서버가 Retry-After 를 주면 그 값을 쓴다 */
export async function withRetry<T>(fn: () => Promise<T>, opts: RetryOpts = {}): Promise<T> {
  const { retries = RETRIES, random = Math.random, now = Date.now } = opts;
  const sleep = opts.sleep ?? ((ms: number) => new Promise((r) => setTimeout(r, ms)));
  const started = now();
  for (let attempt = 0;; attempt++) {
    try {
      return await fn();
    } catch (e) {
      const after = e instanceof HttpError ? e.retryAfterMs : undefined;
      const give = attempt >= retries || !isRetryable(e) || opts.signal?.aborted ||
        (after ?? 0) > MAX_RETRY_AFTER_MS || now() - started >= MAX_ELAPSED_MS;
      if (give) throw e;
      await sleep(after ?? random() * Math.min(CAP_MS, BASE_MS * 2 ** attempt));
      if (opts.signal?.aborted) throw e;
    }
  }
}

/**
 * 재시도하는 fetch(채팅 모델의 OpenAI 클라이언트에 꽂는다). timeoutMs 는 응답 머리가 올 때까지만 재서,
 * 흘러나오는 긴 답을 중간에 끊지 않는다. 재시도를 다 써도 실패면 마지막 응답을 그대로 돌려준다
 */
export function retryingFetch(opts: RetryOpts & { fetch?: typeof fetch; timeoutMs?: number } = {}): typeof fetch {
  const doFetch = opts.fetch ?? fetch;
  const timeoutMs = opts.timeoutMs ?? 20_000;
  return async (input, init) => {
    let failed: Response | undefined;
    try {
      return await withRetry(async () => {
        await failed?.body?.cancel();
        failed = undefined;
        const timeout = new AbortController();
        const timer = setTimeout(() => timeout.abort(new DOMException("시간 초과", "TimeoutError")), timeoutMs);
        try {
          const signal = init?.signal ? AbortSignal.any([init.signal, timeout.signal]) : timeout.signal;
          const res = await doFetch(input, { ...init, signal });
          if (!isRetryStatus(res.status)) return res;
          failed = res;
          throw httpError(res);
        } finally {
          clearTimeout(timer);
        }
      }, { ...opts, signal: init?.signal });
    } catch (e) {
      if (failed) return failed;
      throw e;
    }
  };
}
