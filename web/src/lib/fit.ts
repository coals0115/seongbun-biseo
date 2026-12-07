// 「나한테 맞나」 계산. 제품 화면·전성분 확인의 요약 한 장(FitCard)과 목록 줄·추천순이 같은 함수를 쓴다.
// 그래야 목록의 표시와 제품 화면의 결론이 어긋나지 않는다. 점수는 만들지 않고, 문장은 코어 데이터에 있는 것으로만 만든다
import {
  activeRules,
  amountText,
  AVOID,
  claimsOf,
  combosFor,
  commonNameOf,
  CONCERN,
  formIndex,
  judge,
  judgeInci,
  ORD,
  RANGE,
  rangeOf,
  ruleMatches,
  RULES,
  SAFETY,
  spellingVariants,
  TOPIC,
  type ConcernId,
  type Judgement,
  type Product,
  type RuleId,
} from "@core/mod.ts";
import { pctInName } from "../data/ingAmount";
import { concernEvidence, topicIdOfInci } from "./concernEvidence";
import { ingLabel, withIGa } from "./words";

export interface FitPoint {
  kind: "bad" | "good" | "unknown";
  /** 무슨 일인가 한 문장 */
  text: string;
  /** 어느 성분 때문에, 내 어떤 선택 때문에 */
  sub?: string;
  /** 누르면 설명이 열리는 성분 이름 */
  ings?: string[];
  /** 근거 세기 칸을 그릴 때 */
  grade?: 1 | 2 | 3;
  /** 누르면 화면 안의 그 구역으로 */
  jump?: "routine";
}

export interface Fit {
  level: "pass" | "cut" | "out";
  tone: "out" | "cut" | "match" | "plain" | "blank";
  headline: string;
  bad: FitPoint[];
  good: FitPoint[];
  unknown: FitPoint[];
  /** 든 고민 성분(고민 표의 표기. 드문 것 먼저 고르는 일은 목록이 한다) */
  concernIngs: string[];
  /** 「여드름」, 「여드름·건조」 */
  concernLabel: string;
  /** 근거 있는 고민 성분이 들었나 */
  hasEvidence: boolean;
  /** 걸린 성분(전성분 순서) */
  hits: string[];
  /**
   * 붉은기·민감 고민인데 향 성분(향 피하기 기준에 걸리는 향료·에센셜오일)이 들었나. 향 피하기를 꺼 둔 사람에게도
   * 추천순에서 뒤로 보낸다(설계서 5.3). 향 피하기를 켰으면 이미 제외라 따로 볼 일이 없다
   */
  irritant: boolean;
}

export interface FitInput {
  inci: readonly string[];
  rules: ReadonlySet<RuleId>;
  concerns: readonly ConcernId[];
  /** 함량·내세우는 말 줄을 만들 때 */
  product?: Product;
  /** 같이 쓸 때 줄을 만들 때(담아 둔 제품) */
  shelf?: readonly Product[];
  /** 전성분 확인에서 붙여 넣은 글의 함량(전성분에 적힌 이름 → %) */
  pct?: Record<string, number>;
}

export type RowFit = Pick<Fit, "level" | "concernIngs" | "concernLabel" | "hasEvidence" | "hits" | "irritant">;

/** 향 성분을 피해야 하는 고민 */
export const FRAG_CONCERNS: readonly ConcernId[] = ["red", "sens"];
const FRAG_RULE = RULES.find((r) => r.id === "frag")!;
/** 전성분에 향 피하기 기준에 걸리는 성분(향료·에센셜오일·알레르기 유발 착향제)이 있나 */
export const hasFragrance = (inci: readonly string[]): boolean => inci.some((i) => ruleMatches(FRAG_RULE, i));
/** 이 제품을 이 고민으로 볼 때 향 성분 때문에 뒤로 보내나 */
export const irritantFor = (inci: readonly string[], concerns: readonly ConcernId[]): boolean =>
  concerns.some((c) => FRAG_CONCERNS.includes(c)) && hasFragrance(inci);

/** 목록 줄에 쓰는 고민 짧은 이름 */
const SHORT: Record<ConcernId, string> = {
  acne: "여드름",
  dry: "건조",
  sens: "민감",
  tone: "자국",
  oil: "유분",
  red: "붉은기",
  pore: "모공",
  wrinkle: "주름",
};
export const concernShort = (c: ConcernId): string => SHORT[c];

const AVOID_TEXT = new Map(AVOID.map((a) => [a.rule, a.text]));
/** 같이 써도 되는 카드의 `act`(components/ComboCard 의 SAFE 와 같은 글) */
const SAFE_ACT = "같이 써도 돼요";

const lastCode = (word: string) => word.charCodeAt(word.length - 1) - 0xac00;
/** 받침에 맞춰 「은/는」 */
function eunNeun(word: string): string {
  const c = lastCode(word);
  if (c < 0 || c > 11171) return "은(는)";
  return c % 28 === 0 ? "는" : "은";
}
/** 받침에 맞춰 「와/과」 */
function waGwa(word: string): string {
  const c = lastCode(word);
  if (c < 0 || c > 11171) return "와(과)";
  return c % 28 === 0 ? "와" : "과";
}
const josaOf = (word: string) => withIGa(word).slice(word.length);

/** 고민 이름을 둘까지 잇는다: 「여드름·트러블과 건조」 */
function joinNames(ids: readonly ConcernId[]): string {
  const names = ids.slice(0, 2).map((c) => CONCERN[c].t);
  return names.length > 1 ? `${names[0]}${waGwa(names[0])} ${names[1]}` : names[0] ?? "";
}

// ── 고민 성분 찾기: 고민 표의 표기와 그 표기 변형(에틸/에칠, 아이소/이소)을 전성분에서 찾는다
const variantMemo = new Map<string, ReadonlySet<string>>();
function variantsOf(name: string): ReadonlySet<string> {
  let s = variantMemo.get(name);
  if (!s) {
    s = new Set(spellingVariants(name));
    variantMemo.set(name, s);
  }
  return s;
}

/** 전성분에서 이 성분(표기 변형·띄어 쓴 이름 포함)을 찾아, 전성분에 적힌 그대로 돌려준다. 없으면 null */
export function findIng(inci: readonly string[], name: string): string | null {
  const vs = variantsOf(name);
  for (const i of inci) if (vs.has(i) || (i.includes(" ") && vs.has(i.replace(/\s+/g, "")))) return i;
  return null;
}

interface ConcernIndex {
  /** 전성분에 적힐 수 있는 이름 → 고민 표의 표기 */
  byName: Map<string, string>;
  /** 고민 표의 표기 → 그 성분을 쓰는 고민들 */
  owners: Map<string, ConcernId[]>;
  /** 이 고민들로 「근거 있음」(3등급) 이상인 성분 */
  evidence: Set<string>;
}
const indexMemo = new Map<string, ConcernIndex>();
function indexOf(concerns: readonly ConcernId[]): ConcernIndex {
  const key = concerns.join("|");
  let ix = indexMemo.get(key);
  if (ix) return ix;
  ix = { byName: new Map(), owners: new Map(), evidence: new Set() };
  for (const c of concerns) {
    for (const ing of CONCERN[c].ings) {
      for (const v of variantsOf(ing)) if (!ix.byName.has(v)) ix.byName.set(v, ing);
      const own = ix.owners.get(ing);
      if (own) own.push(c);
      else ix.owners.set(ing, [c]);
      if ((concernEvidence(c, ing)?.grade ?? 0) >= 3) ix.evidence.add(ing);
    }
  }
  if (indexMemo.size > 200) indexMemo.clear();
  indexMemo.set(key, ix);
  return ix;
}

interface Matched {
  /** 고민 표의 표기 → 전성분에 적힌 이름 */
  found: Map<string, string>;
  ix: ConcernIndex;
}
function matchConcerns(inci: readonly string[], concerns: readonly ConcernId[]): Matched {
  const ix = indexOf(concerns);
  const found = new Map<string, string>();
  if (ix.byName.size) {
    for (const i of inci) {
      const canon = ix.byName.get(i) ?? (i.includes(" ") ? ix.byName.get(i.replace(/\s+/g, "")) : undefined);
      if (canon && !found.has(canon)) found.set(canon, i);
    }
  }
  return { found, ix };
}

const countMemo = new WeakMap<readonly Product[], Map<string, Map<Product, number>>>();
/**
 * 이 고민들에 쓰는 성분(고민 표의 성분과 그 표기 변형)이 하나라도 든 제품 → 든 고민 성분 가짓수.
 * 홈 묶음의 「N개 보기」, 고민 화면 목록, 검색의 고민 결과가 모두 이 함수로 센다(화면마다 수가 달라지지 않게)
 */
export function concernMatches(products: readonly Product[], concerns: readonly ConcernId[]): Map<Product, number> {
  const key = concerns.join("|");
  let byKey = countMemo.get(products);
  if (!byKey) {
    byKey = new Map();
    countMemo.set(products, byKey);
  }
  let out = byKey.get(key);
  if (!out) {
    out = new Map();
    if (concerns.length) {
      for (const p of products) {
        const n = matchConcerns(p.inci, concerns).found.size;
        if (n) out.set(p, n);
      }
    }
    if (byKey.size > 20) byKey.clear();
    byKey.set(key, out);
  }
  return out;
}

/** 이 고민들에 쓰는 성분이 든 제품(제품 목록 순서 그대로) */
export const concernProducts = (products: readonly Product[], concerns: readonly ConcernId[]): Product[] => [
  ...concernMatches(products, concerns).keys(),
];

/** 고민마다 든 성분 수가 많은 순서(같으면 고른 순서) */
function matchedConcerns(m: Matched, concerns: readonly ConcernId[]): ConcernId[] {
  const n = new Map<ConcernId, number>();
  for (const ing of m.found.keys()) for (const c of m.ix.owners.get(ing) ?? []) n.set(c, (n.get(c) ?? 0) + 1);
  return concerns.filter((c) => n.has(c)).sort((a, b) => n.get(b)! - n.get(a)!);
}

function rowOf(j: Judgement, m: Matched, concerns: readonly ConcernId[], inci: readonly string[]): RowFit {
  const hits = [...new Set(j.found.flatMap((f) => f.items))];
  const concernIngs = [...m.found.keys()];
  return {
    level: j.level,
    concernIngs,
    concernLabel: matchedConcerns(m, concerns).slice(0, 2).map(concernShort).join("·"),
    hasEvidence: concernIngs.some((i) => m.ix.evidence.has(i)),
    hits,
    irritant: irritantFor(inci, concerns),
  };
}

const rowMemo = new WeakMap<Product, { key: string; row: RowFit }>();

/** 목록용: 문장을 만들지 않고 값만 낸다(제품 수백 개를 한 번에 계산한다) */
export function rowFit(p: Product, rules: ReadonlySet<RuleId>, concerns: readonly ConcernId[]): RowFit {
  const key = `${[...rules].join("\n")}\t${concerns.join("|")}`;
  const hit = rowMemo.get(p);
  if (hit && hit.key === key) return hit.row;
  const row = rowOf(judge(p, rules), matchConcerns(p.inci, concerns), concerns, p.inci);
  rowMemo.set(p, { key, row });
  return row;
}

// ── 제품의 주 성분: 「ml당 더 싼 ○○」 같은 대안을 「같은 성분이 든 것」으로 좁힐 때 쓴다
const sq = (t: string) => t.normalize("NFC").replace(/\s+/g, "").toLowerCase();
/** 제품 이름에서 이 성분을 부르는 말: 전성분 표기, 흔한 이름, 추출물·오일·꽃물의 앞부분(「어성초추출물」 → 어성초) */
function nameKeys(inci: string): string[] {
  const out = new Set([inci]);
  const common = commonNameOf(inci);
  if (common) out.add(common);
  const stem = inci.replace(/(잎|꽃|뿌리|열매|껍질|씨)?(추출물|오일|수)$/, "");
  if (stem !== inci) out.add(stem);
  // 두 글자 미만, 한글이 없는 것은 이름 속 다른 낱말과 우연히 겹친다
  return [...out].map(sq).filter((k) => k.length >= 2 && /[가-힣]/.test(k));
}

export interface KeyIng {
  /** 전성분에 적힌 이름(다른 제품에서 findIng 으로 찾는다) */
  ing: string;
  /** name: 제품 이름이 내세운 성분, concern: 내 고민 성분 */
  from: "name" | "concern";
}

/**
 * 제품의 주 성분 하나. 제품 이름이 내세운 성분(전성분 앞에 있는 것부터)이 있으면 그것, 없으면 든 내 고민 성분 가운데
 * 제품 전체에서 가장 드문 것(어디에나 든 글리세린보다 살리실릭애씨드). 둘 다 없으면 null
 */
export function keyIngredient(p: Product, concerns: readonly ConcernId[], products: readonly Product[]): KeyIng | null {
  const name = sq(p.displayName.replace(/\([^)]*\)?|\[[^\]]*\]?/g, " "));
  const cat = sq(p.cat);
  for (const i of p.inci) {
    if (nameKeys(i).some((k) => k !== cat && name.includes(k))) return { ing: i, from: "name" };
  }
  const mine = [...matchConcerns(p.inci, concerns).found.values()];
  if (!mine.length) return null;
  const count = (i: string) => products.reduce((n, x) => n + (findIng(x.inci, i) ? 1 : 0), 0);
  const rare = mine.map((i) => ({ i, n: count(i) })).sort((a, b) => a.n - b.n)[0];
  return { ing: rare.i, from: "concern" };
}

/** 이 성분의 함량: 제품 표시·기능성 화장품 기준·제품 이름에 적힌 것, 또는 붙여 넣은 글의 %. 모르면 null */
function amountOf(input: FitInput, written: string): { text: string; inRange: boolean | null } | null {
  const { product: p, pct } = input;
  const range = (n: number): boolean | null => {
    const t = topicIdOfInci(written);
    const tr = t ? TOPIC[t].range : null;
    if (tr) return n >= tr.min && n <= tr.max;
    const r = RANGE[written];
    return r ? n >= r[0] && n <= r[1] : null;
  };
  const pasted = pct?.[written];
  if (typeof pasted === "number") return { text: `${pasted}%`, inRange: range(pasted) };
  if (!p) return null;
  const shown = formIndex(written) ? amountText(p, written) : "함량 모름";
  if (shown !== "함량 모름") return { text: shown, inRange: rangeOf(p, written)?.inRange ?? null };
  const named = pctInName(p.displayName, written);
  return named == null ? null : { text: `${named}%`, inRange: range(named) };
}

const label = (inci: string) => ingLabel(inci, commonNameOf(inci));

export function fitOf(input: FitInput): Fit {
  const { inci, rules, concerns, product: p } = input;
  const j = p ? judge(p, rules) : judgeInci(inci, activeRules(rules));
  const m = matchConcerns(inci, concerns);
  const row = rowOf(j, m, concerns, inci);
  const hasRules = rules.size > 0;

  // ── 걸리는 점
  const bad: FitPoint[] = [];
  const good: FitPoint[] = [];
  for (const f of [...j.found].sort((a, b) => Number(b.rule.kind === "out") - Number(a.rule.kind === "out"))) {
    const first = f.items[0];
    bad.push({
      kind: "bad",
      text: f.items.length > 1 ? `${first} 외 ${f.items.length - 1}개가 들어 있어요` : `${first}${josaOf(first)} 들어 있어요`,
      sub: f.rule.locked ? `항상 보는 안전 규칙: ${f.rule.sub}` : `내가 고른 것: ${AVOID_TEXT.get(f.rule.id) ?? f.rule.label}`,
      ings: f.items,
    });
  }
  if (p) {
    const others = (input.shelf ?? []).filter((x) => x.id !== p.id);
    // 루틴에 넣는 종류만 같이 쓰기를 본다(제품 화면의 「내 루틴에 넣으면」과 같은 조건)
    const keep = ORD[p.cat] && p.cat !== "연고" ? combosFor([...others, p], p.id).filter((c) => c.act !== SAFE_ACT).length : 0;
    if (keep) {
      bad.push({
        kind: "bad",
        text: others.length ? `내 루틴 제품과 같이 쓸 때 지킬 것이 ${keep}개 있어요` : `쓸 때 지킬 것이 ${keep}개 있어요`,
        jump: "routine",
      });
    }
    for (const c of claimsOf(p)) {
      if (c.verdict === "yes") continue;
      bad.push({
        kind: "bad",
        text: c.verdict === "law" ? `‘${c.tag}’${eunNeun(c.tag)} 화장품에 쓸 수 없는 표현이에요` : `‘${c.tag}’ 문구는 근거가 약해요`,
        sub: c.title,
      });
    }
  }
  // 없다는 것도 정보다: 기준을 골랐는데 걸린 성분이 없으면 한 줄로 적는다
  if (!j.found.length && hasRules) {
    const noHit: FitPoint = { kind: "good", text: "걸리는 성분이 없어요", sub: `내가 고른 것 ${rules.size}개와 안전 규칙으로 확인했어요` };
    // 다른 걸리는 점(근거 약한 문구 등)이 있으면 좋은 소식과 섞이지 않게 「맞는 점」 맨 앞에 둔다
    if (bad.length) good.unshift(noHit);
    else bad.unshift(noHit);
  }

  // ── 맞는 점
  const unknown: FitPoint[] = [];
  const noAmount: string[] = [];
  for (const c of matchedConcerns(m, concerns)) {
    const ings = CONCERN[c].ings.filter((i) => m.found.has(i));
    good.push({ kind: "good", text: `${CONCERN[c].t}에 쓰는 성분 ${ings.length}개`, ings });
  }
  const seenEvidence = new Set<string>();
  for (const c of concerns) {
    for (const ing of CONCERN[c].ings) {
      if (!m.found.has(ing) || seenEvidence.has(ing)) continue;
      const ev = concernEvidence(c, ing);
      if (!ev || ev.grade < 3) continue;
      seenEvidence.add(ing);
      good.push({ kind: "good", text: `${label(ing)}${eunNeun(ing)} ${ev.use}에 근거 있음`, grade: ev.grade, ings: [ing] });
    }
  }
  for (const [ing, written] of m.found) {
    const a = amountOf(input, written);
    if (!a) noAmount.push(ing);
    else if (a.inRange) good.push({ kind: "good", text: `${label(ing)} ${a.text} · 연구로 확인된 함량`, ings: [ing] });
    else if (a.inRange === false) unknown.push({ kind: "unknown", text: `${label(ing)} ${a.text} · 이 함량으로 한 연구 없음`, ings: [ing] });
  }

  // ── 모르는 점
  // 이름을 적는 첫 성분은 근거 있는 것으로 고른다(글리세린보다 살리실릭애씨드의 함량이 궁금하다)
  noAmount.sort((a, b) => Number(m.ix.evidence.has(b)) - Number(m.ix.evidence.has(a)));
  if (noAmount.length) {
    unknown.push({
      kind: "unknown",
      text: noAmount.length > 1
        ? `${label(noAmount[0])} 외 ${noAmount.length - 1}개의 함량을 적지 않았어요`
        : `${label(noAmount[0])} 함량을 적지 않았어요`,
      ings: noAmount,
    });
  }
  if (!concerns.length) unknown.push({ kind: "unknown", text: "고민을 고르면 맞는 점도 알려 줘요" });
  if (!hasRules) unknown.push({ kind: "unknown", text: "피하고 싶은 것을 안 골라서 안전 규칙만 봤어요" });

  // ── 결론 한 문장(위에서부터 처음 맞는 것)
  let tone: Fit["tone"];
  let headline: string;
  if (j.level === "out") {
    tone = "out";
    headline = "피하기로 한 성분이 들어 있어요";
  } else if (j.level === "cut") {
    tone = "cut";
    headline = `피하고 싶은 성분이 ${row.hits.length}개 들어 있어요`;
  } else if (row.concernIngs.length) {
    tone = "match";
    headline = `걸리는 성분이 없고, ${joinNames(matchedConcerns(m, concerns))}에 쓰는 성분이 들어 있어요`;
  } else if (concerns.length) {
    tone = "plain";
    headline = `걸리는 성분은 없어요. ${joinNames(concerns)}에 쓰는 성분도 없어요`;
  } else if (hasRules) {
    tone = "match";
    headline = "걸리는 성분이 없어요";
  } else {
    tone = "blank";
    headline = "아직 내 피부를 몰라서 안전 규칙만 봤어요";
  }

  const out = { ...row, tone, headline, bad, good, unknown };
  glossFirst(out, /안전 규칙/, BARE_SAFETY, `안전 규칙(${SAFETY_GLOSS})`);
  glossFirst(out, AMOUNT, BARE_AMOUNT, `함량(${AMOUNT_GLOSS})`);
  return out;
}

/** 「안전 규칙」이 처음 나오는 자리에 붙이는 풀이. 안전 규칙 데이터(SAFETY)의 이름으로만 만든다 */
// 안전 규칙은 지금 스테로이드 하나다(SAFETY). 「스테로이드 제외」처럼 쓰면 「스테로이드는 빼고」로 읽혀서 문장으로 푼다
export const SAFETY_GLOSS = SAFETY.length === 1 && SAFETY[0].id === "ster"
  ? "스테로이드가 들었는지 늘 확인하는 규칙"
  : `늘 켜 둔 ${SAFETY.map((r) => r.label).join("·")}`;
/** 「함량」이 처음 나오는 자리에 붙이는 풀이 */
export const AMOUNT_GLOSS = "제품에 든 성분의 양";
/** 풀이가 아직 없는 낱말(바로 뒤에 「:」이나 「(」가 오면 이미 풀어 쓴 것) */
const BARE_SAFETY = /안전 규칙(?![:(])/;
// 「고함량」 같은 광고 문구 속 낱말은 풀지 않는다
const AMOUNT = /(?<!고)함량/;
const BARE_AMOUNT = /(?<!고)함량(?![:(])/;

/**
 * 요약 한 장을 읽는 순서(결론 → 걸리는 점 → 맞는 점 → 모르는 점)로 보아 처음 나오는 낱말 하나에만 풀이를 괄호로 붙인다.
 * 이미 풀어 쓴 줄(「항상 보는 안전 규칙: …」)이 먼저 나오면 더 붙이지 않는다
 */
function glossFirst(f: Pick<Fit, "headline" | "bad" | "good" | "unknown">, any: RegExp, bare: RegExp, glossed: string): void {
  const add = (t: string) => t.replace(bare, glossed);
  if (any.test(f.headline)) {
    if (bare.test(f.headline)) f.headline = add(f.headline);
    return;
  }
  for (const pt of [...f.bad, ...f.good, ...f.unknown]) {
    if (any.test(pt.text)) {
      if (bare.test(pt.text)) pt.text = add(pt.text);
      return;
    }
    if (pt.sub && any.test(pt.sub)) {
      if (bare.test(pt.sub)) pt.sub = add(pt.sub);
      return;
    }
  }
}
