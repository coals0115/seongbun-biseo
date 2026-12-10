// 13주차 비용 모니터링: 호출마다 한 행, 답이 끝난 뒤에 쓰기, 하루 토큰 예산
import { assert, assertEquals, assertFalse } from "@std/assert";
import type { SupabaseClient } from "@supabase/supabase-js";
import { loadProducts } from "../_shared/core/testdata/load.ts";
import { ASK_TOKEN_DAY, makeHandler } from "./handler.ts";
import type { HandlerDeps } from "./handler.ts";
import { ANSWER, fakeNvidia } from "./lib/fake_nvidia.ts";
import { serviceClient } from "./lib/service.ts";
import type { RequestRow, UsageRow } from "./lib/service.ts";
import { memoryStore } from "./lib/store.ts";
import type { Store } from "./lib/store.ts";

const PRODUCTS = Object.values(loadProducts());
const QUESTION = "향료 없는 세럼 알려 줘";
const store = () => memoryStore(PRODUCTS, [], { rules: [], shelf: [] });

function setup(opts: Partial<HandlerDeps> & { usage?: boolean; store_?: Store } = {}) {
  const nvidia = fakeNvidia({ usage: opts.usage });
  const saved: { request: RequestRow; rows: UsageRow[] }[] = [];
  const h = makeHandler({
    auth: () => Promise.resolve({ client: {} as SupabaseClient, userId: "u1" }),
    store: () => opts.store_ ?? store(),
    llm: nvidia.llm,
    record: opts.record ?? ((request, rows) => (saved.push({ request, rows }), Promise.resolve())),
  });
  const ask = async (text = QUESTION) => {
    const res = await h(
      new Request("http://localhost/chat", {
        method: "POST",
        headers: { Authorization: "Bearer x" },
        body: JSON.stringify({ messages: [{ id: "u", role: "user", parts: [{ type: "text", text }] }] }),
      }),
    );
    return { status: res.status, body: await res.text() };
  };
  return { ask, saved, nvidia };
}

Deno.test("답이 끝나면 요청 한 행과 호출마다 한 행(모델·도구). 질문·답 글은 없다", async () => {
  const s = setup();
  const r = await s.ask();
  assert(r.body.includes(ANSWER), r.body);
  assertEquals(s.saved.length, 1);
  const { request, rows } = s.saved[0];
  assertEquals([request.user_id, request.fn, request.status], ["u1", "chat", "ok"]);
  assertEquals(request.route, "category");
  const llm = rows.filter((x) => x.kind === "llm");
  assertEquals(llm.map((x) => x.purpose), ["agent", "agent", "ground"]);
  assertEquals([llm[0].usage_source, llm[0].input_tokens, llm[0].output_tokens, llm[0].model], [
    "api",
    100,
    10,
    "nvidia/nemotron-3.5-super-vl-120b-a12b",
  ]);
  // 요청 합계에는 임베딩(분류의 질문 임베딩) 토큰도 들어간다
  const embed = rows.filter((x) => x.kind === "embed");
  assertEquals([embed.length, embed[0].purpose, embed[0].usage_source], [1, "embed", "estimate"]);
  assertEquals([request.llm_calls, request.input_tokens, request.output_tokens], [3, 300 + embed[0].input_tokens, 30]);
  const tool = rows.filter((x) => x.kind === "tool");
  assertEquals([tool.length, tool[0].name, tool[0].error, tool[0].args_len! > 0], [1, "findCategory", null, true]);
  const written = JSON.stringify(s.saved);
  assertFalse(written.includes("향료") || written.includes("골라"), written);
});

Deno.test("usage 가 안 오면 글자 수로 추정한다", async () => {
  const s = setup({ usage: false });
  await s.ask();
  const llm = s.saved[0].rows.filter((x) => x.kind === "llm");
  assert(llm.every((x) => x.usage_source === "estimate" && x.input_tokens > 100), JSON.stringify(llm));
});

Deno.test("기록이 실패해도 답은 그대로 나간다", async () => {
  const s = setup({ record: () => Promise.reject(new Error("표가 없다")) });
  const r = await s.ask();
  assert(r.status === 200 && r.body.includes(ANSWER), r.body);
});

Deno.test("하루 토큰 예산을 넘으면 429(limit_day)와 limited 기록, 모델은 안 부른다", async () => {
  const s = setup({ store_: { ...store(), tokensToday: () => Promise.resolve(ASK_TOKEN_DAY) } });
  const r = await s.ask();
  assertEquals(r.status, 429);
  assertEquals(JSON.parse(r.body), { error: "오늘 쓸 수 있는 양을 다 썼어요. 내일 다시 물어봐 주세요.", code: "limit_day" });
  assertEquals([s.nvidia.bodies.length, s.saved[0].request.status], [0, "limited"]);
});

Deno.test("토큰 합을 못 읽으면(함수가 아직 없음) 막지 않는다", async () => {
  const s = setup({ store_: { ...store(), tokensToday: () => Promise.reject(new Error("my_chat_tokens 없음")) } });
  assert((await s.ask()).body.includes(ANSWER));
});

Deno.test("서비스 키가 없으면 클라이언트를 만들지 않는다(기록·캐시 꺼짐)", () => {
  const env = (m: Record<string, string>) => (n: string) => m[n];
  assertEquals(serviceClient(env({ SUPABASE_URL: "http://x" })), null);
  assert(serviceClient(env({ SUPABASE_URL: "http://x", SUPABASE_SERVICE_ROLE_KEY: "s" })));
  assert(serviceClient(env({ SUPABASE_URL: "http://x", SUPABASE_SECRET_KEYS: '{"default":"s"}' })));
});
