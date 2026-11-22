import type { RawProduct } from "../supabase/functions/_shared/core/mod.ts";
import { supabaseAdmin } from "./lib/env.ts";
import { toProductRow } from "./lib/product_row.ts";

const BATCH = 500;

const args = Deno.args;
const path = args.find((a) => !a.startsWith("--"));
const i = args.indexOf("--collected-at");
const collectedAt = i >= 0 ? args[i + 1] : new Date().toISOString();
if (!path) {
  console.error("사용법: deno run -A scripts/ingest-products.ts <제품 JSON 경로> [--collected-at 2026-11-22T00:00:00+09:00]");
  Deno.exit(1);
}
if (!collectedAt || Number.isNaN(Date.parse(collectedAt))) {
  console.error(`--collected-at 값이 날짜가 아니다: ${collectedAt}`);
  Deno.exit(1);
}

const raw = JSON.parse(await Deno.readTextFile(path)) as Record<string, RawProduct>;
const rows = Object.entries(raw).map(([id, r]) => toProductRow(id, r, collectedAt));
const db = supabaseAdmin();

for (let s = 0; s < rows.length; s += BATCH) {
  const { error } = await db.from("products").upsert(rows.slice(s, s + BATCH), { onConflict: "id" });
  if (error) {
    console.error(`upsert 실패 (행 ${s}부터): ${error.message}`);
    Deno.exit(1);
  }
}
console.log(`products: ${rows.length} upserted`);
