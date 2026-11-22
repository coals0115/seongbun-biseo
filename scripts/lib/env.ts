import { createClient, type SupabaseClient } from "npm:@supabase/supabase-js@2.119.2";

/** 환경변수가 없으면 `supabase status -o env` 에서 로컬 스택 값을 읽는다. 키는 출력하지 않는다. */
function localStackEnv(): Record<string, string> {
  const out = new Deno.Command("supabase", {
    args: ["--workdir", new URL("../..", import.meta.url).pathname, "status", "-o", "env"],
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

export function supabaseAdmin(): SupabaseClient {
  let url = Deno.env.get("SUPABASE_URL");
  let key = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!url || !key) {
    const env = localStackEnv();
    url = url ?? env.API_URL;
    key = key ?? env.SERVICE_ROLE_KEY;
  }
  if (!url || !key) throw new Error("Supabase URL 또는 service role 키를 찾지 못했다.");
  return createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
}
