// 헤더 없음은 네트워크 없이 401. 이상한 토큰·익명 JWT 는 로컬 스택(`supabase start`)이 떠 있을 때만 돈다
import { fileURLToPath } from "node:url";
import { assert, assertEquals } from "@std/assert";
import { createClient } from "@supabase/supabase-js";
import { supabaseEnv, userClient } from "./auth.ts";

function localEnv(): { url: string; anonKey: string } | null {
  try {
    const out = new Deno.Command("supabase", {
      args: ["--workdir", fileURLToPath(new URL("../../../..", import.meta.url)), "status", "-o", "env"],
      stdout: "piped",
      stderr: "piped",
    }).outputSync();
    if (!out.success) return null;
    const env: Record<string, string> = {};
    for (const line of new TextDecoder().decode(out.stdout).split("\n")) {
      const m = line.match(/^([A-Z_]+)="?(.*?)"?$/);
      if (m) env[m[1]] = m[2];
    }
    if (!env.API_URL || !env.ANON_KEY || !["127.0.0.1", "localhost"].includes(new URL(env.API_URL).hostname)) {
      return null;
    }
    return { url: env.API_URL, anonKey: env.ANON_KEY };
  } catch {
    return null;
  }
}

const env = localEnv();
const local = { ignore: env === null, sanitizeOps: false, sanitizeResources: false };

const req = (headers: Record<string, string> = {}) =>
  new Request("http://localhost/chat", { method: "POST", headers, body: "{}" });

async function expect401(r: Awaited<ReturnType<typeof userClient>>) {
  assert(r instanceof Response, "401 Response 가 아니다");
  assertEquals(r.status, 401);
  assertEquals(r.headers.get("Access-Control-Allow-Origin"), "*");
  await r.body?.cancel();
}

Deno.test("Authorization 헤더가 없으면 401(CORS 헤더 포함), 네트워크를 안 쓴다", async () => {
  await expect401(await userClient(req(), { url: "http://127.0.0.1:9", anonKey: "x" }));
});

Deno.test("Bearer 가 아니거나 비어 있으면 401", async () => {
  await expect401(await userClient(req({ Authorization: "Basic abc" }), { url: "http://127.0.0.1:9", anonKey: "x" }));
  await expect401(await userClient(req({ Authorization: "Bearer " }), { url: "http://127.0.0.1:9", anonKey: "x" }));
});

Deno.test({
  name: "이상한 토큰은 401",
  ...local,
  fn: async () => {
    await expect401(await userClient(req({ Authorization: "Bearer not-a-jwt" }), env!));
    // anon 키 자체도 JWT 지만 사용자가 아니다
    await expect401(await userClient(req({ Authorization: `Bearer ${env!.anonKey}` }), env!));
  },
});

Deno.test({
  name: "익명 로그인 JWT 면 userId 와 그 JWT 를 실은 클라이언트",
  ...local,
  fn: async () => {
    const c = createClient(env!.url, env!.anonKey, { auth: { persistSession: false, autoRefreshToken: false } });
    const { data, error } = await c.auth.signInAnonymously();
    if (error) throw error;
    const r = await userClient(req({ Authorization: `Bearer ${data.session!.access_token}` }), env!);
    assert(!(r instanceof Response), "Response 가 왔다");
    assertEquals(r.userId, data.user!.id);
    // 그 클라이언트로 본인 profiles 를 읽을 수 있다(RLS 가 본인 행만 준다)
    const { error: e2 } = await r.client.from("profiles").select("rules").maybeSingle();
    assertEquals(e2, null);
  },
});

Deno.test("supabaseEnv: SUPABASE_PUBLISHABLE_KEYS 의 default 가 먼저, 없으면 SUPABASE_ANON_KEY(옛 키)", () => {
  const from = (vars: Record<string, string>) => supabaseEnv((k) => vars[k]);
  const url = "https://abcdefghijklmnopqrst.supabase.co";
  assertEquals(from({ SUPABASE_URL: url, SUPABASE_ANON_KEY: "legacy" }), { url, anonKey: "legacy" });
  assertEquals(
    from({ SUPABASE_URL: url, SUPABASE_PUBLISHABLE_KEYS: JSON.stringify({ default: "sb_publishable_x" }) }),
    { url, anonKey: "sb_publishable_x" },
  );
  // 둘 다 있으면 새 키(publishable)를 쓴다. Supabase 문서는 SUPABASE_ANON_KEY 를 「Legacy keys」로 둔다
  assertEquals(
    from({
      SUPABASE_URL: url,
      SUPABASE_ANON_KEY: "legacy",
      SUPABASE_PUBLISHABLE_KEYS: JSON.stringify({ default: "sb_publishable_x" }),
    }),
    { url, anonKey: "sb_publishable_x" },
  );
  // publishable 가 깨졌거나 default 가 없으면 옛 키로 간다
  assertEquals(
    from({ SUPABASE_URL: url, SUPABASE_ANON_KEY: "legacy", SUPABASE_PUBLISHABLE_KEYS: "깨진 JSON" }),
    { url, anonKey: "legacy" },
  );
  assertEquals(
    from({ SUPABASE_URL: url, SUPABASE_ANON_KEY: "legacy", SUPABASE_PUBLISHABLE_KEYS: JSON.stringify({ other: "y" }) }),
    { url, anonKey: "legacy" },
  );
  assertEquals(from({ SUPABASE_URL: url, SUPABASE_PUBLISHABLE_KEYS: "깨진 JSON" }), null);
  assertEquals(from({ SUPABASE_URL: url }), null);
  assertEquals(from({ SUPABASE_ANON_KEY: "legacy" }), null);
});
