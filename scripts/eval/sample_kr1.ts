// KR1 표본 뽑기: 사용자 전수 판정표(립·쿠션) → 고정 시드 표본 50개(립 25·쿠션 25) → data/kr1_sample.json
//   deno run -A scripts/eval/sample_kr1.ts [판정표 폴더=~/obsidian-vault/02_Areas/health]
//   deno run -A scripts/eval/sample_kr1.ts --holdout   → data/kr1_holdout_sample.json (첫 표본과 겹치지 않는 50개)
// 판정표 기준 중 코어에 없는 것(쿨링·UV 필터·산화철 개수)만으로 ⚠️ 가 된 줄, 선쿠션, ⚠전성분 표시 못찾음 줄은 표본 후보에서 뺀다
import { fileURLToPath } from "node:url";
import type { Level } from "../../supabase/functions/_shared/core/mod.ts";
import { type JudgedItem, parseJudgmentTable } from "./lib/judgment_table.ts";
import type { SampleItem } from "./kr1.ts";

export const SEED = 20261123;
/** 두 번째 표본(held-out). 첫 표본에 든 줄은 후보에서 뺀다 */
export const HOLDOUT_SEED = 20261124;
const PER_CAT = 25;
/** 묶음 안에서 판정별 목표(합 25). 모자라면 다른 판정에서 채운다 */
const TARGET: Record<Level, number> = { pass: 8, cut: 8, out: 9 };
/** 판정별 다이소 몫(최대). 다이소는 전성분이 이미지라 OCR 판독이 들어가서 적게 잡는다 */
const DAISO_SHARE = 0.25;

const TABLES: { cat: SampleItem["cat"]; file: string }[] = [
  { cat: "립", file: "립 전수 판정표 — 다이소 75·올리브영 635 (2026-10).md" },
  { cat: "쿠션", file: "쿠션 전수 판정표 — 다이소 17·올리브영 259 (2026-10).md" },
];

/** 판정표 ⚠️ 사유 중 코어 규칙(come·alc)에 대응하는 것 */
const CORE_CUT = /면포|변성알코올/;

export type Exclusion = "sun" | "cut-not-core" | "no-inci-label";

/** 표본 후보에서 뺄 이유. null 이면 후보 */
export function exclusionOf(it: JudgedItem): Exclusion | null {
  if (/선쿠션|썬쿠션/.test(it.section + " " + it.name)) return "sun";
  if (it.reason.includes("전성분 표시 못찾음")) return "no-inci-label";
  if (it.verdict === "cut" && !CORE_CUT.test(it.reason)) return "cut-not-core";
  return null;
}

export function idOf(it: JudgedItem): string {
  const u = new URL(it.url);
  return it.source === "daiso" ? `daiso-${u.searchParams.get("pdNo")}` : u.searchParams.get("goodsNo")!;
}

export type LevelCount = Record<Level, number>;

/**
 * 판정표 전체(all)와 표본 후보(eligible: 제외 규칙·같은 제품 중복을 뺀 것)의 판정 수.
 * 표본은 판정별로 고르게 뽑으므로 표본 비율이 판정표 비율과 다르다. 그 차이를 결과에 같이 적으려고 센다
 */
export function tableDistribution(items: JudgedItem[]): { all: LevelCount; eligible: LevelCount } {
  const zero = (): LevelCount => ({ pass: 0, cut: 0, out: 0 });
  const all = zero();
  const eligible = zero();
  const seen = new Set<string>();
  for (const it of items) {
    all[it.verdict]++;
    const id = idOf(it);
    if (seen.has(id) || exclusionOf(it)) continue;
    seen.add(id);
    eligible[it.verdict]++;
  }
  return { all, eligible };
}

/** mulberry32: 시드가 같으면 같은 표본 */
function rng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function shuffled<T>(xs: T[], r: () => number): T[] {
  const a = [...xs];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(r() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

export function sampleCat(
  cat: SampleItem["cat"],
  items: JudgedItem[],
  seed: number,
  used: ReadonlySet<string> = new Set(),
): SampleItem[] {
  const r = rng(seed);
  const seen = new Set<string>();
  const pool = items.filter((it) => {
    const id = idOf(it);
    if (seen.has(id) || used.has(id) || exclusionOf(it)) return false;
    seen.add(id);
    return true;
  });
  const levels: Level[] = ["pass", "cut", "out"];
  const want = { ...TARGET };
  // 판정표 비율이 치우치면 있는 만큼만 받고 모자란 수를 다음 판정으로 넘긴다
  let short = 0;
  for (const l of levels) {
    const have = pool.filter((p) => p.verdict === l).length;
    if (have < want[l]) {
      short += want[l] - have;
      want[l] = have;
    }
  }
  for (const l of [...levels].reverse()) {
    const room = pool.filter((p) => p.verdict === l).length - want[l];
    const add = Math.min(room, short);
    want[l] += add;
    short -= add;
  }
  const picked: JudgedItem[] = [];
  for (const l of levels) {
    const daiso = shuffled(pool.filter((p) => p.verdict === l && p.source === "daiso"), r);
    const oy = shuffled(pool.filter((p) => p.verdict === l && p.source === "oliveyoung"), r);
    const nd = Math.min(daiso.length, Math.max(want[l] > 0 && daiso.length ? 1 : 0, Math.round(want[l] * DAISO_SHARE)));
    const take = [...daiso.slice(0, nd), ...oy.slice(0, want[l] - nd)];
    if (take.length < want[l]) take.push(...daiso.slice(nd, nd + want[l] - take.length));
    picked.push(...take);
  }
  return picked.map((it) => ({
    id: idOf(it),
    cat,
    expected: it.verdict,
    name: it.name,
    url: it.url,
    source: it.source,
    reason: it.reason,
    price: it.price,
  }));
}

async function main() {
  const holdout = Deno.args.includes("--holdout");
  const dir = Deno.args.find((a) => !a.startsWith("--")) ?? `${Deno.env.get("HOME")}/obsidian-vault/02_Areas/health`;
  const seed = holdout ? HOLDOUT_SEED : SEED;
  const used = new Set<string>();
  if (holdout) {
    const first = JSON.parse(await Deno.readTextFile(new URL("./data/kr1_sample.json", import.meta.url)));
    for (const it of first.items as SampleItem[]) used.add(it.id);
  }
  const items: SampleItem[] = [];
  const stats: Record<string, unknown> = {};
  for (const t of TABLES) {
    const all = parseJudgmentTable(await Deno.readTextFile(`${dir}/${t.file}`));
    const excluded: Record<string, number> = {};
    for (const it of all) {
      const e = exclusionOf(it);
      if (e) excluded[e] = (excluded[e] ?? 0) + 1;
    }
    const got = sampleCat(t.cat, all, seed + (t.cat === "립" ? 0 : 1), used);
    if (got.length !== PER_CAT) throw new Error(`${t.cat} 표본이 ${got.length}개다(목표 ${PER_CAT})`);
    items.push(...got);
    const count = (f: (x: SampleItem) => boolean) => got.filter(f).length;
    stats[t.cat] = {
      table: t.file,
      parsed: all.length,
      excluded,
      tableDist: tableDistribution(all),
      sample: {
        pass: count((x) => x.expected === "pass"),
        cut: count((x) => x.expected === "cut"),
        out: count((x) => x.expected === "out"),
        daiso: count((x) => x.source === "daiso"),
      },
    };
  }
  const out = fileURLToPath(new URL(holdout ? "./data/kr1_holdout_sample.json" : "./data/kr1_sample.json", import.meta.url));
  const description = holdout
    ? `held-out: 첫 표본(kr1_sample.json)의 ${used.size}줄을 뺀 나머지에서 같은 제외 규칙·같은 판정별 목표로 시드 ${seed}`
    : `판정별 목표 pass 8·cut 8·out 9(모자라면 다른 판정에서 채움), 다이소 몫 25%, 시드 ${seed}`;
  await Deno.writeTextFile(out, JSON.stringify({ seed, description, stats, items }, null, 2) + "\n");
  console.log(JSON.stringify(stats, null, 2));
  console.log(`저장: ${out} (${items.length}개)`);
}

if (import.meta.main) await main();
