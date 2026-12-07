// 배포한 물어보기에 질문을 보낸다. 「+」로 시작하는 질문은 앞 대화에 이어 묻는다(화면처럼 확정 글·ground 파트를 기록에 넣는다).
// 도구 결과 요약, ground 결과, 최종 글(지운 결과면 그 글)을 찍는다. 키는 출력하지 않는다
import { createClient } from "npm:@supabase/supabase-js@2.119.2";

const apiUrl = Deno.env.get("SUPABASE_URL")!;
const anonKey = Deno.env.get("SUPABASE_ANON_KEY")!;
const supabase = createClient(apiUrl, anonKey, { auth: { persistSession: false, autoRefreshToken: false } });
const { data, error } = await supabase.auth.signInAnonymously();
if (error || !data.session) throw new Error(`익명 로그인 실패: ${error?.message}`);
const jwt = data.session.access_token;

// deno-lint-ignore no-explicit-any
let history: any[] = [];
let n = 0;
for (const raw of Deno.args) {
  const cont = raw.startsWith("+");
  const text = cont ? raw.slice(1) : raw;
  if (!cont) history = [];
  history.push({ id: `u${++n}`, role: "user", parts: [{ type: "text", text }] });
  const t0 = performance.now();
  const res = await fetch(`${apiUrl}/functions/v1/chat`, {
    method: "POST",
    headers: { "content-type": "application/json", Authorization: `Bearer ${jwt}` },
    body: JSON.stringify({ messages: history }),
  });
  console.log(`\n■ ${cont ? "(이어서) " : ""}${text} — HTTP ${res.status}`);
  if (!res.ok || !res.body) {
    console.log((await res.text()).slice(0, 500));
    continue;
  }
  const reader = res.body.getReader();
  const dec = new TextDecoder();
  let buf = "";
  // deno-lint-ignore no-explicit-any
  const parts: any[] = [];
  // deno-lint-ignore no-explicit-any
  const texts = new Map<string, any>();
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
      if (e.type === "text-start") {
        const p = { type: "text", text: "", providerMetadata: e.providerMetadata };
        texts.set(e.id, p);
        parts.push(p);
      } else if (e.type === "text-delta") {
        const p = texts.get(e.id);
        if (p) p.text += e.delta ?? "";
      } else if (e.type === "data-progress") {
        console.log(`  progress ${JSON.stringify(e.data?.data ?? e.data)}`);
      } else if (e.type === "data-ground") {
        parts.push({ type: "data-ground", id: e.id, data: e.data });
        const d = e.data?.data ?? {};
        console.log(`  ground pass=${d.pass} unsupported=${JSON.stringify(d.unsupported ?? [])}${d.preamble ? " preamble" : ""}${d.scrubbed ? " scrubbed=" + JSON.stringify(d.scrubbed) : ""}${d.fallback ? " fallback" : ""}${d.fixed ? " fixed" : ""}`);
      } else if (e.type === "tool-input-available") {
        console.log(`  tool ${e.toolName} ${JSON.stringify(e.input)}`);
      } else if (e.type === "tool-output-available") {
        const o = typeof e.output === "string" ? e.output : JSON.stringify(e.output);
        console.log(`  out ${o.slice(0, 600)}`);
      } else if (e.type === "data-care") {
        console.log(`  care ${JSON.stringify(e.data?.data ?? e.data).slice(0, 200)}`);
      }
    }
  }
  // 확정 글
  const grounds = new Map<string, unknown>();
  for (const p of parts) if (p.type === "data-ground") grounds.set(p.data?.data?.draftId, p.data?.data);
  const shown: string[] = [];
  for (const p of parts) {
    if (p.type !== "text") continue;
    const meta = p.providerMetadata?.seongbun;
    if (meta?.kind === "fixed") shown.push(p.text);
    // deno-lint-ignore no-explicit-any
    const g = grounds.get(meta?.id) as any;
    if (meta?.kind === "draft" && g?.pass) shown.push(Array.isArray(g.scrubbed) && g.text ? g.text : p.text);
  }
  // 고정 안내(fallback)는 글 파트 id 와 draftId 가 같다
  console.log(`  ${((performance.now() - t0) / 1000).toFixed(1)}s\n  답: ${shown.join(" / ").replace(/\s+/g, " ")}`);
  history.push({ id: `a${n}`, role: "assistant", parts });
}
