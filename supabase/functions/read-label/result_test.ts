import { assertEquals } from "jsr:@std/assert@1";
import { labelResult, TRUNCATED_TEXT } from "./result.ts";

const out = (content: string, finish_reason = "stop") => ({ choices: [{ finish_reason, message: { content } }] });

Deno.test("다 읽은 성분 목록은 머리말을 떼고 돌려준다", () => {
  assertEquals(labelResult(out("전성분: 정제수, 글리세린")), { text: "정제수, 글리세린" });
});

Deno.test("잘린 응답(finish_reason length)은 성분 목록을 돌려주지 않는다", () => {
  const want = { status: 422, error: "글이 길어 다 읽지 못했어요. 나눠 찍어 주세요", code: "truncated" };
  assertEquals(TRUNCATED_TEXT, want.error);
  assertEquals(labelResult(out("정제수, 글리세린, 부틸렌글", "length")), want);
  // 잘려서 글이 비었거나 쉼표가 없어도 「못 찾았다」가 아니라 잘림이다
  assertEquals(labelResult(out("", "length")), want);
});

Deno.test("「없음」, 빈 답, 쉼표 없는 답은 못 찾았다고 한다", () => {
  for (const body of [out("없음"), out(""), out("글리세린"), {}]) {
    const r = labelResult(body);
    assertEquals("status" in r && r.status, 422);
    assertEquals("code" in r, false);
  }
});
