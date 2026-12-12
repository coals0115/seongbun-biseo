import { fileURLToPath } from "node:url";
import { assertEquals } from "jsr:@std/assert@1";
import raw from "../supabase/functions/_shared/core/testdata/products.json" with { type: "json" };
import { adminClient, isLocalUrl, localStackAdmin } from "./lib/env.ts";

const ROOT = fileURLToPath(new URL("..", import.meta.url));
const FIXTURE_IDS = Object.keys(raw);

/**
 * 셸에 클라우드 SUPABASE_URL·SUPABASE_SERVICE_ROLE_KEY 가 export 돼 있어도 로컬 스택에만 쓰도록,
 * `supabase status -o env` 에서 값을 읽어 자식 프로세스 env 에 덮어 넣는다. 로컬이 아니면 테스트를 건너뛴다.
 */
function resolveLocal(): { url: string; key: string } | null {
  let local: { url: string; key: string };
  try {
    local = localStackAdmin();
  } catch {
    console.log("로컬 Supabase 스택이 안 떠 있어 넣기 통합 테스트를 건너뛴다.");
    return null;
  }
  if (!isLocalUrl(local.url)) {
    console.log(`로컬 주소가 아니라서(${new URL(local.url).hostname}) 넣기 통합 테스트를 건너뛴다.`);
    return null;
  }
  return local;
}

const local = resolveLocal();

async function runIngest(url: string, key: string): Promise<string> {
  const out = await new Deno.Command(Deno.execPath(), {
    args: [
      "run", "-A", `${ROOT}scripts/ingest-products.ts`,
      `${ROOT}supabase/functions/_shared/core/testdata/products.json`,
      "--collected-at", "2026-11-22T00:00:00+09:00",
    ],
    env: { SUPABASE_URL: url, SUPABASE_SERVICE_ROLE_KEY: key },
    stdout: "piped",
    stderr: "piped",
  }).output();
  const text = new TextDecoder().decode(out.stdout);
  if (!out.success) throw new Error(new TextDecoder().decode(out.stderr));
  return text;
}

Deno.test({
  name: "넣기 스크립트를 두 번 돌려도 products 행 수가 같고 283개 id 가 모두 있다",
  ignore: local === null,
  fn: async () => {
    const { url, key } = local!;
    const db = adminClient(url, key);
    const count = async () => {
      const { count, error } = await db.from("products").select("*", { count: "exact", head: true });
      if (error) throw error;
      return count ?? -1;
    };

    assertEquals((await runIngest(url, key)).trim(), "products: 283 upserted");
    const before = await count();
    assertEquals((await runIngest(url, key)).trim(), "products: 283 upserted");
    assertEquals(await count(), before);

    const { data, error } = await db.from("products").select("id").in("id", FIXTURE_IDS);
    if (error) throw error;
    assertEquals(new Set(data.map((r) => r.id)).size, FIXTURE_IDS.length);
  },
});
