// 사용자 JWT 확인. DB 는 이 JWT 를 실은 anon 클라이언트로만 읽는다(service 키를 쓰지 않는다. RLS 가 본인 행만 준다)
import { createClient } from "@supabase/supabase-js";
import type { SupabaseClient } from "@supabase/supabase-js";
import { errorResponse } from "./http.ts";

export interface SupabaseEnv {
  url: string;
  anonKey: string;
}

/**
 * 함수 런타임이 넣어 주는 SUPABASE_URL 과 공개 키(`supabase functions serve`·배포 모두).
 * 공개 키는 SUPABASE_PUBLISHABLE_KEYS(JSON 사전)의 "default" 를 먼저 보고, 없으면 SUPABASE_ANON_KEY.
 * Supabase 문서 「Environment variables」(functions/secrets)는 publishable 사전을 기본 비밀값, SUPABASE_ANON_KEY 를
 * 「Legacy keys」로 둔다. 새 프로젝트에서 옛 키를 끄면 SUPABASE_ANON_KEY 가 비거나 듣지 않는다
 */
export function supabaseEnv(
  get: (name: string) => string | undefined = (n) => Deno.env.get(n),
): SupabaseEnv | null {
  const url = get("SUPABASE_URL");
  let anonKey: string | undefined;
  try {
    const keys = JSON.parse(get("SUPABASE_PUBLISHABLE_KEYS") ?? "null") as Record<string, unknown> | null;
    if (typeof keys?.default === "string" && keys.default) anonKey = keys.default;
  } catch {
    // 깨진 값이면 없는 것으로 보고 옛 키로 간다
  }
  anonKey ??= get("SUPABASE_ANON_KEY") || undefined;
  return url && anonKey ? { url, anonKey } : null;
}

/**
 * `Authorization: Bearer <jwt>` 를 `auth.getUser(jwt)` 로 확인한다. 없거나 틀리면 401, 인증 서버가 안 되면 503,
 * 서버 설정(URL·anon 키)이 없으면 500. 모두 CORS 헤더를 단다
 */
export async function userClient(
  req: Request,
  env: SupabaseEnv | null = supabaseEnv(),
): Promise<{ client: SupabaseClient; userId: string } | Response> {
  const m = (req.headers.get("Authorization") ?? "").match(/^Bearer\s+(\S+)\s*$/i);
  if (!m) return errorResponse(401, "연결이 끊겼어요. 새로고침한 뒤 다시 보내 주세요.");
  if (!env) return errorResponse(500, "서버 설정이 빠졌어요");
  const jwt = m[1];
  const client = createClient(env.url, env.anonKey, {
    global: { headers: { Authorization: `Bearer ${jwt}` } },
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  });
  let res: Awaited<ReturnType<typeof client.auth.getUser>>;
  try {
    res = await client.auth.getUser(jwt);
  } catch {
    return errorResponse(503, "연결을 확인하지 못했어요. 잠시 뒤 다시 보내 주세요.");
  }
  const { data, error } = res;
  if (error) {
    // 네트워크·인증 서버 오류(재시도 가능, 5xx)는 503, 나머지(만료·위조 토큰)는 401
    const retryable = error.name === "AuthRetryableFetchError" || (error.status ?? 0) >= 500;
    return retryable
      ? errorResponse(503, "연결을 확인하지 못했어요. 잠시 뒤 다시 보내 주세요.")
      : errorResponse(401, "연결이 끊겼어요. 새로고침한 뒤 다시 보내 주세요.");
  }
  if (!data.user) return errorResponse(401, "연결이 끊겼어요. 새로고침한 뒤 다시 보내 주세요.");
  return { client, userId: data.user.id };
}
