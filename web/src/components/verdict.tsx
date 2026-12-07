// 결과 칩(통과·감점·제외)·근거 세기 칸 (프로토타입 stamp·grade·LV·GR)
import { activeRules, GOOD, ruleMatches, type RuleId } from "@core/mod.ts";

export type Level = "pass" | "cut" | "out";

export const LV: Record<Level, [string, string]> = {
  pass: ["통과", "내 기준을 통과했어요"],
  cut: ["감점", "감점 기준에 걸렸어요"],
  out: ["제외", "제외 기준에 걸렸어요"],
};

export const GR: Record<number, string> = {
  4: "근거 강함",
  3: "근거 있음",
  2: "근거 약함",
  1: "근거 거의 없음",
};

export const won = (n: number) => n.toLocaleString("ko-KR") + "원";
export const perMlText = (n: number) => `${n.toLocaleString("ko-KR")}원/ml`;

export function Stamp({ level }: { level: Level }) {
  return <span className={`stamp ${level}`}>{LV[level][0]}</span>;
}

export function Grade({ n, text }: { n: number; text: string }) {
  return (
    <span className="grade">
      <span className={`cells g${n}`}>
        <i></i>
        <i></i>
        <i></i>
        <i></i>
      </span>
      {text}
    </span>
  );
}

/** 전성분 글자 색: 켜 둔 기준(안전 규칙은 늘)에 걸리면 out/cut, 눈여겨볼 성분이면 good */
export function ingKind(i: string, on: ReadonlySet<RuleId>): "out" | "cut" | "good" | "" {
  let cut = false;
  for (const r of activeRules(on)) {
    if (!ruleMatches(r, i)) continue;
    if (r.kind === "out") return "out";
    cut = true;
  }
  return cut ? "cut" : GOOD.includes(i) ? "good" : "";
}
