// 검색 평가 러너(7주차). 배포한 임시 함수 eval-retrieval 에 평가셋(retrieval-set.json)을 보내
// 구성별 Hit Rate@1·3·5, MRR@5, 최고 유사도 분포를 낸다. 결과 JSON 은 scripts/eval/out/ 에 남는다.
//
//   EVAL_URL=https://<ref>.supabase.co/functions/v1/eval-retrieval EVAL_TOKEN=… \
//     deno run --allow-env --allow-net --allow-read --allow-write=scripts/eval/out \
//     --config supabase/functions/chat/deno.json scripts/eval/retrieval.ts [--split dev|test] [--modes vector,hybrid,rerank]
//
// 구성과 임계값은 dev 표로만 고른다. test 는 고른 구성을 확인할 때 쓴다
import {
  allNeedsAtK,
  distribution,
  type EvalCase,
  matches,
  rankOf,
  summarize,
  thresholdSweep,
} from "./lib/retrieval_metrics.ts";

export type Mode = "vector" | "hybrid" | "rerank";
const MODES: Mode[] = ["vector", "hybrid", "rerank"];

export type Call = (body: { mode: string; query?: string }) => Promise<{ status: number; body: Record<string, unknown> }>;

export interface Row {
  id: string;
  split: string;
  type: string;
  rank: number | null;
  allAt5?: boolean;
  topSimilarity: number | null;
  ms: number;
  rerankFailed?: boolean;
  titles: string[];
  /** 다시 불러도 실패한 문항. 지표에서 뺀다 */
  error?: string;
}

export type Result = Partial<Record<Mode, Row[]>>;

/** 대화 의존 문항은 앞 질문을 이어 붙인다(서비스에서는 에이전트가 검색어를 새로 쓴다) */
export const queryOf = (c: EvalCase): string => [...(c.history ?? []), c.question].join(" ");

/** 필요한 근거가 실제 DB 어느 조각에도 없는 문항 */
export function missingGold(cases: EvalCase[], docs: { title: string; content: string }[]): string[] {
  return cases.filter((c) => c.gold.some((need) => !docs.some((d) => need.some((m) => matches(d, m))))).map((c) => c.id);
}

const BACKOFF = [5_000, 15_000, 30_000];

async function one(call: Call, mode: Mode, c: EvalCase, sleep: (ms: number) => Promise<void>): Promise<Row> {
  const base = { id: c.id, split: c.split, type: c.type };
  let error = "";
  let degraded: Row | null = null;
  for (let attempt = 0; attempt <= BACKOFF.length; attempt++) {
    if (attempt) await sleep(BACKOFF[attempt - 1]);
    let res: Awaited<ReturnType<Call>>;
    try {
      res = await call({ mode, query: queryOf(c) });
    } catch (e) {
      error = e instanceof Error ? e.message : "요청 실패";
      continue;
    }
    if (res.status === 401) throw new Error("401: EVAL_TOKEN 이 함수의 비밀값과 다르다");
    if (res.status !== 200) {
      error = `HTTP ${res.status} ${res.body.error ?? ""}`.trim();
      if (res.status === 429 || res.status >= 500) continue;
      break;
    }
    const b = res.body as {
      hits: { title: string; content: string }[];
      topSimilarity: number | null;
      rerankFailed: boolean;
      ms: number;
    };
    const row: Row = {
      ...base,
      rank: rankOf(b.hits, c.gold),
      ...(c.type === "다중 근거" ? { allAt5: allNeedsAtK(b.hits, c.gold, 5) } : {}),
      topSimilarity: b.topSimilarity,
      ms: b.ms,
      ...(b.rerankFailed ? { rerankFailed: true } : {}),
      titles: b.hits.map((h) => h.title),
    };
    if (!b.rerankFailed) return row;
    // 리랭킹이 실패하면 검색 순서가 온다. 두 번까지 다시 부르고, 그래도 안 되면 표시해 둔다
    degraded = row;
    if (attempt >= 2) break;
  }
  return degraded ?? { ...base, rank: null, topSimilarity: null, ms: 0, titles: [], error };
}

export async function runEval(
  o: { cases: EvalCase[]; modes: Mode[]; call: Call; sleep: (ms: number) => Promise<void>; delayMs: number; log?: (s: string) => void },
): Promise<Result> {
  const out: Result = {};
  for (const mode of o.modes) {
    const rows: Row[] = [];
    for (const c of o.cases) {
      rows.push(await one(o.call, mode, c, o.sleep));
      const r = rows[rows.length - 1];
      o.log?.(`${mode} ${c.id} ${r.error ?? (c.type === "답 없음" ? "-" : `순위 ${r.rank ?? "없음"}`)}`);
      if (o.delayMs) await o.sleep(o.delayMs);
    }
    out[mode] = rows;
  }
  return out;
}

const f2 = (x: number) => x.toFixed(2);
const f3 = (x: number) => x.toFixed(3);
const table = (rows: string[][]): string => {
  const width = rows[0].map((_, i) => Math.max(...rows.map((r) => r[i].length)));
  return rows.map((r) => r.map((cell, i) => cell.padEnd(width[i])).join("  ").trimEnd()).join("\n");
};

export function report(result: Result): string {
  const modes = MODES.filter((m) => result[m]);
  const splits = ["dev", "test"].filter((s) => modes.some((m) => result[m]!.some((r) => r.split === s)));
  const out: string[] = [];
  for (const split of splits) {
    const of = (m: Mode) => result[m]!.filter((r) => r.split === split);
    const good = (m: Mode) => of(m).filter((r) => !r.error);
    out.push(`\n== ${split}: 구성별 지표 (n 은 답 있는 문항 수) ==`);
    out.push(table([
      ["구성", "n", "Hit@1", "Hit@3", "Hit@5", "MRR@5", "다중 근거 모두@5", "평균 ms"],
      ...modes.map((m) => {
        const s = summarize(good(m));
        return [m, String(s.n), f2(s.hit1), f2(s.hit3), f2(s.hit5), f2(s.mrr), s.multiN ? `${f2(s.multiAll5)} (${s.multiN})` : "-", String(s.avgMs)];
      }),
    ]));
    for (const m of modes) {
      const failed = of(m).filter((r) => r.error);
      const degraded = of(m).filter((r) => r.rerankFailed);
      if (failed.length) out.push(`  ${m}: 실패 ${failed.length}문항(지표에서 뺌): ${failed.map((r) => `${r.id} ${r.error}`).join("; ")}`);
      if (degraded.length) out.push(`  ${m}: 리랭킹 실패 ${degraded.length}문항(검색 순서 그대로 셈): ${degraded.map((r) => r.id).join(", ")}`);
    }

    out.push(`\n-- ${split}: 유형별 Hit@5 / MRR@5 --`);
    const types = [...new Set(modes.flatMap((m) => of(m).map((r) => r.type)))].filter((t) => t !== "답 없음");
    out.push(table([
      ["유형", ...modes],
      ...types.map((t) => [
        t,
        ...modes.map((m) => {
          const s = summarize(good(m).filter((r) => r.type === t));
          return s.n ? `${f2(s.hit5)} / ${f2(s.mrr)} (${s.n})` : "-";
        }),
      ]),
    ]));

    out.push(`\n-- ${split}: 첫 검색 최고 유사도 분포 (임계값) --`);
    for (const m of modes) {
      const score = (none: boolean) =>
        good(m).filter((r) => (r.type === "답 없음") === none && r.topSimilarity != null).map((r) => r.topSimilarity!);
      const [yes, no] = [score(false), score(true)];
      const line = (name: string, xs: number[]) => {
        const d = distribution(xs);
        return d ? `${name} n=${d.n} 최소 ${f3(d.min)} 중앙 ${f3(d.median)} 최대 ${f3(d.max)}` : `${name} n=0`;
      };
      out.push(`${m}: ${line("답 있음", yes)} | ${line("답 없음", no)}`);
      if (!yes.length || !no.length) continue;
      out.push(`  답 없음 점수: ${[...no].sort((a, b) => a - b).map(f3).join(", ")}`);
      // 답 없는 문항을 막는 수가 달라지는 임계값만(같은 수를 막는 값 가운데 가장 낮은 것)
      const seen = new Set<number>();
      for (const s of thresholdSweep(yes, no)) {
        if (seen.has(s.blockedUnanswerable)) continue;
        seen.add(s.blockedUnanswerable);
        out.push(`  임계값 ${f3(s.threshold)}: 답 없음 ${f2(s.blockedUnanswerable)} 막음, 답 있음 ${f2(s.keptAnswerable)} 남음`);
      }
    }
  }
  return out.join("\n");
}

if (import.meta.main) {
  const url = Deno.env.get("EVAL_URL");
  const token = Deno.env.get("EVAL_TOKEN");
  if (!url || !token) {
    console.error("EVAL_URL(eval-retrieval 함수 주소)과 EVAL_TOKEN 환경변수가 필요하다");
    Deno.exit(1);
  }
  const arg = (name: string) => {
    const i = Deno.args.indexOf(name);
    return i >= 0 ? Deno.args[i + 1] : undefined;
  };
  const split = arg("--split");
  const modes = (arg("--modes")?.split(",") ?? MODES) as Mode[];
  if (modes.some((m) => !MODES.includes(m)) || (split && split !== "dev" && split !== "test")) {
    console.error("--split dev|test, --modes vector,hybrid,rerank");
    Deno.exit(1);
  }
  const all = JSON.parse(await Deno.readTextFile(new URL("./retrieval-set.json", import.meta.url))) as EvalCase[];
  const cases = all.filter((c) => !split || c.split === split);
  const call: Call = async (body) => {
    const res = await fetch(url, {
      method: "POST",
      headers: { authorization: `Bearer ${token}`, "content-type": "application/json" },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(90_000),
    });
    return { status: res.status, body: await res.json().catch(() => ({})) as Record<string, unknown> };
  };
  const started = Date.now();

  const corpus = await call({ mode: "corpus" });
  if (corpus.status !== 200) {
    console.error(`DB 조각 읽기 실패: HTTP ${corpus.status} ${corpus.body.error ?? ""}`);
    Deno.exit(1);
  }
  const docs = corpus.body.docs as { title: string; content: string }[];
  const missing = missingGold(cases, docs);
  console.log(`DB 근거 조각 ${docs.length}개, 평가 ${cases.length}문항, 구성 ${modes.join(", ")}`);
  if (missing.length) console.log(`경고: 정답이 DB 에 없는 문항 ${missing.length}개(못 찾음으로 세어진다): ${missing.join(", ")}`);

  const result = await runEval({
    cases,
    modes,
    call,
    sleep: (ms) => new Promise((r) => setTimeout(r, ms)),
    // NVIDIA 분당 호출 한도에 걸리지 않게 문항 사이를 띄운다
    delayMs: 1500,
    log: (s) => console.log(s),
  });
  console.log(report(result));

  const at = new Date().toISOString().slice(0, 19).replaceAll(":", "-");
  const file = new URL(`./out/retrieval_${at}.json`, import.meta.url);
  const summary = Object.fromEntries(modes.map((m) => [
    m,
    Object.fromEntries(["dev", "test"].map((s) => [s, summarize(result[m]!.filter((r) => r.split === s && !r.error))])),
  ]));
  await Deno.writeTextFile(file, JSON.stringify({ at, dbChunks: docs.length, missingGold: missing, summary, rows: result }, null, 2));
  const seconds = Math.round((Date.now() - started) / 1000);
  console.log(`\n결과: ${file.pathname}\n걸린 시간 ${seconds}초`);
  if (modes.some((m) => result[m]!.some((r) => r.error || r.rerankFailed))) Deno.exit(2);
}
