// 13주차 응답 캐시: 같은 입력이면 모델을 다시 부르지 않는다. 실패한 요청의 초안은 남기지 않는다
import { assert, assertEquals, assertNotEquals } from "@std/assert";
import type { SupabaseClient } from "@supabase/supabase-js";
import { loadProducts } from "../_shared/core/testdata/load.ts";
import type { RuleId } from "../_shared/core/mod.ts";
import { makeHandler } from "./handler.ts";
import { cacheDbFromEnv, memoryCacheDb } from "./lib/cache_db.ts";
import type { CacheDb } from "./lib/cache_db.ts";
import { fakeEmbedder } from "./lib/embed.ts";
import type { Embedder } from "./lib/embed.ts";
import { ANSWER, fakeNvidia } from "./lib/fake_nvidia.ts";
import { cachedEmbedder, RequestCache } from "./lib/llm_cache.ts";
import type { RequestRow, UsageRow } from "./lib/service.ts";
import { memoryStore } from "./lib/store.ts";

const PRODUCTS = Object.values(loadProducts());
const QUESTION = "향료 없는 세럼 알려 줘";

function setup(db: CacheDb, opts: { problems?: { item: string; reason: string }[]; rules?: RuleId[] } = {}) {
  const nvidia = fakeNvidia(opts);
  const saved: { request: RequestRow; rows: UsageRow[] }[] = [];
  const h = makeHandler({
    auth: () => Promise.resolve({ client: {} as SupabaseClient, userId: "u1" }),
    store: () => memoryStore(PRODUCTS, [], { rules: opts.rules ?? [], shelf: [] }),
    llm: nvidia.llm,
    cache: db,
    record: (request, rows) => (saved.push({ request, rows }), Promise.resolve()),
  });
  const ask = async (extra: Record<string, unknown> = {}) => {
    const before = nvidia.bodies.length;
    const res = await h(
      new Request("http://localhost/chat", {
        method: "POST",
        headers: { Authorization: "Bearer x" },
        body: JSON.stringify({ messages: [{ id: "u", role: "user", parts: [{ type: "text", text: QUESTION }] }], ...extra }),
      }),
    );
    const raw = await res.text();
    const events = raw.split("\n").filter((l) => l.startsWith("data: ") && l !== "data: [DONE]").map((l) => JSON.parse(l.slice(6)));
    return { raw, events, modelCalls: nvidia.bodies.length - before };
  };
  return { ask, saved };
}

/**
 * 화면에 보이는 것: 파트 순서·글·도구 결과(실행마다 바뀌는 id 는 뺀다). 도구 인자 조각(tool-input-delta)은 캐시 적중 때
 * 없다: 화면은 도구 파트가 output-available 일 때만 그린다
 */
const screen = (events: Record<string, unknown>[]) =>
  events.filter((e) => /^(text|tool|data-ground)/.test(String(e.type)) && e.type !== "tool-input-delta")
    .map((e) => [e.type, e.delta, e.toolName, e.output]);

Deno.test("두 번째 같은 질문은 모델을 안 부르고, 같은 화면(도구 카드 → 근거 검사 통과 → 글)을 낸다", async () => {
  const db = memoryCacheDb();
  const s = setup(db);
  const first = await s.ask();
  assertEquals(first.modelCalls, 5);
  assertEquals([...db.rows.values()].filter((r) => r.kind === "chat").length, 5);
  const second = await s.ask();
  assertEquals(second.modelCalls, 0, second.raw);
  assert(second.events.some((e) => e.type === "text-delta" && e.delta.includes(ANSWER)), second.raw);
  assertEquals(screen(second.events), screen(first.events));
  const draft = second.events.find((e) => e.type === "text-start");
  const ground = second.events.find((e) => e.type === "data-ground");
  assertEquals(ground.data.data.draftId, draft.id);
  assertNotEquals(draft.id, first.events.find((e) => e.type === "text-start").id);
  const { request, rows } = s.saved[1];
  assertEquals([request.llm_calls, request.input_tokens, request.output_tokens, request.cache_hits], [5, 0, 0, 5]);
  assert(rows.filter((r) => r.kind !== "tool").every((r) => r.cached && r.usage_source === "cache"));
});

Deno.test("사용자 기준이나 보는 제품이 다르면 캐시가 맞지 않는다", async () => {
  const db = memoryCacheDb();
  await setup(db).ask();
  // 읽기와 첫 도구 고르기는 입력이 같아 맞지만, 기준이 다르면 도구 결과가 달라 그 뒤는 새로 부른다
  assertEquals((await setup(db, { rules: ["frag"] }).ask()).modelCalls, 3);
  // 보는 제품이 다르면 화면 맥락이 들어가는 읽기·도구 고르기·답은 새로 부른다(확인 입력에는 화면 맥락이 없다)
  assertEquals((await setup(db).ask({ context: { productId: "A000000002972" } })).modelCalls, 4);
});

Deno.test("근거 확인에 걸린 요청은 하나도 저장하지 않는다", async () => {
  const db = memoryCacheDb();
  const s = setup(db, { problems: [{ item: "understood", reason: "근거 없음" }] });
  await s.ask();
  assertEquals([...db.rows.values()].filter((r) => r.kind === "chat"), []);
});

Deno.test("캐시 DB 가 죽었거나 느려도 답은 나가고, 한 요청에서 한 번만 기다린다", async () => {
  const broken: CacheDb = { get: () => Promise.reject(new Error("표가 없다")), put: () => Promise.reject(new Error("표가 없다")) };
  const r = await setup(broken).ask();
  assert(r.raw.includes(ANSWER) && r.modelCalls === 5, r.raw);
  let gets = 0;
  let timer: ReturnType<typeof setTimeout> | undefined;
  const slow: CacheDb = {
    get: () => (gets++, new Promise((done) => timer = setTimeout(done, 2000, null))),
    put: () => Promise.resolve(),
  };
  const cache = new RequestCache(slow, "u1");
  const started = Date.now();
  assertEquals([await cache.lookup("p", "k"), await cache.lookup("p2", "k")], [null, null]);
  assert(Date.now() - started < 1000);
  assertEquals(gets, 1);
  clearTimeout(timer);
});

Deno.test("보류 목록: 버리면 안 쓰고, flush 전에는 아무것도 안 쓴다. 만료는 7일", async () => {
  const db = memoryCacheDb();
  const kept = new RequestCache(db, "u1");
  await kept.update("p", "k", [{ text: "x" }]);
  assertEquals(db.rows.size, 0);
  await kept.flush();
  const [row] = db.rows.values();
  assertEquals([row.kind, row.created_by], ["chat", "u1"]);
  assert(Date.parse(row.expires_at) - Date.now() > 6 * 86_400_000);
  assertEquals((await new RequestCache(db, "u2").lookup("p", "k"))?.[0].text, "x");
  assertEquals(await new RequestCache(db, "u2").lookup("p", "다른 옵션"), null);
  row.expires_at = new Date(Date.now() - 1000).toISOString();
  assertEquals(await new RequestCache(db, "u2").lookup("p", "k"), null);
  const dropped = new RequestCache(db, "u1");
  await dropped.update("q", "k", [{ text: "y" }]);
  dropped.discard();
  await dropped.flush();
  assertEquals(db.rows.size, 1);
});

Deno.test("임베딩 캐시: 질문(query)만, 글마다. 문서(passage)는 안 건드린다", async () => {
  const asked: string[][] = [];
  const fake = fakeEmbedder();
  const base: Embedder = (texts, kind) => (asked.push(texts), fake(texts, kind));
  const db = memoryCacheDb();
  const embed = cachedEmbedder(base, new RequestCache(db, "u1"));
  const [a] = await embed(["가"], "query");
  const meta = { tokens: 0, hits: 0 };
  const [a2, b] = await embed(["가", "나"], "query", meta);
  assertEquals([a2, b.length, meta.hits], [a, a.length, 1]);
  await embed(["가"], "passage");
  assertEquals(asked, [["가"], ["나"], ["가"]]);
});

Deno.test("LLM_CACHE=off 면 캐시를 만들지 않는다", () => {
  const client = {} as SupabaseClient;
  assertEquals(cacheDbFromEnv(client, () => "off"), null);
  assertEquals(cacheDbFromEnv(null, () => undefined), null);
  assert(cacheDbFromEnv(client, () => undefined));
});
