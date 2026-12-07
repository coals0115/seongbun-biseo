import { describe, expect, it } from "vitest";
import type { Product } from "@core/mod.ts";
import { searchProducts, sortHits } from "./search";
import { ingIndex, suggestIngredients } from "./ingIndex";

const p = (over: Partial<Product>): Product => ({
  id: "A1",
  name: "",
  displayName: "",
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

const PS: Product[] = [
  p({ id: "A1", brand: "라운드랩", displayName: "라운드랩 1025 독도 토너 200ml", inci: ["정제수", "판테놀"], rank: 1 }),
  p({ id: "A2", brand: "라운드랩", displayName: "라운드랩 자작나무 수분 크림 80ml", cat: "크림", inci: ["정제수", "세라마이드엔피"], rank: 2 }),
  p({ id: "A3", brand: "토리든", displayName: "토리든 다이브인 세럼 50ml", cat: "세럼", inci: ["정제수", "나이아신아마이드", "향료"], rank: 3, price: 5000 }),
];

describe("searchProducts", () => {
  it("낱말이 여러 개면 모두 맞아야 한다(브랜드 + 이름)", () => {
    expect(searchProducts(PS, "라운드랩 독도 토너").hits.map((h) => h.p.id)).toEqual(["A1"]);
  });
  it("띄어쓰기를 다르게 써도 찾는다", () => {
    expect(searchProducts(PS, "독도토너").hits.map((h) => h.p.id)).toEqual(["A1"]);
    expect(searchProducts(PS, "다이브 인").hits.map((h) => h.p.id)).toEqual(["A3"]);
  });
  it("브랜드 + 종류 낱말", () => {
    expect(searchProducts(PS, "라운드랩 크림").hits.map((h) => h.p.id)).toEqual(["A2"]);
    expect(searchProducts(PS, "토리든 앰플").hits.map((h) => h.p.id)).toEqual(["A3"]);
  });
  it("성분 별칭과 전성분 표기로 찾고, 이름이 아니라 성분으로 맞았음을 알린다", () => {
    const r = searchProducts(PS, "나이아신");
    expect(r.hits).toEqual([{ p: PS[2], byName: false }]);
    expect(r.ingredients).toEqual(["나이아신아마이드"]);
    expect(searchProducts(PS, "세라마이드").hits.map((h) => h.p.id)).toEqual(["A2"]);
  });
  it("없는 말은 빈 결과", () => {
    expect(searchProducts(PS, "샴푸").hits).toEqual([]);
    expect(searchProducts(PS, "  ").hits).toEqual([]);
  });
});

describe("sortHits", () => {
  const rows = [
    { p: PS[2], byName: false, level: "out" as const },
    { p: PS[1], byName: true, level: "cut" as const },
    { p: PS[0], byName: true, level: "pass" as const },
  ];
  it("추천순: 이름 일치 → 판정 → 인기순", () => {
    expect(sortHits(rows, "best").map((r) => r.p.id)).toEqual(["A1", "A2", "A3"]);
  });
  it("가격순도 제외 판정은 뒤로", () => {
    expect(sortHits(rows, "price").map((r) => r.p.id)).toEqual(["A1", "A2", "A3"]);
  });
});

describe("ingIndex", () => {
  it("많이 쓰이는 순이고, 앞에서 시작하는 이름을 먼저 추천한다", () => {
    const ix = ingIndex(PS);
    expect(ix[0]).toMatchObject({ name: "정제수", n: 3 });
    expect(suggestIngredients(ix, "세라").map((e) => e.name)).toEqual(["세라마이드엔피"]);
    expect(suggestIngredients(ix, "아마이드").map((e) => e.name)).toEqual(["나이아신아마이드"]);
  });
});
