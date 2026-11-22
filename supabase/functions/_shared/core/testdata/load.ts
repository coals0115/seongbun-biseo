import raw from "./products.json" with { type: "json" };
import { fromRaw } from "../product.ts";
import type { Product, RawProduct } from "../types.ts";

export function loadProducts(): Record<string, Product> {
  const out: Record<string, Product> = {};
  for (const [id, r] of Object.entries(raw as unknown as Record<string, RawProduct>)) {
    out[id] = fromRaw(id, r);
  }
  return out;
}
