// 로컬 스택(`supabase start`)이 떠 있을 때만 돈다. 클라우드 주소면 건너뛴다
import { fileURLToPath } from "node:url";
import { assert, assertEquals, assertRejects } from "@std/assert";
import { createClient } from "@supabase/supabase-js";
import type { SupabaseClient } from "@supabase/supabase-js";
import { loadProducts } from "../../_shared/core/testdata/load.ts";
import { memoryStore } from "./store.ts";
import { supabaseStore } from "./supabase_store.ts";

function localEnv(): { url: string; anon: string } | null {
  try {
    const out = new Deno.Command("supabase", {
      args: [
        "--workdir",
        fileURLToPath(new URL("../../../..", import.meta.url)),
        "status",
        "-o",
        "env",
      ],
      stdout: "piped",
      stderr: "piped",
    }).outputSync();
    if (!out.success) return null;
    const env: Record<string, string> = {};
    for (const line of new TextDecoder().decode(out.stdout).split("\n")) {
      const m = line.match(/^([A-Z_]+)="?(.*?)"?$/);
      if (m) env[m[1]] = m[2];
    }
    const url = env.API_URL;
    const anon = env.ANON_KEY;
    if (
      !url || !anon ||
      !["127.0.0.1", "localhost"].includes(new URL(url).hostname)
    ) return null;
    return { url, anon };
  } catch {
    return null;
  }
}

const env = localEnv();
const opts = {
  ignore: env === null,
  sanitizeOps: false,
  sanitizeResources: false,
};

async function anonUser(): Promise<SupabaseClient> {
  const c = createClient(env!.url, env!.anon, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { error } = await c.auth.signInAnonymously();
  if (error) throw error;
  return c;
}

Deno.test({
  name: "다른 사용자의 화장대는 못 본다",
  ...opts,
  fn: async () => {
    const a = await anonUser();
    const b = await anonUser();
    const { data: { user: ua } } = await a.auth.getUser();
    const row = { user_id: ua!.id, product_id: "A000000225217" };
    const { error } = await a.from("shelf_items").insert(row);
    if (error) throw error;
    try {
      assertEquals(await supabaseStore(a).shelfIds(), ["A000000225217"]);
      assertEquals(await supabaseStore(b).shelfIds(), []);
      assertEquals(await supabaseStore(b).userRules(), []);
    } finally {
      // 넣은 행을 지운다(본인 행이라 RLS 가 허락한다)
      const { error: del } = await a.from("shelf_items").delete().match(row);
      if (del) throw del;
    }
  },
});

Deno.test({
  name: "테스트 데이터 제품은 products({ cat })·전체 모두 메모리 저장소와 같고, 행이 Product 로 바뀐다",
  ...opts,
  fn: async () => {
    const c = await anonUser();
    const db = supabaseStore(c);
    const fixture = loadProducts();
    const mem = memoryStore(Object.values(fixture));
    // 로컬 DB 에는 평가(KR1)용 립·쿠션 제품도 들어 있어서 전체 개수가 아니라 테스트 데이터 id 만 비교한다
    const ids = (ps: { id: string }[]) => ps.map((p) => p.id).filter((id) => id in fixture).sort();
    assertEquals(ids(await db.products({ cat: "세럼" })), ids(await mem.products({ cat: "세럼" })));
    assertEquals(ids(await db.products()), ids(await mem.products()));
    assertEquals(ids(await mem.products()).length, Object.keys(fixture).length);
    const [p] = await db.productsByIds(["A000000225217"]);
    const [q] = await mem.productsByIds(["A000000225217"]);
    // 원본 표본에는 수집일이 없고 DB는 적재 때 받은 날짜를 함께 반환한다.
    const { asOf, ...product } = p;
    assert(/^\d{4}-\d{2}-\d{2}$/.test(asOf ?? ""));
    assertEquals(product, q);
    assertEquals(
      (await db.findProduct("goodsNo=A000000225217"))?.id,
      "A000000225217",
    );
  },
});

Deno.test({
  name: "searchDocs 는 RPC 를 부른다(임베딩 없는 문서는 안 나온다)",
  ...opts,
  fn: async () => {
    const c = await anonUser();
    const hits = await supabaseStore(c).searchDocs(
      new Array(2048).fill(0.01),
      5,
      ["paper"],
    );
    assert(Array.isArray(hits));
    for (const h of hits) assertEquals(h.kind, "paper");
  },
});

Deno.test("searchHybrid 는 hybrid_documents 를 검색어·벡터·kinds 와 함께 부른다", async () => {
  const calls: [string, Record<string, unknown>][] = [];
  const client = {
    rpc: (name: string, args: Record<string, unknown>) => {
      calls.push([name, args]);
      return Promise.resolve({ data: [{ id: "a#0", doc_id: "a", kind: "law", title: "T", url: "u", content: "c", similarity: "0.5" }], error: null });
    },
  } as unknown as SupabaseClient;
  const hits = await supabaseStore(client).searchHybrid("100%_'", [1, 2], 5);
  assertEquals(calls, [["hybrid_documents", { query_text: "100%_'", query_embedding: "[1,2]", k: 5, kinds: null }]]);
  assertEquals(hits, [{ id: "a#0", docId: "a", kind: "law", title: "T", url: "u", content: "c", similarity: 0.5 }]);
});

Deno.test("findProduct: DB 시간 제한(57014)에 걸리면 한 번만 다시 부른다(식은 DB 의 첫 이름 검색)", async () => {
  let calls = 0;
  const timeout = { data: null, error: { code: "57014", message: "canceling statement due to statement timeout" } };
  const client = (replies: unknown[]) => ({ rpc: () => Promise.resolve(replies[calls++]) }) as unknown as SupabaseClient;
  assertEquals(await supabaseStore(client([timeout, { data: [], error: null }])).findProduct("없는 세럼"), null);
  assertEquals(calls, 2);
  calls = 0;
  await assertRejects(() => supabaseStore(client([timeout, timeout])).findProduct("없는 세럼"), Error, "search_products");
  assertEquals(calls, 2);
});
