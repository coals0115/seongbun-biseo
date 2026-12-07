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

export type RowFit = Pick<Fit, "level" | "concernIngs" | "concernLabel" | "hasEvidence" | "hits">;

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

/** 고민마다 든 성분 수가 많은 순서(같으면 고른 순서) */
function matchedConcerns(m: Matched, concerns: readonly ConcernId[]): ConcernId[] {
  const n = new Map<ConcernId, number>();
  for (const ing of m.found.keys()) for (const c of m.ix.owners.get(ing) ?? []) n.set(c, (n.get(c) ?? 0) + 1);
  return concerns.filter((c) => n.has(c)).sort((a, b) => n.get(b)! - n.get(a)!);
}

function rowOf(j: Judgement, m: Matched, concerns: readonly ConcernId[]): RowFit {
  const hits = [...new Set(j.found.flatMap((f) => f.items))];
  const concernIngs = [...m.found.keys()];
  return {
    level: j.level,
    concernIngs,
    concernLabel: matchedConcerns(m, concerns).slice(0, 2).map(concernShort).join("·"),
    hasEvidence: concernIngs.some((i) => m.ix.evidence.has(i)),
    hits,
  };
}

const rowMemo = new WeakMap<Product, { key: string; row: RowFit }>();

/** 목록용: 문장을 만들지 않고 값만 낸다(제품 수백 개를 한 번에 계산한다) */
export function rowFit(p: Product, rules: ReadonlySet<RuleId>, concerns: readonly ConcernId[]): RowFit {
  const key = `${[...rules].join("\n")}\t${concerns.join("|")}`;
  const hit = rowMemo.get(p);
  if (hit && hit.key === key) return hit.row;
  const row = rowOf(judge(p, rules), matchConcerns(p.inci, concerns), concerns);
  rowMemo.set(p, { key, row });
  return row;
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
  const row = rowOf(j, m, concerns);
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

  return { ...row, tone, headline, bad, good, unknown };
}
