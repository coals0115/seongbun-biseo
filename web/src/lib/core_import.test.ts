import { describe, expect, it } from "vitest";
import { compareValue, judge, RULES } from "@core/mod.ts";

describe("코어 가져오기", () => {
  it("코어를 브라우저 쪽에서 불러온다", () => {
    expect(typeof judge).toBe("function");
    expect(typeof compareValue).toBe("function");
    expect(RULES.length).toBe(4);
  });
});
