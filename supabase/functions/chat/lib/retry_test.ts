import { assertEquals, assertRejects } from "@std/assert";
import { nvidiaChat } from "./chat_model.ts";
import { EMBED_DIM, nvidiaEmbedder } from "./embed.ts";
import { HttpError, retryingFetch, withRetry } from "./retry.ts";

/** 쉰 시간을 적고 바로 넘어가는 sleep. random 은 1(상한 그대로) */
const clock = () => {
  const waits: number[] = [];
  return { waits, opts: { sleep: (ms: number) => (waits.push(ms), Promise.resolve()), random: () => 1 } };
};

const failing = (...errors: Error[]) => {
  let calls = 0;
  return {
    get calls() {
      return calls;
    },
    run: () => {
      const e = errors[calls++];
      return e ? Promise.reject(e) : Promise.resolve("ok");
    },
  };
};

Deno.test("withRetry: 503 은 지수 상한(500, 1000ms) 안에서 두 번까지 다시 부른다", async () => {
  const c = clock();
  const f = failing(new HttpError(503), new HttpError(503));
  assertEquals(await withRetry(f.run, c.opts), "ok");
  assertEquals([f.calls, c.waits], [3, [500, 1000]]);
  const three = failing(new HttpError(503), new HttpError(503), new HttpError(503));
  await assertRejects(() => withRetry(three.run, clock().opts), HttpError);
  assertEquals(three.calls, 3);
});

Deno.test("withRetry: 대기는 0 과 상한 사이 무작위(full jitter)", async () => {
  const c = clock();
  await withRetry(failing(new HttpError(500), new HttpError(502)).run, { ...c.opts, random: () => 0.5 });
  assertEquals(c.waits, [250, 500]);
});

Deno.test("withRetry: 429 는 Retry-After 만큼 쉰다. 너무 길면 기다리지 않고 실패", async () => {
  const c = clock();
  assertEquals(await withRetry(failing(new HttpError(429, 2000)).run, c.opts), "ok");
  assertEquals(c.waits, [2000]);
  const long = failing(new HttpError(429, 60_000));
  await assertRejects(() => withRetry(long.run, clock().opts), HttpError);
  assertEquals(long.calls, 1);
});

Deno.test("withRetry: 400·401 과 모르는 오류는 바로 실패, 시간 초과는 다시", async () => {
  for (const e of [new HttpError(400), new HttpError(401), new Error("몰라")]) {
    const f = failing(e);
    await assertRejects(() => withRetry(f.run, clock().opts));
    assertEquals(f.calls, 1);
  }
  const slow = failing(new DOMException("t", "TimeoutError"));
  assertEquals(await withRetry(slow.run, clock().opts), "ok");
  assertEquals(slow.calls, 2);
});

Deno.test("withRetry: 이미 오래 걸렸으면 더 부르지 않는다", async () => {
  let now = 0;
  const f = failing(new HttpError(503), new HttpError(503));
  await assertRejects(() => withRetry(() => (now += 30_000, f.run()), { ...clock().opts, now: () => now }), HttpError);
  assertEquals(f.calls, 1);
});

const replies = (...list: (() => Response)[]) => {
  let calls = 0;
  const fetch = (() => Promise.resolve(list[Math.min(calls++, list.length - 1)]())) as typeof globalThis.fetch;
  return { fetch, count: () => calls };
};
const status = (code: number, headers: Record<string, string> = {}) => () => new Response("x", { status: code, headers });

Deno.test("retryingFetch: 429(Retry-After 초) 뒤 성공, 끝까지 실패하면 마지막 응답을 돌려준다", async () => {
  const c = clock();
  const ok = replies(status(429, { "retry-after": "1" }), status(200));
  const res = await retryingFetch({ fetch: ok.fetch, ...c.opts })("http://x");
  assertEquals([res.status, ok.count(), c.waits], [200, 2, [1000]]);
  await res.body?.cancel();
  const bad = replies(status(503));
  const last = await retryingFetch({ fetch: bad.fetch, ...clock().opts })("http://x");
  assertEquals([last.status, bad.count()], [503, 3]);
  await last.body?.cancel();
});

Deno.test("retryingFetch: 400 은 한 번만", async () => {
  const f = replies(status(400));
  const res = await retryingFetch({ fetch: f.fetch, ...clock().opts })("http://x");
  assertEquals([res.status, f.count()], [400, 1]);
  await res.body?.cancel();
});

const completion = () =>
  new Response(
    JSON.stringify({ id: "1", object: "chat.completion", model: "m", choices: [{ index: 0, finish_reason: "stop", message: { role: "assistant", content: "네" } }] }),
    { headers: { "content-type": "application/json" } },
  );

Deno.test("nvidiaChat: 재시도는 한 곳에서만(요청 3번이 최대, LangChain·SDK 재시도와 곱해지지 않는다)", async () => {
  const ok = replies(status(503), completion);
  const model = nvidiaChat("k", 0, { fetch: ok.fetch, ...clock().opts });
  assertEquals((await model.invoke("안녕")).content, "네");
  assertEquals(ok.count(), 2);
  const down = replies(status(503));
  await assertRejects(() => nvidiaChat("k", 0, { fetch: down.fetch, ...clock().opts }).invoke("안녕"));
  assertEquals(down.count(), 3);
  const bad = replies(status(400));
  await assertRejects(() => nvidiaChat("k", 0, { fetch: bad.fetch, ...clock().opts }).invoke("안녕"));
  assertEquals(bad.count(), 1);
});

Deno.test("nvidiaEmbedder: 503 은 다시 부른다", async () => {
  const vector = () => Response.json({ data: [{ index: 0, embedding: new Array(EMBED_DIM).fill(0) }] });
  const f = replies(status(503), vector);
  const out = await nvidiaEmbedder("k", { fetch: f.fetch, ...clock().opts })(["a"], "query");
  assertEquals([out.length, f.count()], [1, 2]);
});
