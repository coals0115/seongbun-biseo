// 제품 검색. 읽어 둔 제품 전체에서 브라우저가 바로 찾는다(서버 왕복 없음).
// 검색어를 띄어쓰기로 나눠, 모든 낱말이 「브랜드·이름」이나 「종류」나 「전성분」 중 하나에 맞아야 한다.
// 못 찾은 낱말은 초성 → 오타 고치기 순으로 한 번 더 보고, 그래도 없으면 고민 낱말인지 본다
import { ALIASES, CONCERN, concernsFromText, normalizeIngredient, type ConcernId, type Product } from "@core/mod.ts";
import { concernMatches } from "../lib/fit";

const norm = (s: string): string => s.normalize("NFC").toLowerCase();
const squash = (s: string): string => norm(s).replace(/\s+/g, "");

/** 다이소 제품은 브랜드 칸이 비어 있다. 파는 곳 이름으로 찾을 수 있게 한다 */
export const storeOf = (p: Product): "다이소" | "올리브영" => (p.id.startsWith("daiso-") ? "다이소" : "올리브영");
const STORES = new Set(["다이소", "올리브영"]);
/** 파는 곳 이름인가. 「다이소」를 성분(다이소듐…)으로 읽지 않으려고 본다 */
export const isStoreWord = (q: string): boolean => STORES.has(squash(q));

const CHO = "ㄱㄲㄴㄷㄸㄹㅁㅂㅃㅅㅆㅇㅈㅉㅊㅋㅌㅍㅎ";
const IS_CHO = /^[ㄱ-ㅎ]{2,}$/;
/** 한글 글자마다 첫 자음만 남긴다(「토너」 → 「ㅌㄴ」). 한글이 아닌 글자는 그대로 */
export function chosung(s: string): string {
  let out = "";
  for (const ch of s.normalize("NFC")) {
    const c = ch.charCodeAt(0) - 0xac00;
    out += c >= 0 && c <= 11171 ? CHO[Math.floor(c / 588)] : ch.toLowerCase();
  }
  return out;
}
const choMemo = new Map<string, string>();
function choOf(name: string): string {
  let c = choMemo.get(name);
  if (c === undefined) {
    if (choMemo.size > 50000) choMemo.clear();
    c = chosung(name).replace(/\s+/g, "");
    choMemo.set(name, c);
  }
  return c;
}

interface Keys {
  /** 브랜드 + 이름, 공백 없이 */
  name: string;
  /** 위에서 괄호 안(증정품·기획 구성 이름)을 뺀 것 */
  main: string;
  cat: string;
  /** 전성분을 줄바꿈으로 이은 것(앞뒤에도 줄바꿈). 소문자 */
  inci: string;
  /** 낱말마다 그 낱말부터 끝까지의 첫 자음(공백 없이). 초성 검색 때만 만든다 */
  cho?: string[];
}

const keys = new WeakMap<Product, Keys>();
function keysOf(p: Product): Keys {
  let k = keys.get(p);
  if (!k) {
    const full = `${p.brand || (storeOf(p) === "다이소" ? "다이소" : "")} ${p.displayName}`;
    k = {
      name: squash(full),
      main: squash(full.replace(/\([^)]*\)?|\[[^\]]*\]?/g, " ")),
      cat: squash(p.cat),
      inci: "\n" + p.inci.join("\n").toLowerCase() + "\n",
    };
    keys.set(p, k);
  }
  return k;
}
function wordsCho(p: Product, k: Keys): string[] {
  if (k.cho === undefined) {
    const words = chosung(`${p.brand} ${p.displayName}`.replace(/\([^)]*\)?|\[[^\]]*\]?/g, " ")).split(/\s+/).filter(Boolean);
    k.cho = words.map((_, i) => words.slice(i).join(""));
  }
  return k.cho;
}

/** 사용자가 쓰는 종류 이름 → 제품 종류 */
const CAT_WORDS: Record<string, string[]> = {
  "스킨": ["토너"],
  "토너": ["토너"],
  "앰플": ["세럼"],
  "에센스": ["세럼"],
  "세럼": ["세럼"],
  "수분크림": ["크림"],
  "선크림": ["선크림"],
  "썬크림": ["선크림"],
  "선블록": ["선크림"],
  "자외선차단제": ["선크림"],
  "클렌징": ["클렌저", "클렌징워터"],
  "클렌저": ["클렌저", "클렌징워터"],
  "세안제": ["클렌저"],
  "폼클렌징": ["클렌저"],
  "클렌징폼": ["클렌저"],
  "팩": ["마스크"],
  "마스크팩": ["마스크"],
};

/** 영어로 친 종류·브랜드·성분 이름. 성분은 코어 별칭(niacinamide, retinol …)이 먼저 받고, 여기는 그 밖의 것 */
const EN_WORDS: Record<string, string> = {
  "toner": "토너",
  "serum": "세럼",
  "ampoule": "앰플",
  "essence": "에센스",
  "cream": "크림",
  "sunscreen": "선크림",
  "sun cream": "선크림",
  "suncream": "선크림",
  "cleanser": "클렌저",
  "cleansing": "클렌징",
  "mask": "마스크",
  "pad": "패드",
  "lotion": "로션",
  "cushion": "쿠션",
  "lip": "립",
  "vitamin c": "비타민c",
  "vitamin": "비타민",
  "panthenol": "판테놀",
  "centella": "병풀",
  "cosrx": "코스알엑스",
  "the ordinary": "디오디너리",
  "ordinary": "디오디너리",
  "round lab": "라운드랩",
  "roundlab": "라운드랩",
  "torriden": "토리든",
  "anua": "아누아",
  "innisfree": "이니스프리",
  "laneige": "라네즈",
  "mediheal": "메디힐",
  "bioderma": "바이오더마",
  "la roche-posay": "라로슈포제",
  "la roche posay": "라로슈포제",
  "physiogel": "피지오겔",
  "aestura": "에스트라",
  "isntree": "이즈앤트리",
  "illiyoon": "일리윤",
  "dr.g": "닥터지",
  // 영문으로 치는 일이 잦은 브랜드(제품 데이터의 브랜드 칸은 한글이라 영문 이름이 없다). 준비 중 제품 검색도 이 표를 쓴다
  "dalba": "달바",
  "d'alba": "달바",
  "medicube": "메디큐브",
  "mamonde": "마몽드",
  "numbuzin": "넘버즈인",
  "neogen": "네오젠",
  "cetaphil": "세타필",
  "iope": "아이오페",
  "hanyul": "한율",
  "missha": "미샤",
  "primera": "프리메라",
  "sulwhasoo": "설화수",
  "skinfood": "스킨푸드",
  "goodal": "구달",
  "biodance": "바이오던스",
  "celimax": "셀리맥스",
  "rejuran": "리쥬란",
  "centellian24": "센텔리안24",
  "paula's choice": "폴라초이스",
  "paulas choice": "폴라초이스",
  "stridex": "스트라이덱스",
  "abib": "아비브",
  "skin1004": "스킨1004",
  "beauty of joseon": "조선미녀",
  "manyo": "마녀공장",
  "daiso": "다이소",
  "olive young": "올리브영",
  "oliveyoung": "올리브영",
};

/** 검색어의 영어 낱말(종류·브랜드)을 한글로 바꾼 것. 준비 중 제품 검색이 확인한 제품 검색과 같은 낱말로 찾게 쓴다 */
export const koreanQuery = (q: string): string => fromEnglish(norm(q).trim());

/** 영어 낱말·구절을 한글로 바꾼다. 긴 것부터 */
function fromEnglish(q: string, extra?: Record<string, string>): string {
  if (!/[a-z]/.test(q)) return q;
  const map = extra ? { ...EN_WORDS, ...extra } : EN_WORDS;
  let s = ` ${q.split(/\s+/).filter(Boolean).join(" ")} `;
  for (const en of Object.keys(map).sort((a, b) => b.length - a.length)) {
    if (s.includes(` ${en} `)) s = s.split(` ${en} `).join(` ${map[en]} `);
  }
  return s.trim();
}

// 코어 고민 낱말에 없는, 검색에서 자주 쓰는 말
const MORE_KW: [RegExp, ConcernId][] = [
  [/지성|수부지/, "oil"],
  [/건성|보습/, "dry"],
  [/화이트닝|브라이트닝/, "tone"],
  [/안티에이징/, "wrinkle"],
  [/진정/, "sens"],
  // 코어는 「붉은기·빨개」만 안다. 「가끔 붉어져요」처럼 풀어 쓴 말도 붉은기로 읽는다
  [/붉어/, "red"],
];

/** 글에서 읽은 고민 */
export function concernIdsOf(text: string): ConcernId[] {
  const ids = concernsFromText(text).map((c) => c.id);
  for (const [re, id] of MORE_KW) if (re.test(text) && !ids.includes(id)) ids.push(id);
  return ids;
}

/** 낱말이 고민 낱말로 시작하나(「건조해요」, 「민감성」). 「글루코노락톤」의 「톤」처럼 중간에 낀 것은 아니다 */
function startsWithConcern(t: string): boolean {
  const res = [...Object.values(CONCERN).map((c) => c.kw), ...MORE_KW.map(([re]) => re)];
  return res.some((re) => {
    const m = re.exec(t);
    return !!m && m.index === 0 && t.length <= m[0].length + 3;
  });
}

export interface Hit {
  p: Product;
  /** 모든 낱말이 브랜드·이름에 있다(성분·종류로 맞은 낱말이 없다) */
  byName: boolean;
  /**
   * 얼마나 바로 맞았나(작을수록 앞). 0: 이름(괄호 밖)·그 종류 제품, 1: 성분으로 맞음·종류 낱말이 다른 종류 제품 이름에 있음,
   * 2: 괄호 안(증정품 이름)에서만 맞음. 고민으로 찾은 것은 1.x(맞는 성분이 많을수록 앞)
   */
  tier?: number;
}

export interface SearchResult {
  hits: Hit[];
  /** 검색어 중 성분으로 읽은 낱말 → 전성분 표기 */
  ingredients: string[];
  /** 검색어에서 읽은 고민. 그 고민에 쓰는 성분이 든 제품을 hits 에 더했다 */
  concerns: ConcernId[];
  /** 오타로 보고 고쳐 찾은 낱말: [친 말, 찾은 말] */
  fixed: [string, string][];
  /** 어디에서도 못 찾은 낱말 */
  missed: string[];
}

export interface SearchOpts {
  /** 영문 이름 → 한글 이름(성분 사전에서 읽은 것). 소문자 */
  en?: Record<string, string>;
  /** 오타 고치기를 끈다(치는 동안의 바로 가기처럼 자주 부를 때) */
  noFix?: boolean;
}

// ── 오타 고치기: 낱자(자모) 단위로 한두 자만 다른 브랜드·성분·종류 이름을 찾는다
const jamo = (s: string): string => s.normalize("NFD");

/** 낱자 편집 거리. max 를 넘으면 max + 1 */
function distance(a: string, b: string, max: number): number {
  if (Math.abs(a.length - b.length) > max) return max + 1;
  let prev = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const cur = [i];
    let low = i;
    for (let j = 1; j <= b.length; j++) {
      const v = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      cur.push(v);
      if (v < low) low = v;
    }
    if (low > max) return max + 1;
    prev = cur;
  }
  return prev[b.length];
}

interface Vocab {
  /** 고쳐 줄 말 → 그 말이 든 제품 수(많을수록 믿을 만하다) */
  words: Map<string, number>;
  cats: Set<string>;
}
const vocabs = new WeakMap<Product[], Vocab>();
function vocabOf(products: Product[]): Vocab {
  let v = vocabs.get(products);
  if (v) return v;
  const words = new Map<string, number>();
  const cats = new Set<string>();
  const add = (w: string, n: number) => {
    const k = squash(w);
    if (k.length >= 2 && /[가-힣]/.test(k)) words.set(k, (words.get(k) ?? 0) + n);
  };
  for (const p of products) {
    cats.add(squash(p.cat));
    if (p.brand) add(p.brand, 1);
    for (const i of p.inci) add(i, 1);
  }
  for (const c of cats) add(c, 50);
  for (const w of Object.keys(CAT_WORDS)) add(w, 50);
  for (const w of Object.keys(ALIASES)) add(w, 50);
  v = { words, cats };
  vocabs.set(products, v);
  return v;
}

/** 오타로 보이면 고친 말. 낱말이 짧으면(낱자 7개 미만) 고치지 않는다 */
function fixTypo(t: string, vocab: Vocab, minWeight: number, wholeOnly: boolean): string | null {
  if (!/^[가-힣0-9a-z.,\-]+$/.test(t) || !/[가-힣]/.test(t)) return null;
  const a = jamo(t);
  if (a.length < 7) return null;
  const max = a.length >= 12 ? 2 : 1;
  let best: { w: string; d: number; n: number } | null = null;
  for (const [w, n] of vocab.words) {
    if (n < minWeight || w.startsWith(t)) continue;
    // 성분 이름은 앞부분만 쳐도 찾으므로(「세라마이드」 → 세라마이드엔피) 글자 수를 맞춘 앞부분과도 견준다
    const cuts = !wholeOnly && w.length > t.length ? [w, w.slice(0, t.length)] : [w];
    for (const c of cuts) {
      if (c === t) continue;
      const d = distance(a, jamo(c), max);
      if (d > max) continue;
      if (!best || d < best.d || (d === best.d && (n > best.n || (n === best.n && c.length < best.w.length)))) best = { w: c, d, n };
    }
  }
  return best ? best.w : null;
}

interface Tok {
  t: string;
  store: boolean;
  /** 종류 낱말이면 그 종류들(공백 없는 이름) */
  cats: Set<string> | null;
  alias: string[];
  cho: boolean;
}

function tokOf(t: string, vocab: Vocab): Tok {
  const cats = new Set((CAT_WORDS[t] ?? []).map(squash));
  if (vocab.cats.has(t)) cats.add(t);
  return { t, store: STORES.has(t), cats: cats.size ? cats : null, alias: normalizeIngredient(t).map((a) => a.toLowerCase()), cho: IS_CHO.test(t) };
}

/** 종류를 가리키는 낱말인가(「크림」, 「스킨」, 「앰플」). 검색 화면이 「건조 크림」을 고민 화면으로 넘기지 않으려고 본다 */
export function isCatWord(products: Product[], word: string): boolean {
  const w = squash(word);
  return !!CAT_WORDS[w] || vocabOf(products).cats.has(w);
}

const MISS = 9;

/** 낱말 하나가 제품 하나에 얼마나 바로 맞나. [tier(못 찾으면 MISS), 이름에서 맞았나] */
function matchTok(tk: Tok, p: Product, k: Keys, found: Map<string, number> | null): [number, boolean] {
  const { t } = tk;
  if (tk.store) return storeOf(p) === t ? [0, true] : [MISS, false];
  if (tk.cho) {
    // 낱말 첫머리부터 맞아야 한다(「ㄷㄷㅌㄴ」 → 독도 토너). 낱말 중간부터는 보지 않는다
    if (wordsCho(p, k).some((w) => w.startsWith(t))) return [0, true];
    if (choOf(p.cat).startsWith(t)) return [0, false];
    let hit = false;
    for (const i of p.inci) {
      if (choOf(i).startsWith(t)) {
        hit = true;
        found?.set(i, (found.get(i) ?? 0) + 1);
      }
    }
    return hit ? [1, false] : [MISS, false];
  }
  const inMain = k.main.includes(t);
  const inName = inMain || k.name.includes(t);
  if (tk.cats) {
    if (tk.cats.has(k.cat)) return [0, inName];
    if (inMain) return [1, true];
    if (inName) return [2, true];
    return [MISS, false];
  }
  if (inMain) return [0, true];
  if (tk.alias.some((a) => k.inci.includes("\n" + a + "\n"))) return [1, inName];
  if (t.length >= 2 && k.inci.includes(t)) return [1, inName];
  return inName ? [2, true] : [MISS, false];
}

/**
 * 낱말마다: 브랜드·이름에 있나 → 종류 이름인가 → 성분 이름인가(별칭·정확한 표기 먼저, 그다음 전성분 표기에 글자가 든 것).
 * 성분 이름 맞추기는 낱말이 2글자 이상일 때만 한다.
 * 하나도 못 찾으면 고민 낱말(「건조해요」, 「하얘지고 싶어」)인지 보고, 그 고민에 쓰는 성분이 든 제품을 준다
 */
export function searchProducts(products: Product[], query: string, opts: SearchOpts = {}): SearchResult {
  const text = fromEnglish(norm(query).trim(), opts.en);
  let words = text.split(/\s+/).filter(Boolean);
  const none: SearchResult = { hits: [], ingredients: [], concerns: [], fixed: [], missed: [] };
  if (!words.length) return none;
  const vocab = vocabOf(products);
  const whole = squash(text);
  // 띄어 쓴 종류·성분 이름(「썬 크림」, 「비타민 C」)은 붙여서 한 낱말로 본다
  if (words.length > 1 && (CAT_WORDS[whole] || vocab.cats.has(whole) || normalizeIngredient(whole).length)) words = [whole];

  const ingredients = new Set<string>();
  const fixed: [string, string][] = [];
  const missed: string[] = [];
  const ks = products.map(keysOf);

  // 낱말마다 제품 전체를 한 번 본다: 제품별 tier 와 이름 일치 여부
  const column = (tk: Tok, found: Map<string, number> | null) => {
    const tier = new Array<number>(products.length);
    const named = new Array<boolean>(products.length);
    let n = 0;
    for (let i = 0; i < products.length; i++) {
      const [t, nm] = matchTok(tk, products[i], ks[i], found);
      tier[i] = t;
      named[i] = nm;
      if (t !== MISS) n++;
    }
    return { tier, named, n };
  };

  const cols = words.map((w) => {
    let tk = tokOf(w, vocab);
    const found = tk.cho ? new Map<string, number>() : null;
    let col = column(tk, found);
    // 못 찾았거나 한두 개뿐이면 오타인지 본다(「나이아신아미드」 1개 ↔ 「나이아신아마이드」 수백 개)
    // 몇 개라도 찾은 낱말은, 그 낱말이 통째로 브랜드·성분 이름일 때만 고친다(「레티닐」을 「레티놀」로 바꾸지 않는다)
    if (!opts.noFix && !tk.cho && !tk.store && !tk.cats && (!col.n || (col.n <= 2 && vocab.words.has(w)))) {
      const to = fixTypo(w, vocab, col.n ? 10 * col.n : 1, col.n > 0);
      if (to) {
        const tk2 = tokOf(to, vocab);
        const col2 = column(tk2, null);
        if (col2.n > col.n * 10) {
          for (let i = 0; i < products.length; i++) {
            if (col2.tier[i] < col.tier[i]) {
              col.tier[i] = col2.tier[i];
              col.named[i] = col2.named[i];
            }
          }
          col = { ...col, n: col2.n };
          fixed.push([w, to]);
          tk = tk2;
        }
      }
    }
    for (const a of normalizeIngredient(tk.t)) ingredients.add(a);
    if (found) for (const [name] of [...found].sort((a, b) => b[1] - a[1]).slice(0, 6)) ingredients.add(name);
    if (!col.n) missed.push(w);
    return { tk, col };
  });

  const byId = new Map<Product, Hit>();
  for (let i = 0; i < products.length; i++) {
    // 띄어쓰기를 다르게 쓴 검색어(「독도토너」 ↔ 「독도 토너」)는 붙여서 한 번 더 본다
    if (words.length > 1 && ks[i].name.includes(whole)) {
      byId.set(products[i], { p: products[i], byName: true, tier: ks[i].main.includes(whole) ? 0 : 2 });
      continue;
    }
    let tier = 0;
    let byName = true;
    for (const { col } of cols) {
      if (col.tier[i] > tier) tier = col.tier[i];
      if (!col.named[i]) byName = false;
      if (tier === MISS) break;
    }
    if (tier !== MISS) byId.set(products[i], { p: products[i], byName, tier });
  }

  // 고민 낱말: 종류 낱말을 뺀 나머지가 모두 고민 낱말로 시작하거나, 위에서 하나도 못 찾았을 때
  const catCols = cols.filter((c) => c.tk.cats);
  const rest = cols.filter((c) => !c.tk.cats);
  let concerns: ConcernId[] = [];
  if (rest.length && (!byId.size || rest.every((c) => startsWithConcern(c.tk.t)))) {
    concerns = concernIdsOf(text);
    if (concerns.length) {
      // 홈 묶음·고민 화면과 같은 함수로 고른다(화면마다 제품 수가 달라지지 않게). 맞는 성분이 많을수록 앞
      const total = new Set(concerns.flatMap((id) => CONCERN[id].ings)).size;
      const matched = concernMatches(products, concerns);
      for (let i = 0; i < products.length; i++) {
        if (byId.has(products[i])) continue;
        if (catCols.some((c) => !c.tk.cats!.has(ks[i].cat))) continue;
        const n = matched.get(products[i]);
        if (n) byId.set(products[i], { p: products[i], byName: false, tier: 1 + (total - Math.min(n, total)) / (total + 1) });
      }
    }
  }
  return { hits: [...byId.values()], ingredients: [...ingredients], concerns, fixed: byId.size ? fixed : [], missed };
}

export type SortKey = "best" | "price" | "perMl";

const rankOf = (p: Product): number => p.rank ?? 1e9;
const perMl = (p: Product): number => (p.ml ? p.price / p.ml : Infinity);
const tierOf = (h: { byName: boolean; tier?: number }): number => h.tier ?? (h.byName ? 0 : 1);

/** 추천순에 쓰는 줄. `hasEvidence`·`concernIngs` 는 `rowFit` 의 값이고, 없으면 고민이 없는 것으로 본다 */
export interface SortRow {
  p: Product;
  byName: boolean;
  tier?: number;
  level: "pass" | "cut" | "out";
  hasEvidence?: boolean;
  concernIngs?: readonly string[];
  /** 붉은기·민감 고민인데 향 성분이 든 제품(`rowFit` 의 값). 추천순에서 이름이 바로 맞는 것 다음으로 뒤로 보낸다 */
  irritant?: boolean;
}

/** 고민 성분 가짓수는 3에서 자른다(성분을 많이 넣었다고 더 맞는 것은 아니다) */
const concernCount = (r: SortRow): number => Math.min(r.concernIngs?.length ?? 0, 3);

/**
 * 추천순(설계서 5.3): 제외는 맨 뒤 → 이름이 바로 맞는 것 → 붉은기·민감 고민이면 향 성분이 없는 것 → 근거 있는 고민 성분이 든 것 → 고민 성분 가짓수(3까지)
 * → 감점이 없는 것 → 올리브영 인기순 → ml당 가격. 모든 목록이 이 순서를 쓴다.
 * 가격순·ml당 가격순은 제외 판정만 뒤로
 */
export function sortHits<T extends SortRow>(rows: T[], key: SortKey): T[] {
  const out = [...rows];
  if (key === "price") {
    return out.sort((a, b) => Number(a.level === "out") - Number(b.level === "out") || a.p.price - b.p.price || rankOf(a.p) - rankOf(b.p));
  }
  if (key === "perMl") {
    return out.sort((a, b) => Number(a.level === "out") - Number(b.level === "out") || perMl(a.p) - perMl(b.p) || rankOf(a.p) - rankOf(b.p));
  }
  // perMl 이 둘 다 Infinity 면 빼기가 NaN 이라 따로 견준다
  const byPerMl = (a: T, b: T) => {
    const x = perMl(a.p), y = perMl(b.p);
    return x === y ? 0 : x < y ? -1 : 1;
  };
  return out.sort((a, b) =>
    Number(a.level === "out") - Number(b.level === "out") ||
    // 고민으로 찾은 것의 tier 소수점(맞는 성분 수)보다 향 성분을 먼저 본다: 성분이 많이 맞아도 향이 든 제품을 1위에 두지 않는다
    Math.floor(tierOf(a)) - Math.floor(tierOf(b)) ||
    Number(!!a.irritant) - Number(!!b.irritant) ||
    tierOf(a) - tierOf(b) ||
    Number(!!b.hasEvidence) - Number(!!a.hasEvidence) ||
    concernCount(b) - concernCount(a) ||
    Number(a.level === "cut") - Number(b.level === "cut") ||
    rankOf(a.p) - rankOf(b.p) ||
    byPerMl(a, b)
  );
}
