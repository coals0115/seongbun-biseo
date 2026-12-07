// 전성분 글(상세페이지·고시표에서 복사한 한 덩어리)을 성분 이름 목록으로 나눈다.
// 수집 스크립트와 「전성분 붙여 넣어 확인하기」 화면이 같이 쓴다.
import { cleanInci } from "./inci.ts";

export interface ParsedInci {
  /** 정리된 성분 이름(처음 나온 순서, 중복 없음) */
  inci: string[];
  /** 전성분 안에 적힌 함량(%). 「레티놀(1%)」, 「아스코빅애씨드(200,000ppm)」 */
  pct: Record<string, number>;
}

/** 쉼표·줄바꿈으로 나누되 괄호 안 쉼표는 자르지 않는다. 「1,2-헥산다이올」의 숫자 사이 쉼표는 다시 붙인다 */
function splitTop(text: string): string[] {
  const raw: string[] = [];
  let buf = "";
  let depth = 0;
  for (const ch of text + ",") {
    if (ch === "(" || ch === "（") depth++;
    else if (ch === ")" || ch === "）") depth = Math.max(0, depth - 1);
    if ((ch === "," || ch === "，" || ch === "\n" || ch === "、") && depth === 0) {
      raw.push(buf.trim());
      buf = "";
    } else {
      buf += ch;
    }
  }
  const merged: string[] = [];
  for (const t of raw) {
    if (!t) continue;
    if (merged.length && /^\d/.test(t) && /\d$/.test(merged[merged.length - 1])) merged[merged.length - 1] += "," + t;
    else merged.push(t);
  }
  return merged;
}

const AMOUNT_IN_PAREN = /^(.+?)\s*\((?:[^)]*?,\s*)?\s*([\d,.]+)\s*(%|ppm)\s*\)$/i;

/** 「전성분:」, 「[전성분]」, 「모든 성분」 같은 머리말을 뗀다 */
const stripHead = (text: string): string =>
  text.replace(/^\s*[\[【(]?\s*(화장품법에 따라 기재해야 하는\s*)?(전\s*성분|모든\s*성분|성분)\s*[\]】)]?\s*[:：]?\s*/u, "");

export function parseInciText(text: string): ParsedInci {
  const names: string[] = [];
  const pctRaw: [string, number][] = [];
  for (let t of splitTop(stripHead(text.normalize("NFC")))) {
    // 괄호 안 「200, 000ppm」 → 「200000ppm」
    t = t.replace(/\((.*)\)$/, (_m, inner: string) => "(" + inner.replace(/(\d),\s?(\d{3})(?!\d)/g, "$1$2") + ")");
    const m = t.match(AMOUNT_IN_PAREN);
    if (m) {
      const name = m[1].trim();
      const v = Number(m[2].replace(/,/g, ""));
      names.push(name);
      if (Number.isFinite(v)) pctRaw.push([name, m[3].toLowerCase() === "ppm" ? v / 10000 : v]);
    } else {
      names.push(t.replace(/\s*\([^)]*\)$/, "").trim() || t);
    }
  }
  const inci = cleanInci(names);
  const pct: Record<string, number> = {};
  for (const [k, v] of pctRaw) {
    const c = cleanInci([k]);
    if (c.length === 1 && inci.includes(c[0]) && !(c[0] in pct)) pct[c[0]] = v;
  }
  return { inci, pct };
}
