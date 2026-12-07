// 성분 사전(ingredients 표)을 만든다.
//   뼈대: 식품의약품안전처 「화장품 원료성분정보」(표준명·영문명·CAS·기원 및 정의·이명) — scripts/collect/mfds_ingredients.py 가 받은 JSONL
//   배합 목적: EU CosIng 의 기능(Function). Open Beauty Facts 가 CosIng 을 옮긴 분류 파일에서 영문 이름으로 잇는다
//   deno run -A scripts/build-ingredients.ts <data-raw/ingdict 폴더> [--ingest] [--only names.json]
// --only 는 이름 목록(JSON 배열)에 있는 성분만 넣는다(제품 전성분에 나온 이름만 넣을 때).
import { supabaseAdmin } from "./lib/env.ts";

/** CosIng 기능 이름 → 한국어. 「화장품 성분 사전」의 배합 목적 이름을 따른다. 표에 없는 기능은 싣지 않는다.
 * masking(다른 성분의 냄새를 가림)·perfuming 은 「향료」라고 옮기지 않는다: 전성분에 「향료」가 없는 제품의 성분 구성에
 * 「향료 3」이 뜨면 내 기준의 향료 판정과 어긋나 보인다 */
export const FUNCTION_KO: Record<string, string> = {
  "abrasive": "연마제",
  "absorbent": "흡수제",
  "adhesive": "접착제",
  "anticaking": "고결방지제",
  "anticorrosive": "부식방지제",
  "antidandruff": "비듬방지제",
  "antifoaming": "소포제",
  "antimicrobial": "항균제",
  "antioxidant": "산화방지제",
  "antiperspirant": "땀발생억제제",
  "antiplaque": "치태제거제",
  "antiseborrhoeic": "피지조절제",
  "antistatic": "대전방지제",
  "astringent": "수렴제",
  "binding": "결합제",
  "bleaching": "표백제",
  "buffering": "완충제",
  "bulking": "증량제",
  "chelating": "킬레이트제",
  "cleansing": "세정제",
  "colorant": "착색제",
  "cosmetic-colorant": "착색제",
  "denaturant": "변성제",
  "deodorant": "체취방지제",
  "depilatory": "제모제",
  "detangling": "엉킴방지제",
  "emollient": "유연제",
  "emulsifying": "유화제",
  "emulsion-stabilising": "유화안정제",
  "film-forming": "피막형성제",
  "flavouring": "향미제",
  "foam-boosting": "거품촉진제",
  "foaming": "거품형성제",
  "fragrance": "착향제",
  "gel-forming": "겔형성제",
  "hair-conditioning": "헤어컨디셔닝제",
  "hair-dyeing": "염모제",
  "hair-fixing": "헤어고정제",
  "hair-waving-or-straightening": "퍼머넌트웨이브·스트레이트제",
  "humectant": "보습제",
  "hydrotrope": "가용화보조제",
  "keratolytic": "각질제거제",
  "light-stabilizer": "광안정제",
  "masking": "마스킹제",
  "moisturising": "보습제",
  "nail-conditioning": "손톱컨디셔닝제",
  "opacifying": "불투명화제",
  "oral-care": "구강케어제",
  "oxidising": "산화제",
  "pearlescent": "펄제",
  "perfuming": "착향제",
  "plasticiser": "가소제",
  "preservative": "보존제",
  "propellant": "분사제",
  "reducing": "환원제",
  "refatting": "유분보충제",
  "refreshing": "청량제",
  "skin-conditioning": "피부컨디셔닝제",
  "skin-conditioning-emollient": "피부컨디셔닝제(유연제)",
  "skin-conditioning-humectant": "피부컨디셔닝제(보습제)",
  "skin-conditioning-occlusive": "피부컨디셔닝제(수분차단제)",
  "skin-conditioning-miscellaneous": "피부컨디셔닝제",
  "skin-protecting": "피부보호제",
  "smoothing": "피부결정돈제",
  "solvent": "용제",
  "soothing": "진정제",
  "stabilising": "안정화제",
  "surfactant": "계면활성제",
  "surfactant-cleansing": "계면활성제(세정제)",
  "surfactant-emulsifying": "계면활성제(유화제)",
  "surfactant-foam-boosting": "계면활성제(거품촉진제)",
  "surfactant-hydrotrope": "계면활성제(가용화보조제)",
  "surfactant-solubilizing": "계면활성제(가용화제)",
  "tanning": "태닝제",
  "tonic": "토닉",
  "uv-absorber": "자외선흡수제",
  "uv-filter": "자외선차단제",
  "viscosity-controlling": "점도조절제",
};

/** 영문 이름을 견주는 열쇠. 쉼표 뒤 공백 차이(「N, N-BIS」와 「N,N-Bis」)는 같은 이름으로 본다 */
const key = (en: string): string => en.toUpperCase().replace(/\s*,\s*/g, ",").replace(/\s+/g, " ").trim();

/**
 * 쉼표로 이어 적은 이름들(식약처 영문명·이명)을 나눈다. 원자료는 「Riboflavin,Lactoflavin」처럼 공백 없이 잇는다.
 * 이름 안의 쉼표는 자르지 않는다: 숫자 사이 자리 번호(「1,2-Hexanediol」, 「4,4'-…」, 「2,4-디아미노…」)와
 * 한 글자 자리 표시(「N,N-Bis…」, 「황산N,N-비스…」). 무조건 자르면 「1,2-Hexanediol」의 영문명이 「1」이 된다
 */
export function splitNames(s: string): string[] {
  const out: string[] = [];
  let buf = "";
  for (let i = 0; i < s.length; i++) {
    // 이명 칸에는 「^」로 이은 행도 있다
    if (s[i] === "," || s[i] === "^") {
      const next = s.slice(i + 1);
      const locant = /\d'?$/.test(buf) && /^\d/.test(next);
      const letter = /(?:^|[^A-Za-z])[A-Za-z]$/.test(buf) && /^(?:[A-Za-z]['-]|\d)/.test(next);
      if (s[i] === "^" || (!locant && !letter)) {
        out.push(buf.trim());
        buf = "";
        continue;
      }
    }
    buf += s[i];
  }
  out.push(buf.trim());
  return out.filter(Boolean);
}

/**
 * Open Beauty Facts 분류 파일의 「en:」 줄을 이름들로 나눈다. 이 파일은 같은 성분의 다른 이름을 「, 」(쉼표+공백)로 잇고
 * (「AQUA, water, H2O」), 이름 안의 쉼표는 공백 없이 쓰거나(「1,2-HEXANEDIOL」) 「\,」로 적는다(「2\,3\,6-TRIMETHYL…」).
 * CosIng 이름은 대문자 한 덩어리라서, 대문자뿐인 조각이 잇따르면 한 이름으로 다시 붙인다(「N, N-BIS(…)」, 「TRANS, TRANS-…」)
 */
export function obfNames(line: string): string[] {
  const out: string[] = [];
  const upper = (x: string) => !/[a-z]/.test(x);
  for (const part of line.replace(/\\,/g, "\u0000").split(/,\s+/)) {
    const p = part.replace(/\u0000/g, ",").trim();
    if (!p) continue;
    if (out.length && upper(p) && upper(out[out.length - 1])) out[out.length - 1] += "," + p;
    else out.push(p);
  }
  return out.map(key);
}

/** Open Beauty Facts 분류 파일 → 영문 이름(대문자) → 기능 목록 */
export function parseObf(text: string): Map<string, string[]> {
  const out = new Map<string, string[]>();
  for (const block of text.split(/\n\s*\n/)) {
    let names: string[] = [];
    let fns: string[] = [];
    for (const line of block.split("\n")) {
      if (line.startsWith("en:")) names = obfNames(line.slice(3));
      else if (line.startsWith("inci_functions:en:")) {
        fns = line.slice("inci_functions:en:".length).split(",").map((x) => x.trim().replace(/^en:/, "")).filter(Boolean);
      }
    }
    if (fns.length) for (const n of names) if (!out.has(n)) out.set(n, fns);
  }
  return out;
}

export interface IngRow {
  name: string;
  en: string | null;
  purpose: string | null;
  definition: string | null;
  cas: string | null;
  source: string;
}

const SOURCE_MFDS = "식품의약품안전처 화장품 원료성분정보";
const SOURCE_BOTH = "식품의약품안전처 화장품 원료성분정보 · 하는 일은 EU CosIng";

const clean = (s: unknown): string => String(s ?? "").replace(/[\r\t]+/g, " ").replace(/\s+/g, " ").trim();

// 「다음의 구조를 갖는」과 그 변형(「구조식을」, 「다음과 같은 구조를」, 오타 「구조르」·「다음의구조를」)
const STRUCT = "다음[^.]{0,6}?구조[^\\s.]{0,2}\\s*(?:갖는|가진|가지는)";
// 문장을 맺는 꼴: 「…갖는다」, 띄어 쓴 「…갖는 다.」
const STRUCT_END = `${STRUCT}\\s?다(?![가-힣])`;

/**
 * 「기원 및 정의」 글을 정리한다. 원문은 구조식 그림을 가리키는 말(「다음의 구조를 갖는」)을 쓰는데 그림은 싣지 않으므로 그 말을 뺀다.
 * - 태그(<BR/>)는 지운다
 * - 꾸미는 말로 쓴 것은 그냥 뺀다: 「다음의 구조식을 갖는 유기화합물이다」 → 「유기화합물이다」
 * - 문장 끝에 쓴 것은 앞말로 문장을 맺는다: 「…에스터이며 다음의 구조를 갖는다」 → 「…에스터이다」,
 *   「…다이에스터로서 주로 다음의 구조를 갖는다」 → 「…다이에스터이다」, 「…평균 3인 다음의 구조를 갖는다」 → 「…평균 3이다」
 * - 그 문장뿐이면(「…에스터이다. 다음의 구조를 갖는다.」) 문장을 지운다
 */
export function cleanDefinition(raw: unknown): string | null {
  const lead = "(?:주로\\s*|일반적으로\\s*)?";
  const d = clean(String(raw ?? "").replace(/<\/?[A-Za-z][^>]*>/g, " "))
    .replace(new RegExp(`${STRUCT}(?!\\s?다(?![가-힣]))\\s*`, "g"), "")
    .replace(new RegExp(`(?:이는\\s*)?${lead}다음[^.]{0,6}?구조[^\\s.]{0,2}\\s*갖으며,?\\s*`, "g"), "") // 「주로 다음의 구조를 갖으며 RCO-는 …」
    .replace(new RegExp(`(^|[.]\\s*)(?:이 원료는\\s*)?${lead}${STRUCT_END}\\s*[.:]?\\s*`, "g"), "$1 ")
    .replace(new RegExp(`이?며,?\\s*${lead}${STRUCT_END}`, "g"), "이다")
    .replace(new RegExp(`(?:으로|로)서?,?\\s*${lead}${STRUCT_END}`, "g"), "이다")
    .replace(new RegExp(`인\\s*${STRUCT_END}`, "g"), "이다")
    .replace(/(?:으로|로)\s*(?:분자)?구조식?[은는]\s*다음과 같다/g, "이다")
    .replace(/(^|[.]\s*)(?:분자)?구조식?[은는]\s*다음과 같다\s*\.?\s*/g, "$1 ")
    .replace(/\s+/g, " ")
    .trim();
  return /[가-힣]/.test(d) ? d : null;
}

export function buildRows(
  mfds: (string | null)[][],
  obf: Map<string, string[]>,
): { rows: IngRow[]; unknownFns: Record<string, number>; dropped: string[]; squashed: number } {
  const rows = new Map<string, IngRow>();
  const unknownFns: Record<string, number> = {};
  const alias: [string, IngRow][] = [];
  const dropped: string[] = [];
  // 잘못 잘려 생긴 이름: 숫자뿐이거나 영문 한 글자(「1」, 「2」, 「N」). 표준명 「금」·「꿀」 같은 한글 1글자는 진짜 이름이다
  const junk = (n: string) => /^\d{1,3}$/.test(n) || /^[A-Za-z]$/.test(n);
  for (const [nameRaw, enRaw, casRaw, defRaw, synRaw] of mfds) {
    // 표준명 가운데의 줄바꿈은 원자료가 칸 너비에서 꺾은 것이라 그냥 잇는다
    const name = clean(String(nameRaw ?? "").replace(/\s*[\r\n]+\s*/g, ""));
    if (!name || rows.has(name)) continue;
    const enAll = clean(enRaw);
    // 영문명이 여럿이면(「A,B」) 첫 이름을 보여 주고, 기능은 어느 이름으로든 찾는다
    const ens = splitNames(enAll);
    if (junk(name) || (ens[0] !== undefined && junk(ens[0]))) {
      dropped.push(`${name} / ${ens[0] ?? ""}`);
      continue;
    }
    let fns: string[] | undefined;
    for (const e of [enAll, ...ens]) {
      fns = obf.get(key(e));
      if (fns) break;
    }
    const ko: string[] = [];
    for (const f of fns ?? []) {
      const k = FUNCTION_KO[f];
      if (k) {
        if (!ko.includes(k)) ko.push(k);
      } else unknownFns[f] = (unknownFns[f] ?? 0) + 1;
    }
    const cas = clean(casRaw).split(",").map((x) => x.trim()).filter(Boolean).slice(0, 3).join(", ");
    const row: IngRow = {
      name,
      // 원자료 영문명 칸에 「-」·「0.0」이 든 행이 있다. 글자가 없으면 영문명 없음으로 둔다
      en: ens[0] && /[A-Za-z]/.test(ens[0]) ? ens[0] : null,
      purpose: ko.length ? ko.join(", ") : null,
      definition: cleanDefinition(defRaw),
      cas: cas || null,
      source: ko.length ? SOURCE_BOTH : SOURCE_MFDS,
    };
    rows.set(name, row);
    // 이명(옛 이름): 제품 전성분에 옛 이름이 적힌 경우에도 찾게 같은 설명을 그 이름으로도 넣는다
    for (const syn of splitNames(clean(synRaw))) alias.push([syn, row]);
  }
  for (const [syn, row] of alias) {
    if (junk(syn)) dropped.push(`${syn} (${row.name} 의 이명)`);
    else if (!rows.has(syn)) rows.set(syn, { ...row, name: syn });
  }
  // 제품 전성분은 붙여 쓰는데(「클로렐라불가리스추출물」) 표준명·이명에는 띄어 쓴 이름이 있다. 붙여 쓴 이름으로도 찾게 한 행을 더 넣는다
  let squashed = 0;
  for (const row of [...rows.values()]) {
    const tight = row.name.replace(/\s+/g, "");
    if (tight !== row.name && !rows.has(tight)) {
      rows.set(tight, { ...row, name: tight });
      squashed++;
    }
  }
  return { rows: [...rows.values()], unknownFns, dropped, squashed };
}

if (import.meta.main) {
  const args = Deno.args;
  const dir = args.find((a) => !a.startsWith("--"));
  if (!dir) {
    console.error("사용법: deno run -A scripts/build-ingredients.ts <data-raw/ingdict 폴더> [--ingest] [--only names.json]");
    Deno.exit(1);
  }
  const mfds = Deno.readTextFileSync(`${dir}/mfds_getCsmtcsIngdCpntInfoService.jsonl`).split("\n").filter(Boolean)
    .map((l) => JSON.parse(l) as (string | null)[]);
  const obf = parseObf(Deno.readTextFileSync(`${dir}/obf_ingredients_taxonomy.txt`));
  const built = buildRows(mfds, obf);
  let rows = built.rows;
  const { unknownFns, dropped, squashed } = built;
  const i = args.indexOf("--only");
  if (i >= 0) {
    const want = new Set(JSON.parse(Deno.readTextFileSync(args[i + 1])) as string[]);
    rows = rows.filter((r) => want.has(r.name));
  }
  console.log(`식약처 ${mfds.length}행 · CosIng 기능 ${obf.size}개 이름 · 만든 행 ${rows.length}`);
  console.log(`영문명 ${rows.filter((r) => r.en).length} · 하는 일 ${rows.filter((r) => r.purpose).length} · 정의 ${rows.filter((r) => r.definition).length}`);
  console.log(`띄어 쓴 이름을 붙여 쓴 이름으로 더 넣은 행 ${squashed} · 잘린 이름이라 뺀 행 ${dropped.length}${dropped.length ? " " + JSON.stringify(dropped.slice(0, 10)) : ""}`);
  const unk = Object.entries(unknownFns).sort((a, b) => b[1] - a[1]).slice(0, 15);
  if (unk.length) console.log("한국어 이름이 없는 기능(싣지 않음):", JSON.stringify(unk));
  if (args.includes("--ingest")) {
    const db = supabaseAdmin();
    const BATCH = 500;
    for (let s = 0; s < rows.length; s += BATCH) {
      const { error } = await db.from("ingredients").upsert(rows.slice(s, s + BATCH), { onConflict: "name" });
      if (error) {
        console.error(`upsert 실패 (행 ${s}부터): ${error.message}`);
        Deno.exit(1);
      }
    }
    console.log(`ingredients: ${rows.length} upserted`);
  }
}
