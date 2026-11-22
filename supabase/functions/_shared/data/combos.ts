import data from "./prototype.json" with { type: "json" };
import type { Act } from "../core/types.ts";

export type Evidence = "yes" | "weak" | "none" | "refuted" | "form";

export interface Combo {
  id: string;
  a: Act;
  b?: Act;
  act: string;
  type: string;
  ev: Evidence;
  w: number;
  claim: string;
  say: string;
  src: string;
}

export const COMBO = data.COMBO as Combo[];
export const SOLO = data.SOLO as Combo[];
export const EV: Record<Evidence, string> = data.EV;
