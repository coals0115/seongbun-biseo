// 옛 수집분(이번 변환을 거치지 않은 행)의 전성분에서 구성품 이름·잘린 조각을 뺀다. 행은 지우지 않는다.
//   python3 scripts/withkeys.py deno run -A scripts/clean-old-inci.ts [--dry]
import { isPartName, suspiciousNames } from "./build-products.ts";
import { supabaseAdmin } from "./lib/env.ts";

const db = supabaseAdmin();
const { data, error } = await db.from("products").select("id,inci").lt("collected_at", "2026-12-01");
if (error) throw new Error(error.message);
let changed = 0;
for (const r of (data ?? []) as { id: string; inci: string[] }[]) {
  const odd = new Set(suspiciousNames(r.inci));
  const inci = r.inci.filter((n) => !odd.has(n) && !isPartName(n));
  if (inci.length === r.inci.length || inci.length < 3) continue;
  changed++;
  console.log(r.id, "뺌:", r.inci.filter((n) => !inci.includes(n)).join(" | "));
  if (!Deno.args.includes("--dry")) {
    const { error: e } = await db.from("products").update({ inci }).eq("id", r.id);
    if (e) throw new Error(e.message);
  }
}
console.log(`옛 행 ${data?.length ?? 0}개 중 ${changed}개 고침`);
