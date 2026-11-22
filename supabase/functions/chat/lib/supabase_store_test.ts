// 로컬 스택(`supabase start`)이 떠 있을 때만 돈다. 클라우드 주소면 건너뛴다
import { assert, assertEquals } from "@std/assert";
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
        new URL("../../../..", import.meta.url).pathname,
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
  name: "products({ cat }) 개수가 메모리 저장소와 같고, 행이 Product 로 바뀐다",
  ...opts,
  fn: async () => {
    const c = await anonUser();
    const db = supabaseStore(c);
    const mem = memoryStore(Object.values(loadProducts()));
    const [dbSerum, memSerum] = [
      await db.products({ cat: "세럼" }),
      await mem.products({ cat: "세럼" }),
    ];
    assertEquals(dbSerum.length, memSerum.length);
    assertEquals((await db.products()).length, (await mem.products()).length);
    const [p] = await db.productsByIds(["A000000225217"]);
    const [q] = await mem.productsByIds(["A000000225217"]);
    assertEquals(p, q);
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
