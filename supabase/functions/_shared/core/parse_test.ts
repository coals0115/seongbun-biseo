import { assertEquals } from "jsr:@std/assert";
import { parseInciText } from "./parse.ts";

Deno.test("쉼표로 나누고 머리말을 뗀다", () => {
  const r = parseInciText("전성분: 정제수, 글리세린,나이아신아마이드 , 1,2-헥산다이올");
  assertEquals(r.inci, ["정제수", "글리세린", "나이아신아마이드", "1,2-헥산다이올"]);
});

Deno.test("괄호 안 쉼표는 자르지 않고 함량을 읽는다", () => {
  const r = parseInciText("정제수, 징크피씨에이(징크로서, 1%), 아스코빅애씨드(200,000ppm), 레티놀(0.1%)");
  assertEquals(r.inci, ["정제수", "징크피씨에이", "아스코빅애씨드", "레티놀"]);
  assertEquals(r.pct, { "징크피씨에이": 1, "아스코빅애씨드": 20, "레티놀": 0.1 });
});

Deno.test("줄바꿈으로 나뉜 목록과 중복", () => {
  const r = parseInciText("정제수\n글리세린\n정제수\n향료");
  assertEquals(r.inci, ["정제수", "글리세린", "향료"]);
});

Deno.test("빈 글은 빈 목록", () => {
  assertEquals(parseInciText("  ").inci, []);
});
