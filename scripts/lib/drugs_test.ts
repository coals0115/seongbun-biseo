import { assertEquals, assertThrows } from "jsr:@std/assert@1";
import fixture from "../data/drug_fixture.json" with { type: "json" };
import { extractItems, fetchAllPages, filterAcneScar, maskKey, parseApiBody, stripTags } from "./drugs.ts";

Deno.test("실제 응답 모양: 효능이 ARTICLE title 속성에 있어도 글로 꺼내고 DOC 제목은 뺀다", () => {
  const xml = '<DOC title="효능효과" type="EE">\r\n  <SECTION title="">\r\n    <ARTICLE title="1. 여드름" />\r\n' +
    '    <ARTICLE title="2. 화상, 상처" />\r\n  </SECTION>\r\n</DOC>';
  assertEquals(stripTags(xml), "1. 여드름 2. 화상, 상처");
  const rows = filterAcneScar(
    [{ ITEM_SEQ: "1", ITEM_NAME: "어떤연고", ENTP_NAME: "회사", ETC_OTC_CODE: "일반의약품", CHART: "연고", MAIN_ITEM_INGR: "[M1]성분", EE_DOC_DATA: xml }],
    "t",
  );
  assertEquals(rows.map((r) => r.efficacy), ["1. 여드름 2. 화상, 상처"]);
});

Deno.test("실제 응답 모양: 효능이 PARAGRAPH 의 CDATA 안에 있어도 글로 꺼낸다", () => {
  const xml = '<DOC title="효능효과" type="EE">\r\n  <SECTION title="">\r\n    <ARTICLE title="">\r\n' +
    '      <PARAGRAPH tagName="p" textIndent="" marginLeft=""><![CDATA[심상성 여드름(보통여드름)]]></PARAGRAPH>\r\n' +
    "    </ARTICLE>\r\n  </SECTION>\r\n</DOC>";
  assertEquals(stripTags(xml), "심상성 여드름(보통여드름)");
});

Deno.test("수출용·취소·먹는 약·근육통 겔은 빼고, 괄호 속 「정량추출물」은 먹는 약으로 보지 않는다", () => {
  const ee = (t: string) => `<DOC title="효능효과"><SECTION title=""><ARTICLE title="${t}" /></SECTION></DOC>`;
  const base = { ENTP_NAME: "회사", ETC_OTC_CODE: "일반의약품", CHART: "", MAIN_ITEM_INGR: "", CANCEL_NAME: "정상" };
  const rows = filterAcneScar([
    { ...base, ITEM_SEQ: "1", ITEM_NAME: "어떤겔(수출용)", EE_DOC_DATA: ee("여드름") },
    { ...base, ITEM_SEQ: "2", ITEM_NAME: "취소겔", CANCEL_NAME: "취하", EE_DOC_DATA: ee("여드름") },
    { ...base, ITEM_SEQ: "3", ITEM_NAME: "젤스틴연질캡슐(L-시스틴)", EE_DOC_DATA: ee("여드름의 보조치료") },
    { ...base, ITEM_SEQ: "4", ITEM_NAME: "쿨겔(디클로페낙)", EE_DOC_DATA: ee("관절의 외상(상처)성 염증") },
    { ...base, ITEM_SEQ: "5", ITEM_NAME: "마데카솔연고(센텔라아시아티카정량추출물)", EE_DOC_DATA: ee("상처, 화상") },
  ], "t");
  assertEquals(rows.map((r) => r.id), ["5"]);
});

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
