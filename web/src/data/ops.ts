// 운영 현황: RPC `ops_summary(days)` 한 번. 운영자가 아니면(42501)·함수가 없으면·모양이 다르면 null.
// 빠진 숫자는 0, 빠진 목록은 빈 배열로 본다
import type { SupabaseClient } from "@supabase/supabase-js";
import { supabase } from "../lib/supabase";

const DAY_NUMBERS = ["requests", "errors", "limited", "ms_p50", "ms_p95", "input_tokens", "output_tokens", "calls", "cache_hits", "cost_usd"] as const;
const TOTAL_NUMBERS = ["requests", "errors", "limited", "input_tokens", "output_tokens", "calls", "cache_hits", "cost_usd"] as const;

export type OpsDay = { date: string } & Record<(typeof DAY_NUMBERS)[number], number>;
export type OpsSummary = {
  days: OpsDay[];
  total: Record<(typeof TOTAL_NUMBERS)[number], number>;
  purposes: { purpose: string; tokens: number; calls: number }[];
  tools: { name: string; calls: number; errors: number; ms_p50: number }[];
  recent_errors: { at: string; route: string; status: string }[];
};

type Row = Record<string, unknown>;
const isRow = (v: unknown): v is Row => !!v && typeof v === "object" && !Array.isArray(v);
const num = (v: unknown) => (Number.isFinite(Number(v)) ? Number(v) : 0);
const str = (v: unknown) => (typeof v === "string" ? v : "");
const rows = (v: unknown) => (Array.isArray(v) ? v.filter(isRow) : []);
const nums = <K extends string>(r: Row, keys: readonly K[]) => Object.fromEntries(keys.map((k) => [k, num(r[k])])) as Record<K, number>;

export function toSummary(data: unknown): OpsSummary | null {
  if (!isRow(data) || !isRow(data.total)) return null;
  return {
    days: rows(data.days).map((d) => ({ date: str(d.date), ...nums(d, DAY_NUMBERS) })).sort((a, b) => a.date.localeCompare(b.date)),
    total: nums(data.total, TOTAL_NUMBERS),
    purposes: rows(data.purposes).map((p) => ({ purpose: str(p.purpose), ...nums(p, ["tokens", "calls"]) })),
    tools: rows(data.tools).map((t) => ({ name: str(t.name), ...nums(t, ["calls", "errors", "ms_p50"]) })),
    recent_errors: rows(data.recent_errors).map((e) => ({ at: str(e.at), route: str(e.route), status: str(e.status) })),
  };
}

export async function loadOps(days: number, client: Pick<SupabaseClient, "rpc"> = supabase): Promise<OpsSummary | null> {
  try {
    const { data, error } = await client.rpc("ops_summary", { days });
    if (error) {
      console.warn("운영 현황 읽기 실패", error.code, error.message);
      return null;
    }
    return toSummary(data);
  } catch (e) {
    console.warn("운영 현황 읽기 실패", e);
    return null;
  }
}
