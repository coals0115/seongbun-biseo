// 전성분 글(상세페이지·고시표에서 복사한 한 덩어리)을 성분 이름 목록으로 나눈다.
// 수집 스크립트와 「전성분 붙여 넣어 확인하기」 화면이 같이 쓴다.
import { cleanInci } from "./inci.ts";

export interface ParsedInci {
  /** 정리된 성분 이름(처음 나온 순서, 중복 없음) */
  inci: string[];
  /** 전성분 안에 적힌 함량(%). 「레티놀(1%)」, 「아스코빅애씨드(200,000ppm)」 */
  pct: Record<string, number>;
}

/** 조각 전체가 자리 번호뿐이다: 「1」, 「*1」, 「1,2」(1,2,6-헥산트라이올의 앞부분), 「4,4'」 */
const LOCANT_ONLY = /^[^\p{L}\p{N}]*\d{1,2}'?(?:,\d{1,2}'?)*$/u;
/** 공백으로 이어 붙인 목록에서 마지막 낱말이 자리 번호 한 자리다: 「정제수 1」 + 「2-헥산다이올 글리세린」 */
const LOCANT_LAST_WORD = /\s[^\p{L}\p{N}\s]*\d$/u;
/** 천 단위 쉼표: 「*1,500,000ppm」, 「레티놀 1,000IU/g」. 세 자리 숫자로 시작하는 성분 이름은 없다 */
const THOUSANDS_NEXT = /^\d{3}(?!\d)/;

/**
 * 쉼표로 잘린 두 조각을 다시 붙일지. 숫자로 끝나고 숫자로 시작한다고 다 붙이면
 * 「글리세레스-26, 1,2-헥산다이올」이 한 성분이 되므로, 아래 경우만 붙인다.
 * - 앞 조각이 자리 번호뿐일 때: 「1」 + 「2-헥산다이올」, 「1,2」 + 「6-헥산트라이올」
 * - 공백으로 이어 붙인 목록: 앞 조각의 마지막 낱말이 한 자리 숫자이고 뒤가 「숫자-」로 시작할 때
 * - 천 단위 쉼표: 뒤 조각이 세 자리 숫자로 시작할 때
 */
function rejoin(prev: string, next: string): boolean {
  if (/^\d{1,2}'?(?:-|$)/.test(next) && LOCANT_ONLY.test(prev)) return true;
  if (/^\d{1,2}'?-/.test(next) && LOCANT_LAST_WORD.test(prev)) return true;
  // 이름 가운데 자리 번호: 「2-브로모-2-나이트로프로판-1」 + 「3-디올」
  if (/[가-힣]-\d{1,2}'?$/.test(prev) && /^\d{1,2}'?-(?:디올|다이올|디옥산|다이옥산|디온|다이온)/.test(next)) return true;
  return THOUSANDS_NEXT.test(next) && /(?:^|\D)\d{1,3}$/.test(prev);
}

/** 쉼표·줄바꿈으로 나누되 괄호 안 쉼표는 자르지 않는다. 「1,2-헥산다이올」의 숫자 사이 쉼표는 다시 붙인다 */
function splitTop(text: string): string[] {
  const raw: string[] = [];
  let buf = "";
  let depth = 0;
  // 성분 사이를 「, 」로 띄어 쓴 글에서는 숫자 사이에 붙여 쓴 쉼표가 이름의 일부다(「2-올레아미도-1,3-옥타데칸디올」)
  const tight = (text.match(/[,，](?=\S)/g) ?? []).length - (text.match(/\d'?,(?=\d)/g) ?? []).length;
  const spaced = (text.match(/[,，]\s/g) ?? []).length > 3 * tight;
  const src = text + ",";
  for (let i = 0; i < src.length; i++) {
    const ch = src[i];
    if (ch === "(" || ch === "（") depth++;
    else if (ch === ")" || ch === "）") depth = Math.max(0, depth - 1);
    const inName = ch === "," && spaced && /\d'?$/.test(buf) && /\d/.test(src[i + 1] ?? "");
    // 「아이소아밀라우레이트. 2,3-부탄다이올」처럼 쉼표 자리에 마침표를 친 글도 나눈다
    const period = ch === "." && /[가-힣)]$/.test(buf) && /\s/.test(src[i + 1] ?? "");
    if ((ch === "," || ch === "，" || ch === "\n" || ch === "、" || period) && depth === 0 && !inName) {
      raw.push(buf.trim());
      buf = "";
    } else {
      buf += ch;
    }
  }
  const merged: string[] = [];
  for (const t of raw) {
    if (!t) continue;
    if (merged.length && rejoin(merged[merged.length - 1], t)) merged[merged.length - 1] += "," + t;
    else merged.push(t);
  }
  return merged;
}

const AMOUNT_IN_PAREN = /^(.+?)\s*\((?:[^)]*?,\s*)?\s*([\d,.]+)\s*(%|ppm)\s*\)$/i;

/** 이름 끝에 붙는 구조 괄호 앞말: 「폴리(부틸시아노아크릴레이트)」, 「…비스(하이드록시프로필에틸헥실에터)」 */
const STRUCT_PREFIX = /(?:폴리|비스|트리스|테트라키스|테트라|펜타|헥사|다이|트라이|하이드롤라이즈드)-?$/;

/**
 * 이름 끝의 괄호가 표준 이름의 일부인지. 일부가 아니면(함량·설명) 뗀다.
 * 식약처 표준명 중 괄호로 끝나는 173개를 보고 정한 규칙이다.
 * - 뗀다: 함량 「(1%)」·「(0.0025mg)」, 공백이 든 설명 「(아벤느 온천수)」·「(BI 727 V2)」
 * - 둔다: 번호뿐인 괄호 「적색104호의(1)」, 구조 앞말 뒤 괄호 「폴리(아마씨오일)」,
 *         화학식 조각(「C숫자」로 시작하거나 「-숫자」가 든 것) 「(C6-14올레핀)」·「(트라이펩타이드-6)」,
 *         빗금이 둘 이상인 원료 나열 「하이드롤라이즈드(…추출물/…추출물/…즙)」
 * - 나머지 「(보습제)」·「(어성초추출물)」·「(Aqua)」 같은 한 낱말 설명은 뗀다
 */
function parenIsName(before: string, inner: string): boolean {
  if (/\d\s*(?:%|ppm|ppb|mg|㎎|g|ml|iu)(?![a-z])/i.test(inner)) return false;
  if (/\s/.test(inner.trim())) return false;
  if (/^\d{1,2}$/.test(inner)) return true;
  if (STRUCT_PREFIX.test(before)) return true;
  if (/^C\d/.test(inner) || /-\d/.test(inner)) return true;
  return (inner.match(/\//g) ?? []).length >= 2;
}

/** 끝 괄호가 함량·설명이면 뗀다. 괄호 안에 괄호가 있어도 짝을 맞춰 한 덩어리로 본다 */
function stripTailParen(t: string): string {
  if (!t.endsWith(")")) return t;
  let depth = 0;
  for (let i = t.length - 1; i >= 0; i--) {
    if (t[i] === ")") depth++;
    else if (t[i] === "(" && --depth === 0) {
      const before = t.slice(0, i).trimEnd();
      if (!before || parenIsName(before, t.slice(i + 1, -1))) return t;
      return before;
    }
  }
  return t;
}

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
      names.push(stripTailParen(t));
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
