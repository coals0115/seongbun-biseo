export type Act = "vc" | "ret" | "nia" | "aha" | "bpo";
export type Level = "pass" | "cut" | "out";

export type RawProduct = {
  name: string;
  brand: string;
  price: number;
  ml: number | null;
  vol: string;
  cat: string;
  kind: string;
  fnFlag: boolean;
  pa: "vc" | "ret" | "nia" | null;
  pct: number | null;
  inciPct: Record<string, number>;
  inci: string[];
  url: string;
};

export interface Product {
  id: string;
  name: string;
  displayName: string;
  brand: string;
  price: number;
  ml: number | null;
  cat: string;
  kind: string;
  fnAny: boolean;
  fn: string | null;
  pa: "vc" | "ret" | "nia" | null;
  pct: number | null;
  inci: string[];
  tags: string[];
  url: string;
}
