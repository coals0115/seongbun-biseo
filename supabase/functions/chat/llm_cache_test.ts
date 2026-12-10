// 13주차 응답 캐시: 같은 입력이면 모델을 다시 부르지 않는다. 실패한 요청의 초안은 남기지 않는다
import { assert, assertEquals, assertFalse, assertNotEquals } from "@std/assert";
import { AIMessage } from "@langchain/core/messages";
import type { SupabaseClient } from "@supabase/supabase-js";
import { loadProducts } from "../_shared/core/testdata/load.ts";
import type { RuleId } from "../_shared/core/mod.ts";
import { makeHandler } from "./handler.ts";
import type { Llm } from "./handler.ts";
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

function setup(db: CacheDb, opts: { unsupported?: string[]; rules?: RuleId[] } = {}) {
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
  assertEquals(first.modelCalls, 3);
  assertEquals([...db.rows.values()].filter((r) => r.kind === "chat").length, 3);
  const second = await s.ask();
  assertEquals(second.modelCalls, 0, second.raw);
  assert(second.events.some((e) => e.type === "text-delta" && e.delta === ANSWER), second.raw);
  assertEquals(screen(second.events), screen(first.events));
  const draft = second.events.find((e) => e.type === "text-start");
  const ground = second.events.find((e) => e.type === "data-ground");
  assertEquals(ground.data.data.draftId, draft.id);
  assertNotEquals(draft.id, first.events.find((e) => e.type === "text-start").id);
  const { request, rows } = s.saved[1];
  assertEquals([request.llm_calls, request.input_tokens, request.output_tokens, request.cache_hits], [3, 0, 0, 4]);
  assert(rows.filter((r) => r.kind !== "tool").every((r) => r.cached && r.usage_source === "cache"));
});

Deno.test("사용자 기준이나 보는 제품이 다르면 캐시가 맞지 않는다", async () => {
  const db = memoryCacheDb();
  await setup(db).ask();
  // 첫 호출(도구 고르기)은 입력이 같아 맞지만, 기준이 다르면 도구 결과가 달라 답·검사는 새로 부른다
  assertEquals((await setup(db, { rules: ["frag"] }).ask()).modelCalls, 2);
  // 보는 제품이 다르면 에이전트 호출 둘은 새로 부른다(근거 검사는 입력에 화면 맥락이 없어 답·도구 결과가 같으면 맞는다)
  assertEquals((await setup(db).ask({ context: { productId: "A000000002972" } })).modelCalls, 2);
});

Deno.test("근거 검사에 떨어진 요청은 하나도 저장하지 않는다", async () => {
  const db = memoryCacheDb();
  const s = setup(db, { unsupported: [ANSWER] });
  await s.ask();
  assertEquals([...db.rows.values()].filter((r) => r.kind === "chat"), []);
});

Deno.test("캐시 DB 가 죽었거나 느려도 답은 나가고, 한 요청에서 한 번만 기다린다", async () => {
  const broken: CacheDb = { get: () => Promise.reject(new Error("표가 없다")), put: () => Promise.reject(new Error("표가 없다")) };
  const r = await setup(broken).ask();
  assert(r.raw.includes(ANSWER) && r.modelCalls === 3, r.raw);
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

Deno.test("톤 대화: 대조에 떨어진 초안은 저장하지 않고, 통과하면 저장한다", async () => {
  const { ScriptedChatModel } = await import("./lib/scripted_model.ts");
  const json = (x: unknown) => new AIMessage(JSON.stringify(x));
  const run = async (verdicts: boolean[]) => {
    const db = memoryCacheDb();
    let flushed = true;
    const model = new ScriptedChatModel(verdicts.map(() => json({ found: "yes", text: "5%를 써 보세요.", sources: [1], branch: "none" })));
    const checker = new ScriptedChatModel([
      json({ action: "search", query: "누런기", text: "", question: "", options: [] }),
      ...verdicts.map((ok) => json({ ok, problem: ok ? "" : "근거에 없어요" })),
    ]);
    const llm: Llm = {
      model,
      checker,
      embed: fakeEmbedder(),
      llmRoute: () => Promise.resolve(null),
      // 대본 모델은 캐시를 거치지 않는다. 여기서는 보류 목록이 버려졌는지만 본다
      cached: (cache) => {
        cache.update("p", "k", [{ text: "초안" }]);
        return { model, checker, llmRoute: () => Promise.resolve(null) };
      },
    };
    const h = makeHandler({
      auth: () => Promise.resolve({ client: {} as SupabaseClient, userId: "u1" }),
      store: () => memoryStore(PRODUCTS, [], { rules: [], shelf: [] }),
      llm,
      cache: db,
    });
    const res = await h(
      new Request("http://localhost/chat", {
        method: "POST",
        headers: { Authorization: "Bearer x" },
        body: JSON.stringify({ messages: [{ id: "u", role: "user", parts: [{ type: "text", text: "누런 느낌이라 피부톤이 고민이야" }] }] }),
      }),
    );
    const raw = await res.text();
    assertFalse(raw.includes("nocache"), "내부 신호는 화면에 안 간다");
    flushed = [...db.rows.values()].some((r) => r.kind === "chat");
    return flushed;
  };
  assertEquals(await run([true]), true);
  assertEquals(await run([false, true]), false);
});
