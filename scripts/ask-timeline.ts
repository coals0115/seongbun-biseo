// 배포한 물어보기에 질문을 보내고, 이벤트가 온 시각을 단계별로 찍는다(어디서 시간이 가는지 보는 용도).
//   python3 scripts/withkeys.py deno run -A scripts/ask-timeline.ts "질문 1" "질문 2"
// 익명 사용자 1명이 생긴다. 키는 출력하지 않는다
import { createClient } from "npm:@supabase/supabase-js@2.119.2";

const apiUrl = Deno.env.get("SUPABASE_URL")!;
const anonKey = Deno.env.get("SUPABASE_ANON_KEY")!;
const supabase = createClient(apiUrl, anonKey, { auth: { persistSession: false, autoRefreshToken: false } });
const { data, error } = await supabase.auth.signInAnonymously();
if (error || !data.session) throw new Error(`익명 로그인 실패: ${error?.message}`);
const jwt = data.session.access_token;

for (const text of Deno.args) {
  const t0 = performance.now();
  const at = () => `${((performance.now() - t0) / 1000).toFixed(1)}s`;
  const res = await fetch(`${apiUrl}/functions/v1/chat`, {
    method: "POST",
    headers: { "content-type": "application/json", Authorization: `Bearer ${jwt}` },
    body: JSON.stringify({ messages: [{ id: "1", role: "user", parts: [{ type: "text", text }] }] }),
  });
  console.log(`\n■ ${text} — HTTP ${res.status} 헤더 ${at()}`);
  if (!res.ok || !res.body) {
    console.log((await res.text()).slice(0, 500));
    continue;
  }
  const reader = res.body.getReader();
  const dec = new TextDecoder();
  let buf = "";
  let answer = "";
  let lastType = "";
  let deltas = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    buf += dec.decode(value, { stream: true });
    const lines = buf.split("\n");
    buf = lines.pop() ?? "";
    for (const line of lines) {
      if (!line.startsWith("data: ") || line === "data: [DONE]") continue;
      // deno-lint-ignore no-explicit-any
      let e: any;
      try {
        e = JSON.parse(line.slice(6));
      } catch {
        continue;
      }
      if (e.type === "text-delta") {
        answer += e.delta ?? "";
        deltas++;
        if (lastType !== "text-delta") console.log(`  ${at()} 글 시작`);
      } else if (e.type === "data-progress") {
        console.log(`  ${at()} progress ${JSON.stringify(e.data?.data ?? e.data)}`);
      } else if (e.type === "data-ground") {
        const d = e.data?.data ?? {};
        console.log(`  ${at()} ground pass=${d.pass} unsupported=${(d.unsupported ?? []).length}${d.preamble ? " preamble" : ""}${d.scrubbed ? " scrubbed" : ""}${d.fallback ? " fallback" : ""}`);
      } else if (e.type === "text-end") {
        console.log(`  ${at()} 글 끝 (${deltas}조각, 누적 ${answer.length}자)`);
      } else if (/^tool-|^data-|^finish|^start|^error/.test(e.type)) {
        console.log(`  ${at()} ${e.type}${e.toolName ? " " + e.toolName : ""}`);
      }
      lastType = e.type;
    }
  }
  console.log(`  ${at()} 끝\n  답: ${answer.replace(/\s+/g, " ").slice(0, 400)}`);
}
