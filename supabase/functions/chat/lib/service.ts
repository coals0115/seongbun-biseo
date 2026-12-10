// 서비스 키 클라이언트와 사용량 기록 쓰기.
// 예외인 까닭: 함수는 사용자 데이터를 사용자 JWT 로만 읽는다(lib/auth.ts, RLS). 캐시(lib/cache_db.ts)·기록 표는 브라우저 권한이
// 아예 없어서 서비스 키로만 쓸 수 있다. 서비스 키는 그 두 가지에만 쓰고 사용자 데이터를 읽는 데 쓰지 않는다.
// import 는 supabase-js 뿐이라 read-label 도 쓴다
import { createClient } from "@supabase/supabase-js";
import type { SupabaseClient } from "@supabase/supabase-js";

/** 함수 런타임이 넣어 주는 값. SUPABASE_SECRET_KEYS 의 default, 없으면 SUPABASE_SERVICE_ROLE_KEY. 둘 다 없으면 null(기록·캐시 꺼짐) */
export function serviceClient(get: (name: string) => string | undefined = (n) => Deno.env.get(n)): SupabaseClient | null {
  const url = get("SUPABASE_URL");
  let key: string | undefined;
  try {
    const keys = JSON.parse(get("SUPABASE_SECRET_KEYS") ?? "null") as Record<string, unknown> | null;
    if (typeof keys?.default === "string" && keys.default) key = keys.default;
  } catch {
    // 깨진 값이면 옛 키로 간다
  }
  key ??= get("SUPABASE_SERVICE_ROLE_KEY") || undefined;
  if (!url || !key) return null;
  return createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false } });
}

/** 응답을 막지 않고 뒤에서 끝낸다(Supabase 「Background Tasks」). 넘기는 약속은 스스로 오류를 잡아야 한다 */
export function background(task: Promise<unknown>): void {
  (globalThis as { EdgeRuntime?: { waitUntil: (p: Promise<unknown>) => void } }).EdgeRuntime?.waitUntil(task);
}

/** ask_requests 한 행 */
export interface RequestRow {
  id: string;
  user_id: string;
  fn: "chat" | "read-label";
  route: string | null;
  status: "ok" | "error" | "limited" | "aborted";
  ms_total: number;
  llm_calls: number;
  cache_hits: number;
  input_tokens: number;
  output_tokens: number;
}

/** llm_usage 한 행(request_id·user_id 는 쓸 때 붙인다). 글은 넣지 않는다 */
export interface UsageRow {
  kind: "llm" | "embed" | "tool";
  name: string;
  purpose: string;
  model: string;
  input_tokens: number;
  output_tokens: number;
  cached: boolean;
  usage_source: "api" | "estimate" | "cache" | null;
  ms: number;
  error: string | null;
  args_len: number | null;
}

export type UsageSink = (request: RequestRow, rows: UsageRow[]) => Promise<void>;

const WRITE_TIMEOUT_MS = 5000;

export function supabaseSink(client: SupabaseClient): UsageSink {
  return async (request, rows) => {
    const insert = async (table: string, values: object | object[]) => {
      const { error } = await client.from(table).insert(values).abortSignal(AbortSignal.timeout(WRITE_TIMEOUT_MS));
      if (error) throw new Error(`${table} 쓰기 실패: ${error.message}`);
    };
    await insert("ask_requests", request);
    if (rows.length) await insert("llm_usage", rows.map((r) => ({ ...r, request_id: request.id, user_id: request.user_id })));
  };
}

/** 기록은 답 뒤에 쓰고, 실패해도 로그 한 줄뿐이다 */
export function saveUsage(sink: UsageSink | null | undefined, who: Pick<RequestRow, "user_id" | "fn" | "route" | "status" | "ms_total">, rows: UsageRow[]): void {
  if (!sink) return;
  const calls = rows.filter((r) => r.kind !== "tool");
  const sum = (key: "input_tokens" | "output_tokens") => calls.reduce((n, r) => n + r[key], 0);
  const request: RequestRow = {
    id: crypto.randomUUID(),
    ...who,
    llm_calls: calls.filter((r) => r.kind === "llm").length,
    cache_hits: calls.filter((r) => r.cached).length,
    input_tokens: sum("input_tokens"),
    output_tokens: sum("output_tokens"),
  };
  background(
    Promise.resolve().then(() => sink(request, rows)).catch((e) =>
      console.error(JSON.stringify({ fn: who.fn, event: "usage_write_error", message: String(e).slice(0, 200) }))
    ),
  );
}
