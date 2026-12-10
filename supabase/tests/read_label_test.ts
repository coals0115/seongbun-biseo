// read-label 함수 전체를 가짜 네트워크로 돌린다:
//   deno test --allow-all --no-lock --config supabase/functions/read-label/deno.json supabase/tests/
import { assert, assertEquals } from "jsr:@std/assert@1.0.19";

const calls: { path: string; body: string }[] = [];
const cache = new Map<string, unknown>();
let modelReplies: (() => Response)[] = [];
let dbDown = false;

const reply = (content: string) => () =>
  Response.json({ choices: [{ finish_reason: "stop", message: { content } }], usage: { prompt_tokens: 900, completion_tokens: 30 } });

globalThis.fetch = (async (input: string | URL | Request, init?: RequestInit) => {
  const req = new Request(input, init);
  const path = new URL(req.url).pathname;
  const body = req.method === "GET" ? "" : await req.text();
  calls.push({ path, body });
  if (path === "/auth/v1/user") return Response.json({ id: "u1", aud: "authenticated" });
  if (path === "/rest/v1/rpc/ask_tick") return Response.json([{ recent: 1, day: 1 }]);
  if (path === "/v1/chat/completions") return modelReplies.shift()!();
  if (dbDown) return Response.json({ message: "relation does not exist" }, { status: 404 });
  if (path === "/rest/v1/rpc/llm_cache_get") return Response.json(cache.get(JSON.parse(body).p_key) ?? null);
  if (path === "/rest/v1/llm_cache") {
    for (const r of [JSON.parse(body)].flat()) cache.set(r.key, r.value);
  }
  return new Response(null, { status: 201 });
}) as typeof fetch;

Deno.env.set("SUPABASE_URL", "http://supabase.test");
Deno.env.set("SUPABASE_ANON_KEY", "anon");
Deno.env.set("SUPABASE_SERVICE_ROLE_KEY", "service");
Deno.env.set("NVIDIA_API_KEY", "k");

let handle!: (req: Request) => Promise<Response>;
// deno-lint-ignore no-explicit-any
(Deno as any).serve = (h: typeof handle) => (handle = h);
await import("../functions/read-label/index.ts");

const read = async (image: string) => {
  calls.length = 0;
  const res = await handle(
    new Request("http://localhost/read-label", {
      method: "POST",
      headers: { Authorization: "Bearer x" },
      body: JSON.stringify({ image: `data:image/jpeg;base64,${image}` }),
    }),
  );
  const out = { status: res.status, body: await res.json() };
  // 기록·캐시 쓰기는 응답 뒤에 끝난다
  await new Promise((r) => setTimeout(r, 20));
  return { ...out, model: calls.filter((c) => c.path === "/v1/chat/completions").length };
};
const rowsTo = (path: string) => calls.filter((c) => c.path === path).flatMap((c) => [JSON.parse(c.body)].flat());

const opts = { sanitizeOps: false, sanitizeResources: false };

Deno.test("503 은 다시 부르고, 읽은 글은 캐시해 같은 사진은 모델을 안 부른다", opts, async () => {
  modelReplies = [() => new Response("busy", { status: 503, headers: { "retry-after": "0" } }), reply("정제수, 글리세린")];
  const first = await read("AAAA");
  assertEquals([first.status, first.body, first.model], [200, { text: "정제수, 글리세린" }, 2]);
  const [usage] = rowsTo("/rest/v1/llm_usage");
  assertEquals([usage.purpose, usage.input_tokens, usage.output_tokens, usage.cached, usage.usage_source], ["label", 900, 30, false, "api"]);
  assertEquals(rowsTo("/rest/v1/ask_requests")[0].fn, "read-label");
  const second = await read("AAAA");
  assertEquals([second.body, second.model], [{ text: "정제수, 글리세린" }, 0]);
  assertEquals(rowsTo("/rest/v1/llm_usage")[0].cached, true);
});

Deno.test("「없음」 응답은 캐시하지 않는다", opts, async () => {
  modelReplies = [reply("없음"), reply("없음")];
  assertEquals((await read("BBBB")).status, 422);
  assertEquals((await read("BBBB")).model, 1);
});

Deno.test("400 은 다시 부르지 않고, 캐시·기록 표가 없어도 사진은 읽는다", opts, async () => {
  modelReplies = [() => new Response("bad", { status: 400 })];
  const bad = await read("CCCC");
  assertEquals([bad.status, bad.model], [502, 1]);
  assertEquals(rowsTo("/rest/v1/ask_requests")[0].status, "error");
  dbDown = true;
  modelReplies = [reply("정제수, 판테놀")];
  const ok = await read("DDDD");
  assert(ok.status === 200 && ok.body.text.includes("판테놀"), JSON.stringify(ok));
  dbDown = false;
});
