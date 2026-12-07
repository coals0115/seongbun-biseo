// 올리브영 수집본(list.jsonl + detail.jsonl)을 products 표 행으로 만들어 넣는다.
//   deno run -A scripts/build-products.ts <수집 폴더> [--ingest] [--out rows.json] [--collected-at ISO]
// --ingest 가 없으면 행 수와 종류별 개수만 찍는다(DB 에 쓰지 않는다).
import { parseInciText } from "../supabase/functions/_shared/core/mod.ts";
import type { RawProduct } from "../supabase/functions/_shared/core/mod.ts";
import { supabaseAdmin } from "./lib/env.ts";
import { toProductRow, type ProductRow } from "./lib/product_row.ts";

interface ListRow {
  no: string;
  brand: string;
  name: string;
  price: number | null;
  org: number | null;
  img: string;
  catCode: string;
  catName: string;
  rank: number;
}
interface DetailRow {
  no: string;
  err?: number;
  articles?: { title: string; items: [string, string][] }[];
}

const readJsonl = <T>(path: string): T[] =>
  Deno.readTextFileSync(path).split("\n").filter(Boolean).map((l) => JSON.parse(l) as T);

/** 올리브영 카테고리 → 성분 비서 종류. 더모 코스메틱처럼 섞인 카테고리는 null(이름으로 정한다) */
export const CAT_BY_SOURCE: Record<string, string | null> = {
  "스킨/토너": "토너",
  "에센스/세럼/앰플": "세럼",
  "크림": "크림",
  "로션": "로션",
  "미스트/오일": null,
  "선크림": "선크림",
  "선스틱": "선스틱",
  "선쿠션": "선쿠션",
  "선스프레이/선패치": "선스프레이·패치",
  "태닝/애프터선": "애프터선",
  "시트팩": "마스크",
  "패드": "패드",
  "페이셜팩": "팩",
  "코팩": "코팩",
  "패치": "패치",
  "클렌징폼/젤": "클렌징폼",
  "클렌징오일/밤": "클렌징오일·밤",
  "클렌징워터/밀크": "클렌징워터",
  "필링/스크럽": "필링",
  "클렌징티슈/패드": "클렌징티슈",
  "립/아이리무버": "리무버",
  "더모스킨케어": null,
  "더모클렌징": null,
  "더모선케어": null,
  "더모마스크팩": null,
  "더모바디케어": null,
  "베이스메이크업": "베이스메이크업",
  "립메이크업": "립",
  "바디로션/크림": "바디로션",
  "샤워/입욕": "바디워시",
  "핸드케어": "핸드",
  "바디세럼/오일/미스트": "바디오일·미스트",
  "샴푸/스케일러": "샴푸",
  "트리트먼트/팩": "트리트먼트",
  "두피에센스": "두피에센스",
  "헤어에센스": "헤어에센스",
  "스킨케어세트": "세트",
};

/** 이름으로 종류 정하기. 앞 단어가 브랜드·수식어인 경우가 많아서, 이름에서 맨 뒤에 나온 종류 단어로 정한다 */
export function catByName(name: string, sourceCat: string): string {
  const n = name.replace(/\[[^\]]*\]|\([^)]*\)/g, " ");
  if (/선크림|선스틱|선 스틱|선젤|선세럼|선에센스|선밀크|자외선|선로션|선쿠션|선블록|선케어|UV/i.test(n)) {
    if (/스틱/.test(n)) return "선스틱";
    if (/쿠션/.test(n)) return "선쿠션";
    return "선크림";
  }
  if (/샴푸/.test(n)) return "샴푸";
  // 씻어 내는 제품은 뒤에 「젤」·「오일」·「밤」이 붙어도 세안제다(「클렌징 젤」, 「클렌징 오일」)
  if (!/바디|핸드|풋/.test(n) && /클렌징|클렌저|미셀라|세안/.test(n)) {
    if (/오일|밤(?![가-힣])/.test(n)) return "클렌징오일·밤";
    if (/워터|밀크|미셀라/.test(n)) return "클렌징워터";
    if (/티슈|패드/.test(n)) return "클렌징티슈";
    return "클렌징폼";
  }
  if (/바디|핸드|풋/.test(n)) {
    if (/워시|클렌저|스크럽/.test(n)) return "바디워시";
    if (/핸드/.test(n)) return "핸드";
    if (/오일|미스트/.test(n)) return "바디오일·미스트";
    return "바디로션";
  }
  const words: [RegExp, string][] = [
    [/패드/g, "패드"],
    [/폼|워시/g, "클렌징폼"],
    [/필링|스크럽/g, "필링"],
    [/패치/g, "패치"],
    [/마스크|시트/g, "마스크"],
    [/팩(?!토리)/g, "팩"],
    [/토너|스킨(?! ?부스터|케어)|토닉/g, "토너"],
    [/미스트/g, "미스트"],
    [/크림(?!미)|밤(?![가-힣])|겔|젤/g, "크림"],
    [/앰플|세럼|에센스|부스터/g, "세럼"],
    [/오일/g, "페이스오일"],
    [/로션|에멀전|에멀젼|플루이드/g, "로션"],
  ];
  let last: [number, string] = [-1, "기타"];
  for (const [re, c] of words) {
    for (const m of n.matchAll(re)) if (m.index > last[0]) last = [m.index, c];
  }
  if (last[1] === "기타" && sourceCat === "미스트/오일") return /오일/.test(n) ? "페이스오일" : "미스트";
  return last[1];
}

const paOf = (name: string): "vc" | "ret" | "nia" | null =>
  /레티놀|레티날|레티노/.test(name)
    ? "ret"
    : /비타민 ?C|비타C|비타 C|아스코빅|비타민씨/i.test(name)
    ? "vc"
    : /나이아신/.test(name)
    ? "nia"
    : null;
const PA_ING = { nia: ["나이아신아마이드"], vc: ["아스코빅애씨드"], ret: ["레티놀", "레티날", "레틴알"] } as const;
const PA_WORD = { nia: /나이아신(아마이드)?/, vc: /비타민 ?C|비타C|비타 C|아스코빅(애씨드)?|비타민씨/i, ret: /레티놀|레티날|레티노[가-힣]*/ } as const;

// 용량 한 항: 「350ml」, 「30ml*2ea」, 「50」(뒤 항의 단위를 따른다). 「B5+」·「SPF50+」의 숫자는 앞이 글자라 항이 아니다
const TERM = "(\\d+(?:\\.\\d+)?)\\s*(?:(ml|g)(?![a-wyz\\d.]|x(?!\\s*\\d))|(?![a-z\\d.]))(?:\\s*[*x×]\\s*(\\d+)\\s*(?:ea|개|입)?)?";
const CHAIN = new RegExp(`(?<![a-z\\d.])${TERM}(?:\\s*\\+\\s*${TERM})*`, "gi");

/**
 * 글에서 용량 표기를 찾아 값으로 바꾼다. 「350ml + 350ml」·「350+100ML」·「50+50ml」처럼 「+」 바로 뒤에
 * 숫자가 오는 표기는 같은 것을 더한 것으로 보고 합친다(「토너 200ml + 크림 50ml」은 숫자가 바로 안 와서 200).
 * 「30ml*2」는 그 항만, 뒤에 띄어 쓴 「2입」·「2개」는 합친 값 전체에 곱한다. ml 과 g 가 섞이면 앞의 것만 센다
 */
function volumesIn(text: string): number[] {
  const out: number[] = [];
  for (const m of text.matchAll(CHAIN)) {
    const terms = [...m[0].matchAll(new RegExp(TERM, "gi"))].map((t) => ({
      v: Number(t[1]),
      unit: t[2]?.toLowerCase(),
      n: t[3] ? Number(t[3]) : 1,
    }));
    const unit = terms.find((t) => t.unit)?.unit;
    if (!unit) continue; // 「100+100매」, 「7+1」
    let last = terms.length - 1;
    while (!terms[last].unit) last--; // 단위 없이 끝난 항(「50ml+1」)은 용량이 아니다
    let sum = 0;
    for (const t of terms.slice(0, last + 1)) {
      if (t.unit && t.unit !== unit) break;
      sum += t.v * (t.n >= 2 && t.n <= 20 ? t.n : 1);
    }
    const pack = text.slice(m.index + m[0].length).match(/^\s*(\d+)\s*(?:입|개|매|ea)(?![가-힣a-z])/i);
    const n = pack ? Number(pack[1]) : 1;
    out.push(sum * (n >= 2 && n <= 20 ? n : 1));
  }
  return out;
}

/**
 * 판매가에 해당하는 용량(ml 또는 g). ml당 가격의 분모라서, 확실하지 않으면 null 로 둔다.
 * - 제품 이름의 괄호 밖 첫 용량이 본품이다. 「50+50ml」·「350ml + 350ml 리필팩」처럼 같은 것을 더한 표기는 합치고, 「2입」·「*2」·「x2」는 곱한다
 * - 괄호 안 「(+크림 20ml)」 같은 증정품은 세지 않는다(다른 제품일 수 있다)
 * - 「(500ml/250ml)」·「30ml/50ml 택1」·「700G & 500G」처럼 용량을 고르는 상품은 어느 값의 가격인지 몰라 null
 * - 괄호 밖에 용량이 없으면 증정이 아닌 괄호(「토너 (250ml)」·「기획(150ml+30ml*2ea)」) 안을 보고, 하나일 때만 쓴다
 * - 이름에 용량이 없으면 고시표의 용량 칸을 쓰되, 표기가 하나일 때만 쓴다
 */
export function volumeOf(vol: string, title: string): number | null {
  const ok = (v: number) => (v > 0 && v < 100000 ? v : null);
  const name = title.replace(/\s+/g, " ");
  // 용량 선택지: 「숫자ml/숫자ml」, 「숫자G & 숫자G」
  if (/\d\s*(?:ml|g)\s*[\/&]\s*\d+(?:\.\d+)?\s*(?:ml|g)(?![a-z])/i.test(name)) return null;
  const outside = volumesIn(name.replace(/\([^)]*\)|\[[^\]]*\]/g, " "));
  if (outside.length) return ok(outside[0]);
  // 「(+10ml)」·「(세럼 10ml 증정)」처럼 덤만 적은 괄호는 본품 용량이 아니다. 「(본품200ml+키트 증정)」은 본품이 같이 적혀 있어 본다
  const parens = [...name.matchAll(/\(([^)]*)\)/g)].map((m) => m[1].trim()).filter((p) => !/^\+/.test(p) && !(/증정|추가/.test(p) && !p.includes("+")));
  const inParen = parens.flatMap(volumesIn);
  if (inParen.length === 1) return ok(inParen[0]);
  if (inParen.length > 1) return null;
  const inVol = volumesIn(vol);
  return inVol.length === 1 ? ok(inVol[0]) : null;
}

/** 전성분이 이보다 많으면 여러 제품을 한 칸에 적은 것이다(골라담기·N종 모음). 한 제품은 많아야 100개 남짓이다 */
const MAX_INCI = 120;

const BULLET = "[*●■▶▷◆◇○◎※#·]";
/** 쉼표·줄바꿈으로 나뉜 항목이 3개 이상이면 전성분 목록이다 */
const isList = (s: string): boolean => (s.trim().match(/[,，、]|\n\s*(?=\S)/g) ?? []).length >= 2;

/**
 * 구성품 머리말의 자리([시작, 끝))를 찾는다. 수집한 고시표 원문에서 본 모양들이다.
 * - 대괄호: 「[토너] 정제수, …」, 「[1025 독도토너 500ml / 200ml]⏎정제수, …」, 「[본품] 제품 이름⏎정제수, …」. 「[ILN32346]」 같은 제조 번호는 아니다
 * - 줄 머리 「이름 :」: 「● 토너 : 정제수, …」, 「아쿠아 오아시스 토너 300ml (본품/일반화장품) : 정제수, …」, 「1) 모로칸로즈:수크로오스, …」
 * - 한 줄이 통째로 이름: 「*토너⏎정제수, …」, 「01 디토핑크⏎…」(쉼표 없는 짧은 줄이고 다음 줄이 목록일 때)
 * - 줄 가운데: 「… ■증정 정제수, …」, 「… 2) 정제수, …」, 「… 증정 : 정제수, …」
 * - 머리말 없이 「정제수,」로 새 줄이 시작하면 거기서 다음 구성품이 시작한다
 */
function componentHeads(text: string): [number, number][] {
  const heads: [number, number][] = [];
  const lines = text.split("\n");
  const starts: number[] = [];
  let off = 0;
  for (const l of lines) {
    starts.push(off);
    off += l.length + 1;
  }
  const nextLine = (i: number) => lines.slice(i + 1).find((l) => l.trim()) ?? "";
  const prevLine = (i: number) => lines.slice(0, i).reverse().find((l) => l.trim()) ?? "";
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const s = starts[i];
    const t = line.trim();
    if (!t) continue;
    const commas = (line.match(/[,，、]/g) ?? []).length;
    const afterListLine = !!prevLine(i).trim() && !/[,，、]\s*$/.test(prevLine(i));
    // 한 줄이 통째로 이름
    const next = nextLine(i);
    if (!commas && t.length <= 45 && /\p{L}/u.test(t) && !/^[,(]/.test(t) && isList(next) && !/^\s*[,，、]/.test(next) && (!prevLine(i) || afterListLine)) {
      heads.push([s, s + line.length]);
      continue;
    }
    // 줄 머리 「이름 :」
    const label = line.match(new RegExp(`^\\s*(?:/\\s*)?${BULLET}*\\s*[^,，、:：\\n]{1,45}?[:：]\\s*`, "u"));
    if (label && !/^\s*\[/.test(line)) heads.push([s, s + label[0].length]);
    else if (afterListLine && /^\s*정제수\s*[,，]/.test(line) && commas >= 2) heads.push([s, s]);
    // 대괄호(줄 어디든)
    for (const m of line.matchAll(/(?:\/\s*)?\[([^\]]{1,45})\]/g)) {
      if (/^[A-Za-z]{2,4}\s?\d{4,}$/.test(m[1].trim())) continue;
      heads.push([s + m.index, s + m.index + m[0].length]);
    }
    // 줄 가운데 글머리표(■●▶)·번호·「증정 :」. 「*리모넨」의 별표는 머리말이 아니라서 보지 않는다
    const from = label ? label[0].length : 0;
    const rest = line.slice(from);
    for (const m of rest.matchAll(/[●■▶▷◆◇○◎]\s*|(?<=^|\s)\d{1,2}\)\s*|(?<=^|[\s,，])(?=(?:본품|증정품?|사은품)\s*[:：])/gu)) {
      const kind = /^\d/.test(m[0]) ? "번호" : m[0] ? "글머리표" : "낱말";
      if (kind === "번호" && !/(?:^|\s)1\)/.test(text)) continue; // 「1)」 없이 나온 「2)」는 번호가 아니다
      const after = rest.slice(m.index + m[0].length);
      // 이름은 콜론까지. 글머리표 뒤에서는 콜론이 없어도 띄어 쓴 첫 낱말을 이름으로 본다(「■증정 정제수, …」)
      const name = after.match(/^[^,，、:：\n]{1,30}?[:：]\s*/) ?? (kind === "글머리표" ? after.match(/^[^\s,，、:：]{1,30}\s+(?=\S)/) : null);
      if (kind === "낱말" && !name) continue;
      const at = s + from + m.index;
      heads.push([at, at + m[0].length + (name?.[0].length ?? 0)]);
    }
  }
  heads.sort((a, b) => a[0] - b[0] || b[1] - a[1]);
  // 겹치는 것은 앞의 것만 남긴다
  const out: [number, number][] = [];
  for (const h of heads) if (!out.length || h[0] >= out[out.length - 1][1]) out.push(h);
  return out;
}

/**
 * 구성품이 여럿인 전성분 글에서 첫 구성품(본품)의 전성분만 꺼낸다. 합쳐서 판정하면 증정 크림의 향료 때문에
 * 본품 토너가 걸러지고, 머리말 낱말(「젤크림」)이 성분으로 들어간다. 목록이 둘 이상 있을 때만 자르고,
 * 아니면 글을 그대로 돌려준다
 */
export function firstComponent(text: string): { text: string; parts: number } {
  const t = text.replace(/\r/g, "");
  const heads = componentHeads(t);
  if (!heads.length) return { text: t, parts: 1 };
  const bodies = [t.slice(0, heads[0][0])];
  heads.forEach((h, i) => bodies.push(t.slice(h[1], heads[i + 1]?.[0] ?? t.length)));
  const lists = bodies.filter(isList);
  return lists.length >= 2 ? { text: lists[0].trim(), parts: lists.length } : { text: t, parts: 1 };
}

/**
 * 목록 뒤에 붙은 각주 줄을 지우고, 이름 가운데에서 꺾인 줄을 잇는다.
 * - 각주: 앞줄이 쉼표로 끝나지 않았는데 「*」·「※」·「+」로 시작하는 줄(「*CeraACT」, 「+표시: …」), 「*」로 끝나는 설명 줄(「히아루론산 총량 140ppm*」)
 * - 꺾인 줄: 좁은 칸에 맞춰 줄을 바꾼 글(4줄 이상, 줄 길이 가운데값 45자 이하)에서 쉼표 없이 끝난 줄은 다음 줄과 한 이름이다
 *   (「라미나리아⏎오크롤레우카추출물」). 다음 줄이 「(」로 시작하면 줄 수와 상관없이 잇는다
 */
export function tidyLines(text: string): string {
  if (!/[,，、]/.test(text)) return text; // 한 줄에 성분 하나씩 적은 글은 건드리지 않는다
  const kept: string[] = [];
  for (const raw of text.split("\n")) {
    const line = raw.trim();
    if (!line) continue;
    const prev = kept[kept.length - 1] ?? "";
    const loose = kept.length > 0 && !/[,，、]$/.test(prev) && !/^[,，、]/.test(line);
    if (loose && (/^[*※+]/.test(line) || (/\*$/.test(line) && /\s/.test(line) && !/[,，、]/.test(line)))) continue;
    kept.push(line);
  }
  const lens = kept.map((l) => l.length).sort((a, b) => a - b);
  const wrapped = kept.length >= 4 && lens[Math.floor(lens.length / 2)] <= 45;
  let out = "";
  kept.forEach((line, i) => {
    if (i === 0) out = line;
    else {
      const prev = kept[i - 1];
      const midName = !/[,，、]$/.test(prev) && !/^[,，、]/.test(line) && /[,，、]/.test(prev) && !/^정제수\s*[,，]/.test(line);
      out += (midName && (wrapped || line.startsWith("(")) ? "" : "\n") + line;
    }
  });
  return out;
}

/** 1글자인데 표준명인 성분(식약처 원료성분정보) */
const ONE_CHAR_NAMES = new Set(["금", "꿀", "팥", "황", "쌀", "감", "락", "콩", "귤"]);

/**
 * 성분 이름으로 보기 어려운 것을 고른다. 변환 뒤에 세어서 0에 가까운지 본다.
 * 낱말이 조사·문장 어미로 끝남(안내 문장 조각), 마침표, 자리 번호가 아닌 쉼표, 1글자, 숫자뿐, 콜론·대괄호, 용량·함량으로 끝남, 괄호 짝이 안 맞음
 */
/** 제품 종류 낱말뿐이거나 「○○ 수분크림」처럼 종류 낱말로 끝나는 구성품 이름 */
const PART_WORD = /(?:크림|토너|세럼|로션|앰플|에센스|젤|겔|패드|마스크|미스트|클렌저|폼|오일|밤|스틱|쿠션|팩|본품|리필|증정품?)$/;
export function isPartName(n: string): boolean {
  const t = n.trim();
  if (/^(?:크림|토너|세럼|로션|앰플|에센스|젤|겔|패드|마스크|미스트|클렌저|폼|밤|스틱|쿠션|팩|본품|리필|증정품?)$/.test(t)) return true;
  // 띄어 쓴 두 낱말 이상이 종류 낱말로 끝나면 구성품 이름이다(성분 이름은 띄어 쓰지 않고 「…오일」은 한 낱말이다)
  return /\s/.test(t) && PART_WORD.test(t) && !/오일$/.test(t);
}

export function suspiciousNames(names: Iterable<string>): string[] {
  const out: string[] = [];
  for (const n of new Set(names)) {
    const words = n.trim().split(/\s+/);
    const open = (n.match(/\(/g) ?? []).length, close = (n.match(/\)/g) ?? []).length;
    // 「1,2-헥산다이올」·「4,4'-…」·「N,N-…」의 쉼표와 「0.5」의 점은 이름의 일부다
    const plain = n.replace(/(\d'?),(?=\d)/g, "$1").replace(/(^|[^A-Za-z])([A-Za-z]),(?=[A-Za-z\d])/g, "$1$2").replace(/(\d)\.(?=\d)/g, "$1");
    const bad = (n.length === 1 && !ONE_CHAR_NAMES.has(n)) ||
      !/[\p{L}]/u.test(n) ||
      /[.。,，:：\[\]™®]/.test(plain) ||
      /(?:니다|세요|하며|하고|에서|으로|[가-힣][은는을를])$/.test(n) ||
      (words.length > 1 && words.some((w) => /[가-힣](?:은|는|이|가|을|를|의|에|로|와|과|도)$/.test(w))) ||
      /\d\s*(?:ml|g|mg|매|ppm|ppb|%)\)?$/i.test(n) ||
      /^[(\/]/.test(n) ||
      open !== close;
    if (bad) out.push(n);
  }
  return out;
}

/** 제품명에 적힌 주 성분 함량: 성분 이름 바로 뒤에 나오는 「숫자%」 */
export function pctInName(name: string, pa: "vc" | "ret" | "nia"): number | null {
  const at = name.search(PA_WORD[pa]);
  if (at < 0) return null;
  const m = name.slice(at).match(/^[^%]{0,24}?(\d+(?:\.\d+)?)\s*(?:%|퍼센트)/);
  if (!m) return null;
  const v = Number(m[1]);
  return v > 0 && v <= 40 ? v : null;
}

export function build(
  list: ListRow[],
  details: DetailRow[],
): { rows: Map<string, { raw: RawProduct; extra: { img: string | null; rank: number; sourceCat: string } }>; skipped: Record<string, number>; firstOnly: number } {
  const meta = new Map(list.map((x) => [x.no, x]));
  const rows = new Map<string, { raw: RawProduct; extra: { img: string | null; rank: number; sourceCat: string } }>();
  const skipped: Record<string, number> = {};
  let firstOnly = 0; // 구성품이 여럿이라 첫 구성품만 쓴 제품 수
  const skip = (why: string) => (skipped[why] = (skipped[why] ?? 0) + 1);
  for (const d of details) {
    const x = meta.get(d.no);
    if (!x || rows.has(d.no)) continue;
    if (d.err || !d.articles?.length) {
      skip("고시표 없음");
      continue;
    }
    if (!x.price) {
      skip("가격 없음");
      continue;
    }
    const items = new Map<string, string>();
    let kind0 = "";
    for (const a of d.articles) {
      kind0 = kind0 || a.title;
      for (const [k, v] of a.items) if (!items.has(k)) items.set(k, v);
    }
    const find = (test: (k: string) => boolean) => [...items].find(([k]) => test(k))?.[1] ?? "";
    const inciText = find((k) => k.includes("모든 성분") || k.includes("전성분")) || find((k) => k.includes("성분") && !k.includes("주의"));
    // 구성품이 여럿이면 첫 구성품(본품)의 전성분만 판정에 쓴다
    const comp = firstComponent(inciText);
    if (comp.parts > 1) firstOnly++;
    const parsed = parseInciText(tidyLines(comp.text));
    // 고시표 글의 줄바꿈 때문에 이름 가운데에 공백이 끼는 일이 있다(「소듐아세틸레 이티드하이알루로네이트」).
    // 표준명은 붙여 쓰므로 공백을 없애 같은 성분으로 모은다
    const squash = (n: string) => n.replace(/\s+/g, "");
    // 구성품 이름(「크림」, 「1.크림」, 「PDRN 수분크림」)과 잘린 조각(「/석시네이트」)은 성분이 아니다.
    // 판정·검색에 성분처럼 나오지 않게 뺀다(빼고 나서 3개 미만이면 아래에서 「전성분 없음」으로 뺀다)
    const odd = new Set(suspiciousNames(parsed.inci));
    const inci = [...new Set(parsed.inci.filter((n) => !odd.has(n) && !isPartName(n)).map(squash))];
    const inciPct = Object.fromEntries(Object.entries(parsed.pct).map(([k, v]) => [squash(k), v]));
    // 전성분이 없거나(「상세페이지 참조」) 여러 구성품이 섞여 성분으로 읽히지 않으면 뺀다
    if (inci.length < 3) {
      skip("전성분 없음");
      continue;
    }
    if (inci.some((i) => i.length > 60)) {
      skip("전성분을 못 나눔");
      continue;
    }
    // 머리말 없이 여러 종을 이어 적은 골라담기 상품은 무엇을 판정하는지 알 수 없다
    if (inci.length > MAX_INCI) {
      skip("전성분이 너무 많음(여러 제품 묶음)");
      continue;
    }
    const vol = find((k) => k.includes("용량") || k.includes("중량"));
    const fn = find((k) => k.includes("기능성")).includes("필함");
    const name = x.name.replace(/\s+/g, " ").trim();
    const pa = paOf(name);
    let pct: number | null = pa ? pctInName(name, pa) : null;
    if (pct == null && pa) {
      for (const i of PA_ING[pa]) {
        if (i in inciPct) {
          pct = inciPct[i];
          break;
        }
      }
    }
    let cat = CAT_BY_SOURCE[x.catName] ?? catByName(name, x.catName);
    if (cat === "기타" && pa) cat = "세럼"; // 「나이아신아마이드 10% + 징크 1%」처럼 종류 단어가 없는 활성 성분 제품
    const kind = kind0.includes("의약외품") ? "의약외품" : fn ? "기능성화장품" : "화장품";
    rows.set(d.no, {
      raw: {
        name,
        brand: x.brand,
        price: x.price,
        ml: volumeOf(vol, name),
        vol: vol.slice(0, 30),
        cat,
        kind,
        fnFlag: fn,
        pa,
        pct,
        inciPct,
        inci,
        url: `https://www.oliveyoung.co.kr/store/goods/getGoodsDetail.do?goodsNo=${d.no}`,
      },
      extra: { img: imageUrl(x.img), rank: x.rank, sourceCat: x.catName },
    });
  }
  // 원문 오타로 끝 글자가 한 번 더 붙은 이름(「향료료」, 「소듐디엔에이이」)은 다른 제품에 흔히 나오는 원래 이름으로 고친다
  const seen = new Map<string, number>();
  for (const { raw } of rows.values()) for (const n of raw.inci) seen.set(n, (seen.get(n) ?? 0) + 1);
  for (const { raw } of rows.values()) {
    raw.inci = [...new Set(raw.inci.map((n) => fixDoubledEnd(n, seen)))];
  }
  return { rows, skipped, firstOnly };
}

/** 끝의 한글 한 글자가 겹쳤고, 한 글자를 뗀 이름이 다른 제품에 5번 넘게 나오면 뗀 이름으로 */
export function fixDoubledEnd(n: string, seen: ReadonlyMap<string, number>): string {
  const m = n.match(/^(.+)([가-힣])\2$/u);
  if (!m) return n;
  const base = m[1] + m[2];
  return (seen.get(base) ?? 0) > 5 && (seen.get(n) ?? 0) < (seen.get(base) ?? 0) ? base : n;
}

/** 목록의 썸네일 주소를 작은 webp 주소로. 올리브영 이미지 서버 주소가 아니면 쓰지 않는다 */
export function imageUrl(src: string): string | null {
  const m = src.match(/^https:\/\/image\.oliveyoung\.co\.kr\/cfimages\/cf-goods\/uploads\/images\/thumbnails\/(?:\d+\/)?(\d{2}\/\d{4}\/\d{4}\/[A-Za-z0-9]+\.(?:jpg|jpeg|png))/);
  return m ? `https://image.oliveyoung.co.kr/cfimages/cf-goods/uploads/images/thumbnails/${m[1]}?l=ko&RS=160x160&QT=80&SF=webp` : null;
}

if (import.meta.main) {
  const args = Deno.args;
  const dir = args.find((a) => !a.startsWith("--"));
  if (!dir) {
    console.error("사용법: deno run -A scripts/build-products.ts <수집 폴더> [--ingest] [--out rows.json]");
    Deno.exit(1);
  }
  const flag = (name: string) => {
    const i = args.indexOf(name);
    return i >= 0 ? args[i + 1] : undefined;
  };
  const collectedAt = flag("--collected-at") ?? new Date().toISOString();
  const list = readJsonl<ListRow>(`${dir}/list.jsonl`);
  const details = readJsonl<DetailRow>(`${dir}/detail.jsonl`);
  const { rows, skipped, firstOnly } = build(list, details);
  const out: ProductRow[] = [...rows].map(([id, { raw, extra }]) => toProductRow(id, raw, collectedAt, extra));
  const cats: Record<string, number> = {};
  for (const r of out) cats[r.cat] = (cats[r.cat] ?? 0) + 1;
  console.log(`목록 ${list.length} · 고시표 ${details.length} · 만든 행 ${out.length}`);
  console.log("뺀 것:", JSON.stringify(skipped));
  console.log(`구성품이 여럿이라 첫 구성품만 쓴 제품 ${firstOnly}`);
  // 변환 뒤 검사: DB 에 들어갈 이름(out) 기준으로 센다
  const odd = suspiciousNames(out.flatMap((r) => r.inci));
  const oddSet = new Set(odd);
  console.log(`의심스러운 성분 이름 ${odd.length}개 · 든 제품 ${out.filter((r) => r.inci.some((i) => oddSet.has(i))).length}개${odd.length ? " · 예: " + JSON.stringify(odd.slice(0, 10)) : ""}`);
  console.log("종류:", JSON.stringify(Object.fromEntries(Object.entries(cats).sort((a, b) => b[1] - a[1]))));
  console.log(`함량 확인 ${out.filter((r) => r.pct != null).length} · 사진 ${out.filter((r) => r.image_url).length}`);
  const outPath = flag("--out");
  if (outPath) Deno.writeTextFileSync(outPath, JSON.stringify(out));
  if (args.includes("--ingest")) {
    const db = supabaseAdmin();
    const BATCH = 300;
    for (let s = 0; s < out.length; s += BATCH) {
      const { error } = await db.from("products").upsert(out.slice(s, s + BATCH), { onConflict: "id" });
      if (error) {
        console.error(`upsert 실패 (행 ${s}부터): ${error.message}`);
        Deno.exit(1);
      }
    }
    console.log(`products: ${out.length} upserted`);
  }
}
