import { beforeEach, describe, expect, it, vi } from "vitest";

const calls: { or?: string; range: [number, number][]; eq?: [string, string] } = { range: [] };
let rowsFor: (from: number) => unknown[] = () => [];

vi.mock("../lib/supabase", () => {
  const builder: Record<string, unknown> = {};
  builder.select = () => builder;
  builder.order = () => builder;
  builder.eq = (c: string, v: string) => {
    calls.eq = [c, v];
    return builder;
  };
  builder.or = (s: string) => {
    calls.or = s;
    return builder;
  };
  builder.limit = async () => ({ data: [], error: null });
  builder.range = async (a: number, b: number) => {
    calls.range.push([a, b]);
    return { data: rowsFor(a), error: null };
  };
  // 색인 파일은 없는 것으로 둔다(주소가 비어 fetch 가 실패 → 표를 쪽 단위로 읽는다)
  return { supabase: { from: () => builder }, supabaseUrl: "http://127.0.0.1:9" };
});

import { clearProductCache, loadProducts, searchProducts } from "./products";

const row = (i: number) => ({
  id: `P${i}`, name: `n${i}`, display_name: `n${i}`, brand: "b", price: "1000", ml: null,
  cat: "세럼", kind: "화장품", fn_any: false, fn: null, pa: null, pct: null,
  inci: [], tags: [], url: "u",
});

beforeEach(() => {
  clearProductCache();
  calls.or = undefined;
  calls.eq = undefined;
  calls.range = [];
});

describe("searchProducts", () => {
  it("쉼표·괄호·% 를 뺀 글로 or() 를 만든다", async () => {
    await searchProducts("a,b(c)%d");
    expect(calls.or).toBe("name.ilike.%a b c d%,brand.ilike.%a b c d%");
  });
  it("특수문자뿐이면 요청하지 않고 빈 목록", async () => {
    expect(await searchProducts(",()%")).toEqual([]);
    expect(calls.or).toBeUndefined();
  });
  it("올리브영 링크는 id 로 찾는다", async () => {
    await searchProducts("https://x/getGoodsDetail.do?goodsNo=A000123");
    expect(calls.eq).toEqual(["id", "A000123"]);
  });
});

describe("loadProducts", () => {
  it("1000개가 넘으면 나눠 읽고 같은 cat 은 한 번만 읽는다", async () => {
    rowsFor = (from) =>
      from === 0 ? Array.from({ length: 1000 }, (_, i) => row(i)) : [row(1000), row(1001)];
    const all = await loadProducts();
    expect(all).toHaveLength(1002);
    expect(calls.range).toEqual([[0, 999], [1000, 1999]]);
    await loadProducts();
    expect(calls.range).toHaveLength(2);
  });
});
