import { describe, expect, it } from "vitest";
import { glosser, withIGa } from "./words";

describe("어려운 낱말에 쉬운 말 붙이기", () => {
  it("한 화면에서 처음 나올 때만 붙이고, 원래 문장은 그대로 남는다", () => {
    const g = glosser();
    const a = g("여드름 병변을 줄이는 데 근거가 있어요.");
    expect(a).toBe("여드름 병변(피부에 이상이 생긴 자리)을 줄이는 데 근거가 있어요.");
    expect(g("병변 수를 줄였어요")).toBe("병변 수를 줄였어요");
    const b = g("0.5%와 2% 패드가 위약 대조 연구 3건에서 줄였어요");
    expect(b).toBe("0.5%와 2% 패드가 위약(성분 없는 가짜 약) 대조 연구 3건에서 줄였어요");
    expect(g("코크란 고찰은 차이가 없을 수 있다고 봤어요")).toContain("코크란 고찰(여러 연구를 모아 평가한 국제 검토)은");
    expect(g("피지가 줄었지만 대조군이 없었어요")).toContain("대조군(비교하려고 그 성분을 안 쓴 사람들)이");
    // 괄호를 지우면 원문과 같다
    expect(b.replace(/\([^)]*가짜 약\)/, "")).toBe("0.5%와 2% 패드가 위약 대조 연구 3건에서 줄였어요");
  });

  it("새 화면(새 glosser)에서는 다시 붙인다", () => {
    expect(glosser()("위약보다 낫다")).toContain("(성분 없는 가짜 약)");
  });

  it("이/가", () => {
    expect(withIGa("살리실산")).toBe("살리실산이");
    expect(withIGa("세라마이드")).toBe("세라마이드가");
  });
});
