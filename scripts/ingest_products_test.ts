import { assertEquals } from "jsr:@std/assert@1";
import { supabaseAdmin } from "./lib/env.ts";

const ROOT = new URL("..", import.meta.url).pathname;

async function stackUp(): Promise<boolean> {
  try {
    const out = await new Deno.Command("supabase", {
      args: ["--workdir", ROOT, "status"],
      stdout: "null",
      stderr: "null",
    }).output();
    return out.success;
  } catch {
    return false;
  }
}

const up = await stackUp();

async function runIngest(): Promise<string> {
  const out = await new Deno.Command(Deno.execPath(), {
    args: [
      "run", "-A", `${ROOT}scripts/ingest-products.ts`,
      `${ROOT}supabase/functions/_shared/core/testdata/products.json`,
      "--collected-at", "2026-11-22T00:00:00+09:00",
    ],
    stdout: "piped",
    stderr: "piped",
  }).output();
  const text = new TextDecoder().decode(out.stdout);
  if (!out.success) throw new Error(new TextDecoder().decode(out.stderr));
  return text;
}

async function count(): Promise<number> {
  const db = supabaseAdmin();
  const { count, error } = await db.from("products").select("*", { count: "exact", head: true });
  if (error) throw error;
  return count ?? -1;
}

Deno.test({
  name: "넣기 스크립트를 두 번 돌려도 products 는 283 행",
  ignore: !up,
  fn: async () => {
    assertEquals((await runIngest()).trim(), "products: 283 upserted");
    assertEquals(await count(), 283);
    assertEquals((await runIngest()).trim(), "products: 283 upserted");
    assertEquals(await count(), 283);
  },
});
