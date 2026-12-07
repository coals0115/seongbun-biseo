import { afterEach, describe, expect, it, vi } from "vitest";
import { errorText, LIMIT_10MIN_TEXT, LIMIT_DAY_TEXT, SEND_FAIL_TEXT, TOO_LONG_TEXT } from "./AskSheet";
import { labelErrorText } from "../data/readLabel";

const httpError = (statusCode: number, body: unknown) =>
  Object.assign(new Error("http"), { statusCode, responseBody: typeof body === "string" ? body : JSON.stringify(body) });

describe("물어보기 오류 문구", () => {
  afterEach(() => vi.restoreAllMocks());

  it("서버의 개발자 말(POST 만 받아요·messages 배열이 필요해요·서버 설정이 빠졌어요)을 화면에 그대로 쓰지 않고 콘솔에만 남긴다", () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    for (const [status, text] of [[405, "POST 만 받아요"], [400, "messages 배열이 필요해요"], [500, "서버 설정이 빠졌어요"]] as const) {
      const shown = errorText(httpError(status, { error: text }));
      expect(shown).toBe(SEND_FAIL_TEXT);
      expect(shown).not.toContain(text);
    }
    expect(warn.mock.calls.flat().join(" ")).toContain("POST 만 받아요");
  });

  it("상태 코드와 code 로 사용자가 할 일을 말한다", () => {
    vi.spyOn(console, "warn").mockImplementation(() => {});
    expect(errorText(httpError(413, { error: "요청이 너무 커요" }))).toBe(TOO_LONG_TEXT);
    expect(errorText(httpError(429, { error: "x", code: "limit_10min" }))).toBe(LIMIT_10MIN_TEXT);
    expect(errorText(httpError(429, { error: "x", code: "limit_day" }))).toBe(LIMIT_DAY_TEXT);
    // code 없는 옛 서버의 429 는 10분 안내로
    expect(errorText(httpError(429, { error: "x" }))).toBe(LIMIT_10MIN_TEXT);
    expect(errorText(httpError(503, { error: "연결을 확인하지 못했어요" }))).toBe("답을 받지 못했어요. 잠시 뒤 다시 보내 주세요.");
    expect(errorText(httpError(502, "<html>bad gateway</html>"))).toBe("답을 받지 못했어요. 잠시 뒤 다시 보내 주세요.");
    expect(errorText(new Error("network"))).toBe("연결이 끊겼어요. 인터넷 연결을 확인하고 다시 보내 주세요.");
  });
});

describe("전성분 사진 읽기 오류 문구", () => {
  it("상태 코드마다 다음에 할 일을 말한다(서버 글은 쓰지 않는다)", () => {
    expect(labelErrorText(405)).toBe("사진을 보내지 못했어요. 새로고침한 뒤 다시 찍어 주세요.");
    expect(labelErrorText(400)).toBe("이 사진은 읽을 수 없어요. 다른 사진으로 해 보세요.");
    expect(labelErrorText(413)).toContain("가까이 찍어 주세요");
    expect(labelErrorText(422)).toContain("크게 보이게 다시 찍어 주세요");
    expect(labelErrorText(429, "limit_day")).toContain("내일");
    expect(labelErrorText(429)).toContain("10분쯤 뒤");
    expect(labelErrorText(503)).toContain("글로 붙여 넣어 주세요");
    expect(labelErrorText(502)).toBe("사진을 읽지 못했어요. 잠시 뒤 다시 찍어 주세요.");
  });
});
