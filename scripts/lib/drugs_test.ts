import { assertEquals, assertThrows } from "jsr:@std/assert@1";
import fixture from "../data/drug_fixture.json" with { type: "json" };
import { extractItems, filterAcneScar } from "./drugs.ts";

Deno.test("응답 body.items 를 꺼낸다(배열·{item} 둘 다)", () => {
  assertEquals(extractItems(fixture).length, 6);
  assertEquals(extractItems({ body: { items: { item: [{ ITEM_SEQ: "a" }] } } }).length, 1);
  assertEquals(extractItems({ body: { items: "" } }).length, 0);
});

Deno.test("오류 응답은 던진다", () => {
  assertThrows(() => extractItems({ header: { resultCode: "30", resultMsg: "SERVICE KEY ERROR" } }), Error, "30");
});

Deno.test("외용제이면서 여드름·흉터·상처 효능만, 전문의약품은 뺀다", () => {
  const rows = filterAcneScar(extractItems(fixture), "2026-11-23T00:00:00+09:00");
  assertEquals(rows.map((r) => r.id), ["FIX0001", "FIX0002", "FIX0003"]);
  const r = rows[0];
  assertEquals(r.name, "가짜흉터겔");
  assertEquals(r.company, "가짜제약(주)");
  assertEquals(r.class, "일반의약품");
  assertEquals(r.ingredients, "양파추출물");
  assertEquals(r.efficacy, "수술 및 외상 후 흉터의 치료");
  assertEquals(r.updated_at, "2026-11-23T00:00:00+09:00");
});
