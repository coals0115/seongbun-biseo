// tone-eval.mjs 가 남긴 결과(TONE_OUT)를 모범 답과 근거 항목으로 채점한다. 채점 모델은 답 모델과 다른 것을 쓴다(claude -p).
// 실행: node web/e2e/tone-judge.mjs <결과.json>
import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";

const rows = JSON.parse(readFileSync(process.argv[2], "utf8"));
const evidence = readFileSync(new URL("../../supabase/functions/chat/tone/evidence.ts", import.meta.url), "utf8");

// 모범 답이 없는 것(되묻기)은 낱말 채점만 한다
const items = rows
  .map((r, i) => ({ i, r }))
  .filter(({ r }) => r.ref)
  .map(({ i, r }) => ({
    id: i,
    "앞 대화": rows.slice(0, i).filter((p) => p.conv === r.conv).map((p) => ({ 질문: p.q, 답: p.text })),
    질문: r.q,
    "모범 답": r.ref,
    "채점할 답": r.text,
  }));

const system = [
  "화장품 성분 챗봇의 답을 채점한다. 항목마다 세 가지를 따로 본다.",
  "correct: 모범 답과 결론이 같다(말투와 길이는 달라도 된다).",
  "grounded: 근거에 없는 수치·효과·빈도·주의를 단정하지 않는다.",
  "focused: 물은 것에 먼저 답하고, 앞 대화에서 이미 말한 처방을 통째로 되풀이하지 않는다.",
  '각 칸은 "pass", "fail", "unknown" 중 하나다. 판단할 정보가 없으면 unknown.',
  'JSON 배열만 출력한다: [{"id":0,"correct":"pass","grounded":"pass","focused":"pass","why":"fail 이 있으면 한 문장"}]',
].join("\n");

const res = spawnSync(
  "claude",
  ["-p", "--safe-mode", "--no-session-persistence", "--tools", "", "--model", "sonnet", "--system-prompt", system],
  { input: `근거:\n${evidence}\n\n채점 항목:\n${JSON.stringify(items, null, 1)}`, encoding: "utf8", maxBuffer: 1 << 24, timeout: 300000 },
);
if (res.status !== 0) throw new Error(`claude 실패: ${res.stderr || res.stdout}`);
const verdicts = JSON.parse(res.stdout.slice(res.stdout.indexOf("["), res.stdout.lastIndexOf("]") + 1));

const KEYS = ["correct", "grounded", "focused"];
let all = 0;
for (const v of verdicts) {
  const failed = KEYS.filter((k) => v[k] !== "pass");
  if (!failed.length) all++;
  else console.log(`✗ ${rows[v.id].q} [${failed.map((k) => `${k}:${v[k]}`).join(", ")}] ${v.why ?? ""}\n   답: ${rows[v.id].text}`);
}
const count = (k) => verdicts.filter((v) => v[k] === "pass").length;
console.log(`모델 채점: 세 칸 모두 통과 ${all}/${items.length} (${KEYS.map((k) => `${k} ${count(k)}`).join(", ")})`);
