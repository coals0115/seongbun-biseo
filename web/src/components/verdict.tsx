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

const MARK = {
  good: <path d="m5 12.5 4.5 4.5L19 7.5" />,
  bad: <path d="M6.5 6.5l11 11M17.5 6.5l-11 11" />,
  unknown: <path d="M9 9.2a3 3 0 1 1 4.6 2.5c-1 .7-1.6 1.2-1.6 2.5M12 17.6v.2" />,
} as const;

/** 한 줄 앞의 표시: 맞음(체크)·걸림(가위표)·모름(물음표). 뜻은 옆 글자가 말하므로 화면 낭독에서는 읽지 않는다 */
export function FitMark({ kind, level }: { kind: "good" | "bad" | "unknown"; /** 걸림의 색: 감점이면 cut */ level?: Level }) {
  return (
    <svg className={`mark ${kind}${kind === "bad" && level === "cut" ? " cut" : ""}`} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {MARK[kind]}
    </svg>
  );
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
