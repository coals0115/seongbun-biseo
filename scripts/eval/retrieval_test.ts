// 러너: 가짜 평가 함수로 요청 순서·재시도·집계·출력을 확인한다
import { assert, assertEquals } from "@std/assert";
import type { EvalCase } from "./lib/retrieval_metrics.ts";
import { type Call, missingGold, queryOf, report, runEval } from "./retrieval.ts";

const cases: EvalCase[] = [
  { id: "d1", split: "dev", type: "직접", question: "q1", gold: [[{ title: "A" }]] },
  { id: "d2", split: "dev", type: "대화 의존", history: ["앞 질문"], question: "그건?", gold: [[{ title: "B" }]] },
  { id: "d3", split: "dev", type: "답 없음", question: "q3", gold: [] },
  { id: "t1", split: "test", type: "다중 근거", question: "q4", gold: [[{ title: "A" }], [{ title: "B" }]] },
];
const hit = (title: string) => ({ docId: title, title, content: title, similarity: 0.5 });
const ok = (titles: string[], top = 0.5, extra: Record<string, unknown> = {}) => ({
  status: 200,
  body: { hits: titles.map(hit), topSimilarity: top, rerankFailed: false, ms: 10, ...extra },
});
const sleeps: number[] = [];
const sleep = (ms: number) => {
  sleeps.push(ms);
  return Promise.resolve();
};

Deno.test("queryOf: 대화 의존 문항은 앞 질문과 이번 말을 이어 붙인다", () => {
  assertEquals(queryOf(cases[1]), "앞 질문 그건?");
  assertEquals(queryOf(cases[0]), "q1");
});

Deno.test("missingGold: 실제 DB 조각에 정답이 없는 문항을 알려 준다", () => {
  assertEquals(missingGold(cases, [{ title: "A", content: "x" }]), ["d2", "t1"]);
  assertEquals(missingGold(cases, [{ title: "A", content: "x" }, { title: "B", content: "y" }]), []);
});

Deno.test("runEval: 429·리랭킹 실패는 다시 부르고, 끝내 실패한 문항은 지표에서 빼고 센다", async () => {
  const seen: string[] = [];
  let d1 = 0;
  const call: Call = ({ mode, query }) => {
    seen.push(`${mode}:${query}`);
    if (query === "q1" && ++d1 === 1) return Promise.resolve({ status: 429, body: { error: "rate" } });
    if (query === "q1") return Promise.resolve(ok(["x", "A"]));
    if (query === "q3") return Promise.resolve(ok(["x"], 0.2));
    if (query === "q4") return Promise.resolve(ok(["A", "B"], 0.7, { rerankFailed: true }));
    return Promise.resolve({ status: 502, body: { error: "죽음" } });
  };
  const r = await runEval({ cases, modes: ["rerank"], call, sleep, delayMs: 0 });
  const rows = r.rerank!;
  assertEquals(rows.map((x) => [x.id, x.rank, x.error ?? null]), [
    ["d1", 2, null],
    ["d2", null, "HTTP 502 죽음"],
    ["d3", null, null],
    ["t1", 1, null],
  ]);
  assertEquals(rows[3].allAt5, true);
  assertEquals(rows[3].rerankFailed, true);
  assertEquals(seen.filter((s) => s === "rerank:q1").length, 2);
  assertEquals(seen.filter((s) => s === "rerank:q4").length, 3);
  assert(sleeps.some((ms) => ms > 0));

  const text = report(r);
  assert(text.includes("dev") && text.includes("test"), text);
  // d1 만 답 있는 성공 문항: Hit@1 0, Hit@5 1, MRR 0.5
  assert(/rerank\s+1\s+0\.00\s+1\.00\s+1\.00\s+0\.50/.test(text), text);
  assert(text.includes("실패 1문항") && text.includes("리랭킹 실패 1문항"), text);
  assert(text.includes("답 없음") && text.includes("0.200"), text);
});

Deno.test("runEval: 401 이면 바로 멈춘다", async () => {
  let n = 0;
  const call: Call = () => {
    n++;
    return Promise.resolve({ status: 401, body: { error: "unauthorized" } });
  };
  let message = "";
  await runEval({ cases, modes: ["vector"], call, sleep, delayMs: 0 }).catch((e) => message = e.message);
  assert(message.includes("401"), message);
  assertEquals(n, 1);
});
