// 응답 캐시의 저장소(llm_cache 표, 서비스 키). 키는 입력 전체의 해시라 원문은 남지 않는다.
// 캐시는 답에 영향을 주면 안 된다: 읽기는 300ms 안, 실패는 로그 한 줄. LangChain 을 import 하지 않아 read-label 도 쓴다
import type { SupabaseClient } from "@supabase/supabase-js";

export interface CacheRow {
  key: string;
  kind: "chat" | "embed" | "label";
  value: unknown;
  created_by: string;
  expires_at: string;
}

export interface CacheDb {
  /** 만료되지 않은 값. 없으면 null */
  get(key: string): Promise<unknown>;
  put(rows: CacheRow[]): Promise<void>;
}

const TTL_MS = 7 * 24 * 60 * 60 * 1000;
export const READ_TIMEOUT_MS = 300;
const WRITE_TIMEOUT_MS = 5000;

export async function cacheKey(...parts: string[]): Promise<string> {
  const hash = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(parts.join("\n")));
  return [...new Uint8Array(hash)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

export const cacheRow = (key: string, kind: CacheRow["kind"], value: unknown, userId: string): CacheRow => ({
  key,
  kind,
  value,
  created_by: userId,
  expires_at: new Date(Date.now() + TTL_MS).toISOString(),
});

const logCache = (event: string, e: unknown) => console.error(JSON.stringify({ event, message: String(e).slice(0, 200) }));

/** 실패하거나 늦으면 던진다 */
export async function readCache(db: CacheDb, key: string): Promise<unknown> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      db.get(key),
      new Promise((_, reject) => timer = setTimeout(() => reject(new Error("캐시 읽기 시간 초과")), READ_TIMEOUT_MS)),
    ]);
  } catch (e) {
    logCache("cache_read_error", e);
    throw e;
  } finally {
    clearTimeout(timer);
  }
}

export async function writeCache(db: CacheDb, rows: CacheRow[]): Promise<void> {
  try {
    if (rows.length) await db.put(rows);
  } catch (e) {
    logCache("cache_write_error", e);
  }
}

export function supabaseCacheDb(client: SupabaseClient): CacheDb {
  return {
    async get(key) {
      const { data, error } = await client.rpc("llm_cache_get", { p_key: key }).abortSignal(AbortSignal.timeout(READ_TIMEOUT_MS));
      if (error) throw new Error(error.message);
      return data;
    },
    async put(rows) {
      const { error } = await client.from("llm_cache").upsert(rows).abortSignal(AbortSignal.timeout(WRITE_TIMEOUT_MS));
      if (error) throw new Error(error.message);
    },
  };
}

/** 함수 비밀값 LLM_CACHE=off 면 끈다. 서비스 키가 없어도 끈다 */
export function cacheDbFromEnv(
  client: SupabaseClient | null,
  get: (name: string) => string | undefined = (n) => Deno.env.get(n),
): CacheDb | null {
  return client && get("LLM_CACHE") !== "off" ? supabaseCacheDb(client) : null;
}

/** 테스트용 */
export function memoryCacheDb(): CacheDb & { rows: Map<string, CacheRow> } {
  const rows = new Map<string, CacheRow>();
  return {
    rows,
    get: (key) => {
      const row = rows.get(key);
      return Promise.resolve(row && Date.parse(row.expires_at) > Date.now() ? structuredClone(row.value) : null);
    },
    put: (list) => {
      for (const row of list) rows.set(row.key, structuredClone(row));
      return Promise.resolve();
    },
  };
}
