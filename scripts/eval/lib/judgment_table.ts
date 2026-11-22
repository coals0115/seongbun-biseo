// 사용자 vault 의 전수 판정표(립·쿠션) 마크다운을 평가 정답으로 읽는다. 판정표는 평가 정답으로만 쓴다(D8)
import type { Level } from "../../../supabase/functions/_shared/core/mod.ts";

export interface JudgedItem {
  verdict: Level;
  name: string;
  url: string;
  source: "daiso" | "oliveyoung";
  /** 판정표 마지막 칸(사유) */
  reason: string;
  /** 판정표의 가격 칸(원). 없으면 null */
  price: number | null;
  /** 이 줄이 속한 `##` 절 제목 */
  section: string;
}

/** ✅ 통과 · ⚠️ 감점 · ❌ 제외. ❓(전성분 확인 못 함)은 정답이 없어서 뺀다 */
const VERDICT: Record<string, Level> = { "✅": "pass", "⚠": "cut", "❌": "out" };

const LINK = /^\[(.*)\]\((https?:\/\/[^)\s]+)\)$/;

export function parseJudgmentTable(md: string): JudgedItem[] {
  const out: JudgedItem[] = [];
  let section = "";
  for (const line of md.split("\n")) {
    const h = line.match(/^##\s+(.+?)\s*$/);
    if (h) {
      section = h[1];
      continue;
    }
    if (!line.startsWith("|")) continue;
    const cells = line.trim().replace(/^\|/, "").replace(/\|$/, "").split("|").map((c) => c.trim());
    if (cells.length < 3) continue;
    const mark = cells[0].replace(/️/g, "");
    const verdict = VERDICT[mark];
    if (!verdict) continue;
    const link = cells[1].match(LINK);
    if (!link) continue;
    const url = link[2];
    const source = url.includes("daisomall.co.kr") ? "daiso" : url.includes("oliveyoung.co.kr") ? "oliveyoung" : null;
    if (!source) continue;
    const won = cells[2].replace(/[,원\s]/g, "");
    out.push({
      verdict,
      name: link[1],
      url,
      source,
      reason: cells[cells.length - 1],
      price: /^\d+$/.test(won) ? Number(won) : null,
      section,
    });
  }
  return out;
}
