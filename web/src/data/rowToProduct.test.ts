import { describe, expect, it } from "vitest";
import { loadProducts } from "@core/testdata/load.ts";
import { rowToProduct, type ProductRow } from "./rowToProduct";

function toRow(p: ReturnType<typeof loadProducts>[string]): ProductRow {
  // PostgREST 는 numeric 을 문자열로 줄 수 있다
  return {
    id: p.id,
    name: p.name,
    display_name: p.displayName,
    brand: p.brand,
    price: String(p.price),
    ml: p.ml == null ? null : String(p.ml),
    cat: p.cat,
    kind: p.kind,
    fn_any: p.fnAny,
    fn: p.fn,
    pa: p.pa,
    pct: p.pct == null ? null : String(p.pct),
    inci: p.inci,
    tags: p.tags,
    url: p.url,
  };
}

describe("rowToProduct", () => {
  const all = Object.values(loadProducts());

  it("계획 1 testdata 제품을 DB 행으로 바꿨다가 되돌리면 원래 Product 와 같다", () => {
    const p = all.find((x) => x.pa === "nia" && x.pct != null)!;
    expect(rowToProduct(toRow(p))).toEqual(p);
  });

  it("모든 testdata 제품이 왕복해도 같다(ml·pct 가 null 인 제품 포함)", () => {
    expect(all.some((x) => x.ml == null || x.pct == null)).toBe(true);
    for (const p of all) expect(rowToProduct(toRow(p))).toEqual(p);
  });

  it("알 수 없는 pa 는 null, 비어 있는 inci·tags 는 빈 배열", () => {
    const p = rowToProduct({
      ...toRow(all[0]),
      pa: "zzz",
      inci: null,
      tags: null,
    });
    expect(p.pa).toBeNull();
    expect(p.inci).toEqual([]);
    expect(p.tags).toEqual([]);
  });
});
