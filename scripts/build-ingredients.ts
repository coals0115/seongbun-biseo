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

const key = (en: string): string => en.toUpperCase().replace(/\s+/g, " ").trim();

/** Open Beauty Facts 분류 파일 → 영문 이름(대문자) → 기능 목록 */
export function parseObf(text: string): Map<string, string[]> {
  const out = new Map<string, string[]>();
  for (const block of text.split(/\n\s*\n/)) {
    let names: string[] = [];
    let fns: string[] = [];
    for (const line of block.split("\n")) {
      if (line.startsWith("en:")) names = line.slice(3).split(",").map(key).filter(Boolean);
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

export function buildRows(mfds: (string | null)[][], obf: Map<string, string[]>): { rows: IngRow[]; unknownFns: Record<string, number> } {
  const rows = new Map<string, IngRow>();
  const unknownFns: Record<string, number> = {};
  const alias: [string, IngRow][] = [];
  for (const [nameRaw, enRaw, casRaw, defRaw, synRaw] of mfds) {
    const name = clean(nameRaw);
    if (!name || rows.has(name)) continue;
    const enAll = clean(enRaw);
    // 영문명이 여럿이면(「A,B」) 첫 이름을 보여 주고, 기능은 어느 이름으로든 찾는다
    const ens = enAll.split(/,(?! )/).map((x) => x.trim()).filter(Boolean);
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
      en: ens[0] ?? null,
      purpose: ko.length ? ko.join(", ") : null,
      // 원문의 「다음의 구조를 갖는」은 구조식 그림을 가리키는 말인데 그림은 싣지 않으므로 뺀다
      definition: clean(defRaw).replace(/다음의 구조를 갖는\s*/g, "").replace(/다음과 같은 구조를 갖는\s*/g, "") || null,
      cas: cas || null,
      source: ko.length ? SOURCE_BOTH : SOURCE_MFDS,
    };
    rows.set(name, row);
    // 이명(옛 이름): 제품 전성분에 옛 이름이 적힌 경우에도 찾게 같은 설명을 그 이름으로도 넣는다
    for (const syn of clean(synRaw).split(",").map((x) => x.trim()).filter(Boolean)) alias.push([syn, row]);
  }
  for (const [syn, row] of alias) if (!rows.has(syn)) rows.set(syn, { ...row, name: syn });
  return { rows: [...rows.values()], unknownFns };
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
  let { rows, unknownFns } = buildRows(mfds, obf);
  const i = args.indexOf("--only");
  if (i >= 0) {
    const want = new Set(JSON.parse(Deno.readTextFileSync(args[i + 1])) as string[]);
    rows = rows.filter((r) => want.has(r.name));
  }
  console.log(`식약처 ${mfds.length}행 · CosIng 기능 ${obf.size}개 이름 · 만든 행 ${rows.length}`);
  console.log(`영문명 ${rows.filter((r) => r.en).length} · 하는 일 ${rows.filter((r) => r.purpose).length} · 정의 ${rows.filter((r) => r.definition).length}`);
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
