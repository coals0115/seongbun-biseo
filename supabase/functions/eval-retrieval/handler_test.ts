// 실행: deno test --allow-all --config supabase/functions/chat/deno.json supabase/functions/eval-retrieval/
import { assert, assertEquals } from "@std/assert";
import { fakeEmbedder } from "../chat/lib/embed.ts";
import { memoryStore } from "../chat/lib/store.ts";
import type { DocHit } from "../chat/lib/store.ts";
import { type EvalDeps, makeEvalHandler } from "./handler.ts";

const fake = fakeEmbedder();
const TOKEN = "t".repeat(32);

async function deps(over: Partial<EvalDeps> = {}): Promise<EvalDeps> {
  const [va, vb] = await fake(["레티놀 주름", "리날룰 표시"], "passage");
  const doc = (id: string, content: string, vec: number[]) => ({
    id: `${id}#0`, docId: id, kind: "paper", title: id, url: `https://${id}`, content, similarity: 0, vec,
  });
  return {
    token: TOKEN,
    store: memoryStore([], [doc("a", "레티놀 주름", va), doc("b", "리날룰 표시", vb)]),
    embed: fake,
    rerank: (_q: string, hits: DocHit[]) => Promise.resolve([...hits].reverse()),
    corpus: () => Promise.resolve([{ id: "a#0", title: "a", content: "레티놀 주름" }]),
    ...over,
  };
}

const call = async (d: EvalDeps, body: unknown, auth: string | null = `Bearer ${TOKEN}`, method = "POST") => {
  const res = await makeEvalHandler(d)(
    new Request("http://x/eval-retrieval", {
      method,
      headers: auth === null ? {} : { authorization: auth },
      ...(method === "POST" ? { body: typeof body === "string" ? body : JSON.stringify(body) } : {}),
    }),
  );
  return { status: res.status, json: await res.json() };
};

Deno.test("토큰이 없거나 틀리면 401. EVAL_TOKEN 을 안 정했으면 누구도 못 부른다", async () => {
  const d = await deps();
  const body = { query: "레티놀", mode: "vector" };
  for (const auth of [null, "", "Bearer ", "Bearer wrong", TOKEN]) assertEquals((await call(d, body, auth)).status, 401, String(auth));
  for (const token of [undefined, ""]) {
    assertEquals((await call(await deps({ token }), body, "Bearer ")).status, 401);
    assertEquals((await call(await deps({ token }), body, "Bearer undefined")).status, 401);
  }
});

Deno.test("POST 가 아니면 405, 모르는 mode·빈 query·깨진 JSON 은 400", async () => {
  const d = await deps();
  assertEquals((await call(d, null, `Bearer ${TOKEN}`, "GET")).status, 405);
  for (const body of ["{", { mode: "x", query: "a" }, { mode: "vector", query: " " }, { mode: "vector" }]) {
    assertEquals((await call(d, body)).status, 400, JSON.stringify(body));
  }
});

Deno.test("vector·rerank: 서비스의 searchEvidence 순위 목록과 최고 유사도·걸린 시간", async () => {
  const d = await deps();
  const v = await call(d, { query: "레티놀 주름", mode: "vector" });
  assertEquals(v.status, 200);
  assertEquals(v.json.hits.map((h: { docId: string }) => h.docId), ["a", "b"]);
  assert(Math.abs(v.json.topSimilarity - 1) < 1e-9);
  assertEquals(v.json.rerankFailed, false);
  assert(typeof v.json.ms === "number");
  const r = await call(d, { query: "레티놀 주름", mode: "rerank" });
  assertEquals(r.json.hits.map((h: { docId: string }) => h.docId), ["b", "a"]);
  const h = await call(d, { query: "리날룰", mode: "hybrid" });
  assertEquals(h.json.hits[0].docId, "b");
});

Deno.test("리랭킹이 실패하면 검색 순서를 주되 rerankFailed 로 알린다", async () => {
  const original = console.error;
  console.error = () => {};
  try {
    const d = await deps({ rerank: () => Promise.reject(new Error("boom")) });
    const r = await call(d, { query: "레티놀 주름", mode: "rerank" });
    assertEquals([r.status, r.json.rerankFailed, r.json.hits.length], [200, true, 2]);
  } finally {
    console.error = original;
  }
});

Deno.test("임베딩이 실패하면 502 와 까닭", async () => {
  const d = await deps({ embed: () => Promise.reject(new Error("NVIDIA 임베딩 실패: HTTP 429")) });
  const r = await call(d, { query: "레티놀", mode: "vector" });
  assertEquals([r.status, r.json.error], [502, "NVIDIA 임베딩 실패: HTTP 429"]);
});

Deno.test("corpus: 러너가 평가셋 정답이 실제 DB 에 있는지 대조할 조각 목록", async () => {
  const r = await call(await deps(), { mode: "corpus" });
  assertEquals(r.json, { docs: [{ id: "a#0", title: "a", content: "레티놀 주름" }] });
});
