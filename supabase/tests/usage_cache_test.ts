// 20261211020000_usage_cache.sql 을 PGlite(브라우저용 Postgres)에서 돌려 본다. Docker 없이:
//   deno test --allow-all --no-lock --config supabase/functions/read-label/deno.json supabase/tests/
import { PGlite } from "npm:@electric-sql/pglite@0.3.14";
import { assert, assertEquals, assertRejects } from "jsr:@std/assert@1.0.19";

const ADMIN = "00000000-0000-0000-0000-00000000000a";
const USER = "00000000-0000-0000-0000-00000000000b";
const REQ = "00000000-0000-0000-0000-0000000000f1";

/** Supabase 흉내: 역할, auth.uid(), 그리고 새 표·함수를 모두에게 여는 기본 권한(마이그레이션이 직접 거둬야 한다) */
const SUPABASE = `
  create role anon; create role authenticated; create role service_role bypassrls;
  create schema auth;
  create table auth.users (id uuid primary key);
  create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('test.uid', true), '')::uuid $$;
  grant usage on schema auth, public to anon, authenticated, service_role;
  alter default privileges in schema public grant all on tables to anon, authenticated, service_role;
  alter default privileges in schema public grant execute on functions to anon, authenticated, service_role;
`;

async function fresh() {
  const db = new PGlite();
  await db.exec(SUPABASE);
  await db.exec(await Deno.readTextFile(new URL("../migrations/20261211020000_usage_cache.sql", import.meta.url)));
  await db.exec(`insert into auth.users values ('${ADMIN}'), ('${USER}'); insert into app_admins values ('${ADMIN}');`);
  /** 역할과 로그인 사용자를 바꿔 한 문장을 돌린다 */
  const as = async (role: string, uid: string, sql: string) => {
    await db.exec(`set role ${role}; set test.uid = '${uid}';`);
    try {
      return (await db.query<Record<string, unknown>>(sql)).rows;
    } finally {
      await db.exec("reset role; reset test.uid;");
    }
  };
  return { db, as };
}

Deno.test("새 표와 캐시 읽기 함수는 anon·authenticated 가 못 쓴다", async () => {
  const { as, db } = await fresh();
  for (const role of ["anon", "authenticated"]) {
    for (const table of ["llm_cache", "ask_requests", "llm_usage", "model_prices", "app_admins"]) {
      await assertRejects(() => as(role, USER, `select * from ${table}`), Error, "permission denied", `${role} ${table}`);
    }
    await assertRejects(() => as(role, USER, "select llm_cache_get('k')"), Error, "permission denied");
  }
  await assertRejects(() => as("anon", "", "select ops_summary()"), Error, "permission denied");
  await assertRejects(() => as("anon", "", "select erase_my_cache()"), Error, "permission denied");
  await assertRejects(() => as("anon", "", "select my_chat_tokens()"), Error, "permission denied");
  await db.close();
});

Deno.test("ops_summary: 운영자가 아니면 42501, 데이터가 없으면 0 과 빈 배열", async () => {
  const { as, db } = await fresh();
  const e = await assertRejects(() => as("authenticated", USER, "select ops_summary()"));
  assertEquals((e as { code?: string }).code, "42501");
  const [row] = await as("authenticated", ADMIN, "select ops_summary(3) as s");
  // deno-lint-ignore no-explicit-any
  const s = row.s as any;
  assertEquals(s.days.length, 3);
  assertEquals([s.days[2].requests, s.days[2].ms_p50, s.days[2].cost_usd], [0, 0, 0]);
  assertEquals([s.total.requests, s.total.calls, s.purposes, s.tools, s.recent_errors], [0, 0, [], [], []]);
  await db.close();
});

Deno.test("ops_summary: 요청·오류·토큰·캐시 적중·비용·목적·도구·최근 오류", async () => {
  const { as, db } = await fresh();
  await as(
    "service_role",
    "",
    `insert into ask_requests (id, user_id, fn, route, status, ms_total, input_tokens, output_tokens) values
      ('${REQ}', '${USER}', 'chat', 'evidence', 'ok', 1000, 2000000, 1000000),
      (gen_random_uuid(), '${USER}', 'chat', 'category', 'error', 3000, 0, 0),
      (gen_random_uuid(), '${USER}', 'chat', null, 'limited', 0, 0, 0)`,
  );
  await as(
    "service_role",
    "",
    `insert into llm_usage (request_id, user_id, kind, name, purpose, model, input_tokens, output_tokens, cached, ms, error) values
      ('${REQ}', '${USER}', 'llm', 'agent', 'agent', 'nvidia/nemotron-3.5-super-vl-120b-a12b', 2000000, 1000000, false, 100, null),
      ('${REQ}', '${USER}', 'llm', 'ground', 'ground', 'nvidia/nemotron-3.5-super-vl-120b-a12b', 0, 0, true, 5, null),
      ('${REQ}', '${USER}', 'tool', 'findCategory', 'tools', '', 0, 0, false, 40, null),
      ('${REQ}', '${USER}', 'tool', 'findCategory', 'tools', '', 0, 0, false, 60, 'Error')`,
  );
  const [row] = await as("authenticated", ADMIN, "select ops_summary() as s");
  // deno-lint-ignore no-explicit-any
  const s = row.s as any;
  const today = s.days.at(-1);
  assertEquals([today.requests, today.errors, today.limited, today.ms_p50], [3, 1, 1, 2000]);
  assertEquals([today.calls, today.cache_hits, today.input_tokens, today.output_tokens], [2, 1, 2000000, 1000000]);
  // 2M × $0.15 + 1M × $0.50
  assertEquals(s.total.cost_usd, 0.8);
  assertEquals(s.purposes, [{ purpose: "agent", tokens: 3000000, calls: 1 }, { purpose: "ground", tokens: 0, calls: 1 }]);
  assertEquals(s.tools, [{ name: "findCategory", calls: 2, errors: 1, ms_p50: 50 }]);
  assertEquals([s.recent_errors.length, s.recent_errors[0].route, s.recent_errors[0].status], [1, "category", "error"]);
  const [mine] = await as("authenticated", USER, "select my_chat_tokens() as n");
  assertEquals(Number(mine.n), 3000000);
  const [other] = await as("authenticated", ADMIN, "select my_chat_tokens() as n");
  assertEquals(Number(other.n), 0);
  await db.close();
});

Deno.test("캐시: 만료 행은 없는 것, 적중 수를 세고, erase_my_cache 는 내 행만 지운다", async () => {
  const { as, db } = await fresh();
  await as(
    "service_role",
    "",
    `insert into llm_cache (key, kind, value, created_by, expires_at) values
      ('mine', 'chat', '[1]', '${USER}', now() + interval '1 day'),
      ('old', 'chat', '[2]', '${USER}', now() - interval '1 second'),
      ('theirs', 'embed', '[3]', '${ADMIN}', now() + interval '1 day')`,
  );
  const get = async (key: string) => (await as("service_role", "", `select llm_cache_get('${key}') as v`))[0].v;
  assertEquals([await get("mine"), await get("old"), await get("none")], [[1], null, null]);
  assertEquals((await db.query<{ hits: number }>("select hits from llm_cache where key = 'mine'")).rows[0].hits, 1);
  await as("authenticated", USER, "select erase_my_cache()");
  const left = (await db.query<{ key: string }>("select key from llm_cache order by key")).rows.map((r) => r.key);
  assertEquals(left, ["theirs"]);
  assert(left.length === 1);
  await db.close();
});
