// hybrid_documents 마이그레이션을 메모리 Postgres(PGlite + pgvector)에 올려 본다. 프로젝트 DB 는 건드리지 않는다.
// 처음 실행은 npm 을 받는다. chat/deno.lock 을 바꾸지 않게 --no-lock 으로 돌린다:
//   deno test --allow-all --no-lock --config supabase/functions/chat/deno.json scripts/eval/
import { assert, assertAlmostEquals, assertEquals } from "@std/assert";
import { PGlite } from "npm:@electric-sql/pglite@0.6.3";
import { vector } from "npm:@electric-sql/pglite-pgvector@0.1.3";

const MIGRATION = new URL("../../supabase/migrations/20261211010000_hybrid.sql", import.meta.url);

/** 앞 두 칸만 쓰는 2048차원 벡터 */
const vec = (x: number, y: number) => JSON.stringify([x, y, ...new Array(2046).fill(0)]);

interface Row {
  id: string;
  doc_id: string;
  kind: string;
  title: string;
  url: string;
  content: string;
  similarity: number;
}

async function setup() {
  const db = new PGlite({ extensions: { vector } });
  await db.exec(`
    create schema extensions;
    create extension vector with schema extensions;
    create role anon;
    create role authenticated;
    create table public.documents (
      id text primary key, doc_id text not null, kind text not null, title text not null, url text not null,
      pmid text, chunk int not null, content text not null, embedding extensions.halfvec(2048)
    );
    grant select on public.documents to anon, authenticated;
    grant usage on schema extensions to anon, authenticated;
  `);
  const docs: [string, string, string, string | null, string, string | null][] = [
    ["near#0", "paper", "Retinol and wrinkles", "111", "retinol improves wrinkles", vec(1, 0)],
    ["mid#0", "service", "비타민C 정리", null, "비타민C 는 색소를 막아요", vec(0.8, 0.6)],
    ["far#0", "law", "별표 2", null, "17 리날룰 78-70-6, 21 리모넨 5989-27-5. 0.01% 초과", vec(0, 1)],
    ["pm#0", "paper", "Acne guideline", "38300170", "guidelines of care for acne", vec(0.1, 0.99)],
    ["noemb#0", "law", "임베딩 없음", null, "리모넨", null],
  ];
  for (const [id, kind, title, pmid, content, embedding] of docs) {
    await db.query(
      "insert into public.documents values ($1,$2,$3,$4,$5,$6,0,$7,$8)",
      [id, id.split("#")[0], kind, title, `https://x/${id}`, pmid, content, embedding],
    );
  }
  await db.exec(await Deno.readTextFile(MIGRATION));
  return db;
}

Deno.test({ name: "hybrid_documents", sanitizeOps: false, sanitizeResources: false }, async (t) => {
  const db = await setup();
  const run = async (q: string | null, v = vec(1, 0), k = 5, kinds: string[] | null = null) =>
    (await db.query<Row>("select * from public.hybrid_documents($1, $2::extensions.halfvec(2048), $3, $4)", [q, v, k, kinds])).rows;
  const ids = (rows: Row[]) => rows.map((r) => r.id);

  await t.step("낱말이 하나도 안 걸리면 벡터 순서 그대로, 열 모양은 match_documents 와 같다", async () => {
    const rows = await run("zzzz");
    assertEquals(ids(rows), ["near#0", "mid#0", "pm#0", "far#0"]);
    assertEquals(Object.keys(rows[0]), ["id", "doc_id", "kind", "title", "url", "content", "similarity"]);
  });

  await t.step("벡터가 먼 문서도 낱말이 맞으면 올라오고, similarity 는 코사인 값이다", async () => {
    const rows = await run("CAS 78-70-6 은?");
    assertEquals(rows[0].id, "far#0");
    assertAlmostEquals(rows[0].similarity, 0, 1e-3);
    assertAlmostEquals(rows.find((r) => r.id === "mid#0")!.similarity, 0.8, 1e-3);
  });

  await t.step("한국어 조사를 떼고 찾는다", async () => {
    for (const q of ["리모넨은", "리모넨이랑", "리날룰이에요"]) assertEquals((await run(q))[0].id, "far#0", q);
  });

  await t.step("pmid 열도 낱말 검색 대상이다", async () => {
    assertEquals((await run("PMID 38300170"))[0].id, "pm#0");
  });

  await t.step("%, _, 따옴표, 역슬래시, 빈 글, null, 긴 글에도 오류가 없다", async () => {
    for (const q of ["%", "_", "100%_", "'; drop table documents; --", '"리모넨"', "a\\b %%__", "", null, "가".repeat(5000)]) {
      assertEquals((await run(q)).length, 4, String(q).slice(0, 20));
    }
    // % 는 와일드카드가 아니라 글자다: 「0.01%」 는 far 에만 있다
    assertEquals((await run("0.01%"))[0].id, "far#0");
  });

  await t.step("kinds 로 거르고, k 는 1-20 으로 자른다", async () => {
    assertEquals(ids(await run("리모넨", vec(1, 0), 5, ["paper"])), ["near#0", "pm#0"]);
    assertEquals((await run("x", vec(1, 0), 0)).length, 1);
    assertEquals((await run("x", vec(1, 0), 100000)).length, 4);
  });

  await t.step("security invoker 이고 anon·authenticated 가 부를 수 있다", async () => {
    const r = await db.query<{ prosecdef: boolean; anon: boolean; auth: boolean }>(`
      select p.prosecdef,
        has_function_privilege('anon', p.oid, 'execute') as anon,
        has_function_privilege('authenticated', p.oid, 'execute') as auth
      from pg_proc p where p.proname = 'hybrid_documents'`);
    assertEquals(r.rows, [{ prosecdef: false, anon: true, auth: true }]);
    await db.exec("set role anon");
    assert((await run("리모넨")).length > 0);
    await db.exec("reset role");
  });

  await db.close();
});
