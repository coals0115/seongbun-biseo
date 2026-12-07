import { describe, expect, it } from "vitest";
import type { Product } from "@core/mod.ts";
import { ingAmountLine, pctInName } from "./ingAmount";

const mk = (over: Partial<Product>): Product => ({
  id: "x",
  name: "x",
  displayName: "x",
  brand: "",
  price: 10000,
  ml: 100,
  cat: "토너",
  kind: "화장품",
  fnAny: false,
  fn: null,
  pa: null,
  pct: null,
  inci: [],
  tags: [],
  url: "",
  ...over,
});

describe("제품 이름에 적힌 함량", () => {
  it("성분 이름 바로 옆의 %만 읽는다(흔한 이름·별칭도)", () => {
    expect(pctInName("더마팩토리 트라넥삼산 6% 크림 30ml", "트라넥사믹애씨드")).toBe(6);
    expect(pctInName("레이어랩 니오좀 판테놀 5% 세럼 30ml", "판테놀")).toBe(5);
    expect(pctInName("폴라초이스 클리니컬 0.3% 레티놀 + 2% 바쿠치올 트리트먼트 30ml", "바쿠치올")).toBe(2);
    expect(pctInName("살리실산 0.5% 패드", "살리실릭애씨드")).toBe(0.5);
  });

  it("다른 성분의 %나, 누구 것인지 모르는 %는 읽지 않는다", () => {
    expect(pctInName("어성초 77% 토너", "살리실릭애씨드")).toBeNull();
    expect(pctInName("더마팩토리 나이아신 트라넥삼산 13% 세럼 30ml", "트라넥사믹애씨드")).toBeNull();
  });
});

describe("목록 한 줄의 함량", () => {
  it("모르면 「함량 모름」과 전성분 자리, 알면 숫자", () => {
    const p = mk({ displayName: "바하 토너", inci: ["정제수", "글리세린", "살리실릭애씨드"] });
    expect(ingAmountLine(p, ["살리실릭애씨드"])).toBe("함량 모름 · 전성분 3번째");
    expect(ingAmountLine(mk({ displayName: "살리실산 2% 토너", inci: ["정제수", "살리실릭애씨드"] }), ["살리실릭애씨드"])).toBe("2% · 전성분 2번째");
    expect(ingAmountLine(p, ["판테놀"])).toBeNull();
  });

  it("표시 함량이 있는 주 성분은 그 함량을 쓴다", () => {
    const p = mk({ displayName: "나이아신아마이드 10% 세럼", pa: "nia", pct: 10, inci: ["정제수", "나이아신아마이드"] });
    expect(ingAmountLine(p, ["나이아신아마이드"])).toBe("10% · 전성분 2번째");
  });

  it("성분이 여럿인 주제는 가장 앞에 나온 성분 이름을 적는다", () => {
    const p = mk({ inci: ["정제수", "병풀추출물", "마데카소사이드"] });
    expect(ingAmountLine(p, ["마데카소사이드", "병풀추출물"])).toBe("함량 모름 · 병풀추출물 2번째");
  });
});
