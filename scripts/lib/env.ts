import { fileURLToPath } from "node:url";
import { createClient, type SupabaseClient } from "npm:@supabase/supabase-js@2.119.2";

/** 환경변수가 없으면 `supabase status -o env` 에서 로컬 스택 값을 읽는다. 키는 출력하지 않는다. */
export function localStackEnv(): Record<string, string> {
  const out = new Deno.Command("supabase", {
    args: ["--workdir", fileURLToPath(new URL("../..", import.meta.url)), "status", "-o", "env"],
    stdout: "piped",
    stderr: "piped",
  }).outputSync();
  if (!out.success) {
    throw new Error("SUPABASE_URL·SUPABASE_SERVICE_ROLE_KEY 가 없고 `supabase status` 도 실패했다. `supabase start` 를 먼저 실행한다.");
  }
  const env: Record<string, string> = {};
  for (const line of new TextDecoder().decode(out.stdout).split("\n")) {
    const m = line.match(/^([A-Z_]+)="?(.*?)"?$/);
    if (m) env[m[1]] = m[2];
  }
  return env;
}

/** 로컬 스택(`supabase status`)의 URL·service role 키. 셸 환경변수는 보지 않는다. */
export function localStackAdmin(): { url: string; key: string } {
  const env = localStackEnv();
  if (!env.API_URL || !env.SERVICE_ROLE_KEY) throw new Error("`supabase status -o env` 에 API_URL·SERVICE_ROLE_KEY 가 없다.");
  return { url: env.API_URL, key: env.SERVICE_ROLE_KEY };
}

/** URL 호스트가 127.0.0.1·localhost 인가. 테스트가 클라우드 DB 에 쓰지 않게 막는 데 쓴다. */
export function isLocalUrl(url: string): boolean {
  try {
    return ["127.0.0.1", "localhost"].includes(new URL(url).hostname);
  } catch {
    return false;
  }
}

export function adminClient(url: string, key: string): SupabaseClient {
  return createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
}

export function supabaseAdmin(): SupabaseClient {
  let url = Deno.env.get("SUPABASE_URL");
  let key = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!url || !key) {
    const env = localStackEnv();
    url = url ?? env.API_URL;
    key = key ?? env.SERVICE_ROLE_KEY;
  }
  if (!url || !key) throw new Error("Supabase URL 또는 service role 키를 찾지 못했다.");
  return adminClient(url, key);
}
