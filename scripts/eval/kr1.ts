// KR1: 판정 코어(judge)가 사용자 손 판정표(립·쿠션)와 얼마나 맞는가.
//   deno run -A scripts/eval/kr1.ts [--model]
// 표본: data/kr1_sample.json (sample_kr1.ts), 전성분: data/kr1_products.json (collect_kr1.ts)
// --sample kr1_holdout_sample.json 이면 그 표본으로 돈다(결과 out/kr1_holdout_<날짜>.json)
// 결과: out/kr1_<날짜>.json + 표 출력. --model 이면 모델 단독 구성도 돈다(NVIDIA_API_KEY 없으면 건너뛴다)
import { fileURLToPath } from "node:url";
import { fromRaw, judge } from "../../supabase/functions/_shared/core/mod.ts";
import type { Level, RawProduct, RuleId } from "../../supabase/functions/_shared/core/mod.ts";

export const LEVELS: Level[] = ["pass", "cut", "out"];

export interface Kr1Score {
  n: number;
  correct: number;
  accuracy: number;
  /** confusion[정답][판정] */
  confusion: Record<Level, Record<Level, number>>;
}

export function scoreKr1(items: { expected: Level; actual: Level }[]): Kr1Score {
  const confusion = Object.fromEntries(
    LEVELS.map((e) => [e, Object.fromEntries(LEVELS.map((a) => [a, 0]))]),
  ) as Record<Level, Record<Level, number>>;
  let correct = 0;
  for (const { expected, actual } of items) {
    confusion[expected][actual]++;
    if (expected === actual) correct++;
  }
  return { n: items.length, correct, accuracy: items.length ? correct / items.length : 0, confusion };
}

export interface SampleItem {
  id: string;
  cat: "립" | "쿠션";
  expected: Level;
  name: string;
  url: string;
  source: "daiso" | "oliveyoung";
  reason: string;
  price: number | null;
}

/** 판정표와 같은 기준: 향료·착향제(out), 면포 유발·변성알코올(cut). 탤크는 판정표도 판정에 안 넣었다(코어 기본값도 꺼짐) */
export const KR1_RULES: ReadonlySet<RuleId> = new Set<RuleId>(["frag", "come", "alc"]);

export function coreVerdict(id: string, raw: RawProduct) {
  const p = fromRaw(id, raw);
  const j = judge(p, KR1_RULES);
  return { level: j.level, found: j.found.map((f) => ({ rule: f.rule.id, items: f.items })), inci: p.inci };
}

/** 판정표 사유 칸에 적힌 성분 이름(「면포 감점: A·B / 향 성분: C」)이 수집한 전성분에 있는지. 판정표 이후 리뉴얼을 가려낸다 */
export function reasonEvidence(reason: string, inci: string[]): { name: string; inInci: boolean }[] {
  const names = reason.split(" / ").flatMap((seg) => {
    const i = seg.indexOf(":");
    return i < 0 ? [] : seg.slice(i + 1).split("·").map((x) => x.replace(/⚠.*$/, "").trim()).filter(Boolean);
  });
  return names.map((name) => ({ name, inInci: inci.includes(name) }));
}

/**
 * 이 점수를 읽는 법. 사용자 판정표는 product-research 스킬의 판정 모듈(judge_ingredients.py)이 만든 것이고,
 * 코어 규칙 데이터(rules.ts)도 그 모듈의 목록을 옮겼다. 그래서 100% 는 「코어가 사용자 규칙을 그대로 재현한다」는 뜻이지,
 * 사람이 따로 매긴 정답과 견준 독립 정확도가 아니다.
 */
export const KR1_CAVEAT =
  "판정표는 사용자의 판정 모듈(product-research 스킬 judge_ingredients.py)이 만든 것이고, 코어 규칙 목록도 그 모듈에서 옮겼다. " +
  "그래서 일치율 100% 는 코어가 사용자 규칙을 그대로 재현한다는 뜻이지, 사람이 따로 매긴 정답과 견준 독립 정확도가 아니다. " +
  "표본은 판정별로 고르게 뽑아서 판정 비율이 판정표 전체와 다르다(classRatio).";

type LevelCount = Record<Level, number>;
type CatStats = Record<string, { tableDist?: { all: LevelCount; eligible: LevelCount } }>;

function countLevels(xs: { expected: Level }[]): { n: number } & LevelCount {
  const c = { n: xs.length, pass: 0, cut: 0, out: 0 };
  for (const x of xs) c[x.expected]++;
  return c;
}

/** 채점한 표본의 정답 판정 수(전체·묶음별)와 판정표 전체 판정 수(sample_kr1.ts 가 stats.tableDist 에 적은 것) */
export function classRatio(rows: { cat: string; expected: Level }[], stats: CatStats) {
  const cats = [...new Set([...rows.map((r) => r.cat), ...Object.keys(stats)])];
  return {
    sample: {
      all: countLevels(rows),
      byCat: Object.fromEntries(cats.map((c) => [c, countLevels(rows.filter((r) => r.cat === c))])),
    },
    table: Object.fromEntries(
      Object.entries(stats).filter(([, st]) => st.tableDist).map(([c, st]) => [c, st.tableDist!]),
    ),
  };
}

const fmtPct = (x: number) => `${(x * 100).toFixed(1)}%`;
const fmtDist = (c: LevelCount) => {
  const n = c.pass + c.cut + c.out;
  return LEVELS.map((l) => `${l} ${c[l]}(${n ? fmtPct(c[l] / n) : "-"})`).join(" · ");
};

function confusionTable(s: Kr1Score): string {
  const head = "| 정답 \\ 판정 | " + LEVELS.join(" | ") + " |\n|---|" + LEVELS.map(() => "--:").join("|") + "|";
  const rows = LEVELS.map((e) => `| ${e} | ` + LEVELS.map((a) => s.confusion[e][a]).join(" | ") + " |");
  return [head, ...rows].join("\n");
}

const MODEL = "nvidia/nemotron-3.5-super-vl-120b-a12b";
// NVIDIA_BASE_URL 로 중계 주소를 줄 수 있다(키가 클라우드 비밀값에만 있을 때 임시 중계 함수로 돌린다)
const BASE_URL = Deno.env.get("NVIDIA_BASE_URL") ?? "https://integrate.api.nvidia.com/v1";

/** 모델 단독 프롬프트. 면포 예시는 코어 면포 목록(rules.ts COMEDOGENIC)에 있는 이름만 쓴다 */
export function modelPrompt(name: string, inci: string[]): string {
  return [
    "화장품 전성분을 보고 아래 기준으로 판정해. 답은 pass, cut, out 중 한 단어만.",
    "- out: 향료, 향료 알레르기 표시 성분(리모넨·리날룰 등 25종), 에센셜오일 중 하나라도 있음",
    "- cut: out 은 아니지만 면포 유발 성분(라놀린·미리스틸미리스테이트·아이소프로필미리스테이트·에틸헥실팔미테이트 등)이나 변성알코올이 있음",
    "- pass: 둘 다 없음",
    `제품: ${name}`,
    `전성분: ${inci.join(", ")}`,
  ].join("\n");
}

/** 모델 단독: 전성분을 주고 기준만 말로 설명한다. 코어·RAG 없이 */
async function modelVerdict(apiKey: string, name: string, inci: string[]): Promise<Level | null> {
  const prompt = modelPrompt(name, inci);
  const r = await fetch(`${BASE_URL}/chat/completions`, {
    method: "POST",
    headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
    body: JSON.stringify({ model: MODEL, temperature: 0, messages: [{ role: "user", content: prompt }] }),
  });
  if (!r.ok) throw new Error(`모델 호출 실패 HTTP ${r.status}`);
  const text: string = (await r.json()).choices?.[0]?.message?.content ?? "";
  const m = text.toLowerCase().match(/\b(pass|cut|out)\b/g);
  return m ? (m[m.length - 1] as Level) : null;
}

async function main() {
  const dir = fileURLToPath(new URL(".", import.meta.url));
  const si = Deno.args.indexOf("--sample");
  const sampleFile = si >= 0 ? Deno.args[si + 1] : "kr1_sample.json";
  const sampleDoc = JSON.parse(await Deno.readTextFile(dir + "data/" + sampleFile));
  const sample = sampleDoc.items as SampleItem[];
  const label = sampleFile.replace(/^kr1_|_?sample\.json$/g, "") || "main";
  const products = JSON.parse(await Deno.readTextFile(dir + "data/kr1_products.json")) as Record<string, RawProduct>;

  const rows: (SampleItem & ReturnType<typeof coreVerdict> & { actual: Level; evidence: ReturnType<typeof reasonEvidence> })[] = [];
  const missing: SampleItem[] = [];
  for (const s of sample) {
    const raw = products[s.id];
    if (!raw || !raw.inci.length) {
      missing.push(s);
      continue;
    }
    const v = coreVerdict(s.id, raw);
    rows.push({ ...s, ...v, actual: v.level, evidence: reasonEvidence(s.reason, v.inci) });
  }

  const all = scoreKr1(rows);
  const byCat = Object.fromEntries(
    (["립", "쿠션"] as const).map((c) => [c, scoreKr1(rows.filter((r) => r.cat === c))]),
  );
  const mismatches = rows.filter((r) => r.expected !== r.actual);

  const transcribed = rows.filter((r) => r.source === "daiso").map((r) => r.id);
  const ratio = classRatio(rows, sampleDoc.stats ?? {});
  console.log(`표본: ${sampleFile} — ${sampleDoc.description ?? ""}`);
  for (const [c, st] of Object.entries(sampleDoc.stats ?? {}) as [string, { parsed: number; excluded: Record<string, number> }][]) {
    console.log(`  ${c}: 판정표 ${st.parsed}줄 중 코어에 규칙이 없는 기준이라 뺀 줄 ` + JSON.stringify(st.excluded));
  }
  console.log(`  다이소 ${transcribed.length}개 전성분은 OCR 원문을 사람이 옮겨 적은 것(data/ocr_text/edits.json)`);
  console.log(`\naccuracy over table rows the core has a rule for (balanced sample)`);
  console.log(`KR1 판정 코어 vs 사용자 판정표: ${all.correct}/${all.n} = ${fmtPct(all.accuracy)}`);
  for (const [c, s] of Object.entries(byCat)) console.log(`  ${c}: ${s.correct}/${s.n} = ${fmtPct(s.accuracy)}`);
  console.log("\n" + confusionTable(all));
  console.log(`\n판정 비율(정답 기준)`);
  console.log(`  표본 전체 ${ratio.sample.all.n}개: ${fmtDist(ratio.sample.all)}`);
  for (const [c, st] of Object.entries(ratio.sample.byCat)) {
    const t = ratio.table[c];
    console.log(`  ${c} 표본 ${st.n}개: ${fmtDist(st)}`);
    if (t) console.log(`  ${c} 판정표 전체: ${fmtDist(t.all)} / 표본 후보(제외 뒤): ${fmtDist(t.eligible)}`);
  }
  console.log(`\n주의: ${KR1_CAVEAT}`);
  if (missing.length) {
    console.log(`\n수집 못 해 뺀 표본 ${missing.length}개: ` + missing.map((m) => `${m.id}(${m.name})`).join(", "));
  }
  console.log(`\n불일치 ${mismatches.length}개`);
  for (const m of mismatches) {
    const found = m.found.map((f) => `${f.rule}: ${f.items.join("·")}`).join(" / ") || "걸린 성분 없음";
    console.log(`- [${m.cat}] ${m.name} (${m.id}) 정답 ${m.expected} · 코어 ${m.actual}`);
    console.log(`    판정표 사유: ${m.reason}`);
    console.log(`    코어가 찾은 것: ${found}`);
    console.log(`    판정표 사유 성분이 수집 전성분에: ` + (m.evidence.map((e) => `${e.name} ${e.inInci ? "있음" : "없음"}`).join(", ") || "-"));
  }

  let model: unknown = null;
  if (Deno.args.includes("--model")) {
    const key = Deno.env.get("NVIDIA_API_KEY");
    if (!key) {
      console.log("\n--model: NVIDIA_API_KEY 가 없어 모델 단독 구성은 건너뛴다");
      model = { skipped: "NVIDIA_API_KEY 없음" };
    } else {
      const mrows: { id: string; expected: Level; actual: Level }[] = [];
      const unparsed: string[] = [];
      for (const r of rows) {
        const v = await modelVerdict(key, r.name, r.inci);
        if (v) mrows.push({ id: r.id, expected: r.expected, actual: v });
        else unparsed.push(r.id);
      }
      const ms = scoreKr1(mrows);
      console.log(`\n모델 단독(${MODEL}): ${ms.correct}/${ms.n} = ${fmtPct(ms.accuracy)} (답을 못 읽어 뺀 것 ${unparsed.length}개)\n` + confusionTable(ms));
      model = { model: MODEL, score: ms, rows: mrows, unparsed };
    }
  }

  const date = new Date().toLocaleDateString("sv-SE", { timeZone: "Asia/Seoul" });
  const outPath = `${dir}out/kr1_${label === "main" ? "" : label + "_"}${date}.json`;
  await Deno.mkdir(dir + "out", { recursive: true });
  await Deno.writeTextFile(
    outPath,
    JSON.stringify(
      {
        date,
        sample: { file: sampleFile, description: sampleDoc.description, stats: sampleDoc.stats },
        scoreLabel: "accuracy over table rows the core has a rule for (balanced sample)",
        caveat: KR1_CAVEAT,
        classRatio: ratio,
        humanTranscribedInci: { ids: transcribed, how: "다이소 상세 이미지 OCR 원문을 사람이 옮겨 적음. data/ocr_text/" },
        score: all,
        byCat,
        missing: missing.map((m) => m.id),
        mismatches,
        rows,
        model,
      },
      null,
      2,
    ) + "\n",
  );
  console.log(`\n저장: ${outPath}`);
}

if (import.meta.main) await main();
