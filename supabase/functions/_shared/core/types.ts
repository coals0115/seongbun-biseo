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
  /** 제품 사진 주소. 없으면 종류별 그림을 그린다 */
  img?: string | null;
  /** 올리브영 인기순 자리(작을수록 인기). 없으면 맨 뒤 */
  rank?: number | null;
  /** 가격·전성분을 받은 날(YYYY-MM-DD) */
  asOf?: string;
}
