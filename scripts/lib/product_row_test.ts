import { assertEquals } from "jsr:@std/assert@1";
import raw from "../../supabase/functions/_shared/core/testdata/products.json" with { type: "json" };
import type { RawProduct } from "../../supabase/functions/_shared/core/mod.ts";
import { toProductRow } from "./product_row.ts";

function loadRaw(): Record<string, RawProduct> {
  return raw as unknown as Record<string, RawProduct>;
}

Deno.test("행은 정리된 전성분과 머리말 뗀 이름을 가진다", () => {
  const r = loadRaw()["A000000002972"]; // @ 구분자가 섞인 제품
  const row = toProductRow("A000000002972", r, "2026-11-22T00:00:00+09:00");
  assertEquals(row.inci.some((i) => i.includes("@")), false);
  assertEquals(row.id, "A000000002972");
  assertEquals(row.image_url, null);
  assertEquals(row.name, r.name);
  assertEquals(row.display_name, r.name.replace(/^(\s*\[[^\]]*\]\s*)+/, "").trim());
  assertEquals(row.inci_pct, r.inciPct);
  assertEquals(row.collected_at, "2026-11-22T00:00:00+09:00");
});

Deno.test("용량 없는 제품은 ml 이 null", () => {
  const entry = Object.entries(loadRaw()).find(([, r]) => r.ml === null);
  if (!entry) throw new Error("ml 이 null 인 제품이 테스트 데이터에 없다");
  const row = toProductRow(entry[0], entry[1], "2026-11-22T00:00:00+09:00");
  assertEquals(row.ml, null);
});
