import { assertEquals, assertThrows } from "jsr:@std/assert@1";
import fixture from "../data/drug_fixture.json" with { type: "json" };
import { extractItems, fetchAllPages, filterAcneScar, maskKey, parseApiBody } from "./drugs.ts";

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

Deno.test("키를 날것·encodeURIComponent·URLSearchParams 모양 모두 가린다", () => {
  const key = "ab+c/d=e==";
  const u = new URL("https://x.test/");
  u.searchParams.set("serviceKey", key);
  const text = `raw ${key} enc ${encodeURIComponent(key)} url ${u.toString()}`;
  const masked = maskKey(text, key);
  assertEquals(masked.includes(key), false);
  assertEquals(masked.includes(encodeURIComponent(key)), false);
  assertEquals(masked.includes(u.searchParams.toString().split("=").slice(1).join("=")), false);
  assertEquals(masked.includes("***"), true);
});

Deno.test("JSON 이 아닌 응답(XML 오류)은 앞 200자를 키 가린 채 오류로 던진다", () => {
  const key = "SECRET+KEY/=";
  const xml = `<OpenAPI_ServiceResponse><cmmMsgHeader><errMsg>SERVICE ERROR</errMsg>` +
    `<returnAuthMsg>SERVICE_KEY_IS_NOT_REGISTERED_ERROR ${encodeURIComponent(key)}</returnAuthMsg>` +
    `</cmmMsgHeader></OpenAPI_ServiceResponse>` + "x".repeat(500);
  const err = assertThrows(() => parseApiBody(xml, key), Error, "JSON 이 아닌 응답");
  assertEquals(err.message.includes("SERVICE_KEY_IS_NOT_REGISTERED_ERROR"), true);
  assertEquals(err.message.includes(key), false);
  assertEquals(err.message.includes(encodeURIComponent(key)), false);
  assertEquals(err.message.includes("x".repeat(300)), false);
  assertEquals(parseApiBody('{"body":{"items":[]}}', key), { body: { items: [] } });
});

Deno.test("쪽 한도까지 꽉 찬 쪽만 오면 hitMaxPages 를 알린다", async () => {
  const full = async () => ({ body: { items: [{ ITEM_SEQ: "a" }, { ITEM_SEQ: "b" }] } });
  const r = await fetchAllPages(full, 2, 3);
  assertEquals(r.items.length, 6);
  assertEquals(r.hitMaxPages, true);
  const short = async (p: number) => ({ body: { items: p === 1 ? [{ ITEM_SEQ: "a" }, { ITEM_SEQ: "b" }] : [{ ITEM_SEQ: "c" }] } });
  const s = await fetchAllPages(short, 2, 3);
  assertEquals(s.items.length, 3);
  assertEquals(s.hitMaxPages, false);
});
