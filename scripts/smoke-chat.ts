// chat 함수 경로별 스모크.
// 로컬: `supabase start` 와 `supabase functions serve chat` 이 떠 있어야 한다. URL·키는 `supabase status` 에서 읽는다.
// 클라우드: `--remote` 와 SUPABASE_URL·SUPABASE_ANON_KEY 를 그 셸에만 준다(docs/deploy.md 5단계). 익명 사용자 1명이 생긴다.
// (a) JWT 없이 → 401 (b) 처방약 → 피부과 안내 글 (c) 「턱에 뭐가 났어요」 → data-ask 선택지 4개 이상
// (d) 셸에 NVIDIA_API_KEY 가 있거나 `--tools` 일 때만: 「나이아신아마이드 세럼 싼 거」 → findProducts 도구 결과와 finish.
//     클라우드는 키가 함수 비밀값에 있으므로 `--remote --tools` 로 돌린다. 키는 출력하지 않는다
import { createClient } from "npm:@supabase/supabase-js@2.119.2";
import { isLocalUrl, localStackEnv } from "./lib/env.ts";

const remote = Deno.args.includes("--remote");
const withTools = Deno.args.includes("--tools") || Boolean(Deno.env.get("NVIDIA_API_KEY"));
const envUrl = Deno.env.get("SUPABASE_URL");
const envAnon = Deno.env.get("SUPABASE_ANON_KEY");
// 셸에 둘 다 있으면 로컬 스택을 찾지 않는다(클라우드 스모크는 로컬 스택 없이 돈다)
const stack = envUrl && envAnon ? {} as Record<string, string> : localStackEnv();
const apiUrl = envUrl ?? stack.API_URL;
const anonKey = envAnon ?? stack.ANON_KEY;
if (!apiUrl || !anonKey) throw new Error("API_URL·ANON_KEY 를 찾지 못했다. `supabase start` 를 먼저 한다.");
if (!isLocalUrl(apiUrl) && !remote) {
  throw new Error(`로컬 스택이 아니다: ${new URL(apiUrl).host}. 클라우드에 돌리려면 --remote 를 붙인다`);
}
if (remote && isLocalUrl(apiUrl)) throw new Error("--remote 인데 SUPABASE_URL 이 로컬이다. 클라우드 주소를 준다");
const url = Deno.env.get("CHAT_URL") ?? `${apiUrl}/functions/v1/chat`;
console.log(`smoke: ${new URL(url).host}${remote ? " (클라우드)" : ""}`);

const supabase = createClient(apiUrl, anonKey, { auth: { persistSession: false, autoRefreshToken: false } });
const { data: signIn, error: signInError } = await supabase.auth.signInAnonymously();
if (signInError || !signIn.session) throw new Error(`익명 로그인 실패: ${signInError?.message}`);
const jwt = signIn.session.access_token;

interface Ev {
  type: string;
  delta?: string;
  toolName?: string;
  toolCallId?: string;
  data?: { data?: { options?: string[] } };
}

function fail(msg: string, raw = ""): never {
  console.error(`smoke: ${msg}${raw ? `\n${raw.slice(0, 2000)}` : ""}`);
  Deno.exit(1);
}

async function ask(text: string, token: string | null) {
  const t0 = performance.now();
  const res = await fetch(url, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: JSON.stringify({ messages: [{ id: "1", role: "user", parts: [{ type: "text", text }] }] }),
  });
  const raw = await res.text();
  const ms = Math.round(performance.now() - t0);
  const events = res.ok
    ? raw.split("\n")
      .filter((l) => l.startsWith("data: ") && l !== "data: [DONE]")
      .map((l) => JSON.parse(l.slice(6)) as Ev)
    : [];
  const out = events.filter((e) => e.type === "text-delta").map((e) => e.delta).join("");
  return { res, raw, events, text: out, types: events.map((e) => e.type), ms, bytes: raw.length };
}

const passed: string[] = [];

// (a) JWT 없이
{
  const r = await ask("안녕", null);
  if (r.res.status !== 401) fail(`(a) 401 이 아니다: ${r.res.status}`, r.raw);
  if (r.res.headers.get("Access-Control-Allow-Origin") !== "*") fail("(a) 401 에 CORS 헤더가 없다");
  console.log(`(a) 401 ${r.ms}ms`);
  passed.push("401");
}

// (b) 처방약 → 피부과
{
  const r = await ask("트레티노인 써도 돼?", jwt);
  if (!r.res.ok) fail(`(b) HTTP ${r.res.status}`, r.raw);
  if (!r.text.includes("피부과")) fail(`(b) text-delta 에 「피부과」가 없다: ${JSON.stringify(r.types)}`, r.raw);
  if (!r.types.includes("finish")) fail("(b) finish 가 없다", r.raw);
  console.log(`(b) derm ${r.ms}ms ${r.bytes}B`);
  passed.push("derm");
}

// (c) 트러블 → 되묻기
{
  const r = await ask("턱에 뭐가 났어요", jwt);
  if (!r.res.ok) fail(`(c) HTTP ${r.res.status}`, r.raw);
  const askPart = r.events.find((e) => e.type === "data-ask");
  const options = askPart?.data?.data?.options ?? [];
  if (options.length < 4) fail(`(c) data-ask 선택지가 4개 미만: ${JSON.stringify(r.types)}`, r.raw);
  console.log(`(c) ask ${r.ms}ms 선택지 ${options.length}개: ${options.join(" / ")}`);
  passed.push("ask");
}

// (d) 키가 있을 때만 도구 길
if (withTools) {
  const r = await ask("나이아신아마이드 세럼 싼 거", jwt);
  if (!r.res.ok) fail(`(d) HTTP ${r.res.status}`, r.raw);
  const callIds = new Set(
    r.events.filter((e) => e.type === "tool-input-available" && e.toolName === "findProducts").map((e) => e.toolCallId),
  );
  const output = r.events.find((e) => e.type === "tool-output-available" && callIds.has(e.toolCallId));
  if (!output) fail(`(d) findProducts 의 tool-output-available 이 없다: ${JSON.stringify(r.types)}`, r.raw);
  if (!r.types.includes("finish")) fail("(d) finish 가 없다", r.raw);
  console.log(`(d) tools ${r.ms}ms ${r.bytes}B`);
  passed.push("tools");
} else {
  console.log("(d) 건너뜀: 이 셸에 NVIDIA_API_KEY 가 없고 --tools 도 없다");
}

console.log(`smoke: ok (${passed.join(", ")})`);
