import data from "./prototype.json" with { type: "json" };
import type { Act } from "../core/types.ts";

export const FORM: Record<"vc" | "ret" | "nia", Record<string, string>> = data.FORM;
export const GOSI: Record<string, string> = data.GOSI;
export const RANGE = data.RANGE as unknown as Record<string, [number, number, string]>;
export const ACT: Record<Act, string[]> = data.ACT;
export const ACTN: Record<Act, string> = data.ACTN;
export const ORD: Record<string, number> = data.ORD;
export const DAYS: string[] = data.DAYS;
