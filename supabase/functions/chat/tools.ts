// 에이전트 도구. 판정·함량·가성비 순서·루틴·조합은 전부 코어 함수가 내고, 도구는 그 결과를 JSON 으로 옮긴다
import { tool } from "@langchain/core/tools";
import type { StructuredToolInterface } from "@langchain/core/tools";
import { z } from "zod";
import {
  ACT,
  ALIASES,
  amountText,
  CARE,
  CARE_DRUG_NOTE,
  drugsForCare,
  claimsOf,
  COMBO,
  combosFor,
  compareValue,
  CONCERN,
  concernsFromText,
  EV,
  formIndex,
  formOf,
  activeRules,
  ING,
  judge,
  judgeInci,
  normalizeIngredient,
  parseInciText,
  PRESET_RULES,
  primaryAct,
  productsWith,
  rangeOf,
  routine,
  SAFETY,
  SOLO,
  TOPIC,
  topicOfInci,
  weekPlan,
} from "../_shared/core/mod.ts";
import type {
  Act,
  CareState,
  ConcernId,
  Drug,
  Product,
  Rule,
  RuleId,
  ValueRow,
} from "../_shared/core/mod.ts";
import { BASICS } from "./flow/basics.ts";
import type { Basic } from "./flow/basics.ts";
import { TONE_EVIDENCE } from "./tone/evidence.ts";
import type { Store } from "./lib/store.ts";
import { byId } from "./lib/store.ts";
import type { Embedder } from "./lib/embed.ts";
import { RERANK_CANDIDATES, type Reranker } from "./lib/rerank.ts";
import { logError } from "./lib/log.ts";

export interface ToolCtx {
  store: Store;
  embed: Embedder;
  rules: ReadonlySet<RuleId>;
  writer?: (chunk: unknown) => void;
  /** 이번 턴의 사용자 질문. getProduct 가 전성분을 실을지 정할 때 쓴다(없으면 싣는다) */
  question?: string;
  /**
   * 이 대화에서 사용자가 쓴 글 전부. 있으면 avoid 가운데 사용자가 말한 조건만 받는다(모델이 알아서 넣은 알코올 등은 버린다).
   * 2026-12-08 시찰: 「민감성 선크림」에 모델이 말하지 않은 향료·알코올을 avoid 에 넣었다
   */
  asked?: string;
  /** 근거 검색 구성. 없으면 EVIDENCE_CONFIG(평가 함수가 구성을 바꿔 가며 부를 때만 넣는다) */
  evidence?: EvidenceConfig;
  /** mode 가 "rerank" 일 때 후보를 다시 줄 세운다. 없으면 검색 순서 그대로 */
  rerank?: Reranker;
  /** 이 요청에서 이미 부른 도구(이름 + 인자). 있으면 같은 호출을 다시 실행하지 않는다 */
  seen?: Set<string>;
  /** 도구 실행 기록(lib/usage.ts) */
  onTool?: (name: string, ms: number, argsLength: number, error?: unknown) => void;
}

export type EvidenceMode = "vector" | "hybrid" | "rerank";

export interface EvidenceConfig {
  mode: EvidenceMode;
  /** 첫 검색의 최고 코사인 유사도가 이 값보다 낮으면 근거 없음([]). null 이면 거르지 않는다 */
  minTopSimilarity: number | null;
}

/** 서비스의 근거 검색 구성. 평가(docs/eval-log.md)에서 나아진 것만 켠다 */
export const EVIDENCE_CONFIG: EvidenceConfig = { mode: "rerank", minTopSimilarity: null };

// 질문이 성분을 묻는 말일 때만 getProduct 결과에 전성분을 싣는다. 실어 주면 모델이 묻지 않은 전성분을 통째로 늘어놓는다
// (2026-12-07 실측: 「그중 제일 싼 거」에 전성분 10개를 덧붙임)
const WANTS_INCI = /성분|들어\s*(있|가|간)|든\s*거|왜\s*걸|뭐가\s*걸|ingredient|inci/i;

export interface Row {
  id: string;
  name: string;
  brand: string;
  price: number;
  ml: number | null;
  perMl: number | null;
  /** 주 성분 함량 글(「20%」, 「기능성 화장품 기준 …」, 「함량 모름」). 비교할 활성 성분이 없는 제품은 null */
  amount: string | null;
  outOfRange: boolean;
  level: "pass" | "cut" | "out";
  /** 걸린 규칙 id(SAFETY 포함) */
  found: string[];
  url: string;
  /** 고민으로 골랐을 때: 이 제품에 든 고민 성분 */
  match?: string[];
}

const LEVEL_ORD: Record<Row["level"], number> = { pass: 0, cut: 1, out: 2 };

const perMlOf = (
  p: Product,
): number | null => (p.ml ? Math.round(p.price / p.ml) : null);

function rowOf(p: Product, rules: ReadonlySet<RuleId>): Row {
  const j = judge(p, rules);
  const pa = primaryAct(p);
  const f = pa ? formOf(p, pa) : null;
  return {
    id: p.id,
    name: p.displayName,
    brand: p.brand,
    price: p.price,
    ml: p.ml,
    perMl: perMlOf(p),
    amount: f ? amountText(p, f.ing) : null,
    outOfRange: f ? rangeOf(p, f.ing)?.inRange === false : false,
    level: j.level,
    found: j.found.map((x) => x.rule.id).sort(),
    url: p.url,
  };
}

function valueRowOf(r: ValueRow): Row {
  const p = r.product;
  return {
    id: p.id,
    name: p.displayName,
    brand: p.brand,
    price: p.price,
    ml: p.ml,
    perMl: r.perMl,
    amount: r.amount,
    outOfRange: r.outOfRange,
    level: r.judgement.level,
    found: r.judgement.found.map((x) => x.rule.id).sort(),
    url: p.url,
  };
}

const progress = (ctx: ToolCtx, tool: string) =>
  ctx.writer?.({ type: "progress", data: { tool } });

// ---- 이번 질문에서만 빼는 조건(avoid) ----

/** avoid 로 받을 수 있는 기준: 스위치 기준 전부 + 안전 규칙(스테로이드. 늘 적용되지만 「스테로이드 없는」 질문에 적용했다고 말할 수 있게) */
const AVOIDABLE: Rule[] = [...PRESET_RULES, ...SAFETY];
const AVOIDABLE_BY_ID = new Map(AVOIDABLE.map((r) => [r.id as string, r]));
/** 모델이 id 대신 말로 넘겼을 때(「향료」, 「알코올」) 맞는 기준 id */
const AVOID_WORDS: [RegExp, string[]][] = [
  [/향|frag/i, ["frag"]],
  [/알코올|알콜|에탄올|alcohol|ethanol/i, ["alc", "etoh"]],
  [/파라벤|paraben/i, ["paraben"]],
  [/실리콘|silicone/i, ["silicone"]],
  [/설페이트|황산|sulfate/i, ["sulfate"]],
  [/peg|피이지/i, ["peg"]],
  [/미네랄|광물|mineral/i, ["mineral"]],
  [/색소|타르|dye/i, ["dye"]],
  [/페녹시|phenoxy/i, ["phenoxy"]],
  [/모공|면포|코메도|comedo/i, ["come"]],
  [/탤크|탈크|talc/i, ["talc"]],
  [/스테로이드|steroid/i, ["ster"]],
];
/** 화면·답에 쓰는 조건 이름. 기준 이름에서 「감점」·「제외」를 뗀다 */
const AVOID_NAME: Record<string, string> = { ster: "스테로이드", come: "모공 막는 성분", etoh: "에탄올(알코올)" };
const avoidName = (r: Rule): string => AVOID_NAME[r.id] ?? r.label.replace(/\s*(감점|제외|금지)$/, "");

export interface Applied {
  /** 판정에 쓴 기준: 사용자가 켠 기준 + 이번 질문의 avoid */
  rules: ReadonlySet<RuleId>;
  /** 이번 질문에서 더한 기준 id */
  avoid: string[];
  /** 그 기준의 한글 이름 */
  applied: string[];
}

/** avoid(기준 id 또는 말) → 이번 턴에만 사용자 기준에 얹는 기준. 모르는 값은 버린다. 알코올은 변성알코올·에탄올을 같이 본다 */
export function applyAvoid(ctx: ToolCtx, avoid: readonly string[] | undefined): Applied {
  const ids = new Set<string>();
  for (const raw of avoid ?? []) {
    const k = String(raw).normalize("NFC").trim();
    if (AVOIDABLE_BY_ID.has(k)) ids.add(k);
    else for (const [re, to] of AVOID_WORDS) if (re.test(k)) to.forEach((id) => ids.add(id));
  }
  if (ids.has("alc") || ids.has("etoh")) ["alc", "etoh"].forEach((id) => ids.add(id));
  // 사용자가 말하지 않은 조건은 받지 않는다(고민 때문에 거르는 향료는 findByConcern 이 따로 얹고 까닭을 밝힌다)
  if (ctx.asked != null) {
    const said = ctx.asked.normalize("NFC");
    for (const id of [...ids]) {
      const words = AVOID_WORDS.filter(([, to]) => to.includes(id)).map(([re]) => re);
      if (!words.some((re) => re.test(said))) ids.delete(id);
    }
  }
  const picked = AVOIDABLE.filter((r) => ids.has(r.id));
  return {
    rules: new Set<RuleId>([...ctx.rules, ...picked.map((r) => r.id)]),
    avoid: picked.map((r) => r.id),
    applied: picked.map(avoidName),
  };
}

/** 줄에 나온 기준 id → 한글 이름(모델이 id 를 그대로 옮기지 않게 같이 준다) */
function ruleNamesOf(rows: Row[]): Record<string, string> {
  const out: Record<string, string> = {};
  for (const r of rows) {
    for (const id of r.found) {
      if (id in out) continue;
      const rule = AVOIDABLE_BY_ID.get(id);
      out[id] = rule ? avoidName(rule) : id.replace(/^x:(out|cut):/, "");
    }
  }
  return out;
}

/** 사용자가 말하는 종류 이름 → 제품 종류 후보(새 이름 먼저, 옛 이름 다음). DB 의 종류 이름이 옛것과 새것이 섞여 있다 */
const CAT_ALIAS: Record<string, string[]> = {
  "스킨": ["토너"],
  "에센스": ["세럼"],
  "앰플": ["세럼"],
  "수분크림": ["크림"],
  "보습크림": ["크림"],
  "아이크림": ["크림"],
  "썬크림": ["선크림"],
  "선블록": ["선크림"],
  "선케어": ["선크림"],
  "자외선차단제": ["선크림"],
  "마스크팩": ["마스크"],
  "시트팩": ["마스크"],
  "토너패드": ["패드"],
  "클렌저": ["클렌징폼", "클렌저"],
  "클렌징": ["클렌징폼", "클렌저"],
  "클렌징폼": ["클렌징폼", "클렌저"],
  "폼클렌징": ["클렌징폼", "클렌저"],
  "폼클렌저": ["클렌징폼", "클렌저"],
  "클렌징오일": ["클렌징오일·밤", "클렌저"],
  "클렌징밤": ["클렌징오일·밤", "클렌저"],
  "오일": ["페이스오일"],
  "바디크림": ["바디로션", "바디·미스트"],
  "바디로션": ["바디로션", "바디·미스트"],
  "미스트": ["미스트", "바디·미스트"],
  "쿠션": ["베이스메이크업", "쿠션"],
  "파운데이션": ["베이스메이크업", "쿠션"],
  "베이스메이크업": ["베이스메이크업", "쿠션"],
  "모이스처라이저": ["크림"],
  "모이스춰라이저": ["크림"],
  "moisturizer": ["크림"],
  "cream": ["크림"],
  "toner": ["토너"],
  "serum": ["세럼"],
  "lotion": ["로션"],
  "sunscreen": ["선크림"],
  "cleanser": ["클렌징폼", "클렌저"],
  "립밤": ["립"],
  "틴트": ["립"],
  "립스틱": ["립"],
};
/** DB 에 있는 종류 이름(옛 이름 + 새 이름). 낱말이 겹치는 종류를 찾을 때 쓴다 */
const KNOWN_CATS = [
  "토너", "세럼", "크림", "로션", "미스트", "페이스오일", "선크림", "선스틱", "선쿠션", "마스크", "패드", "팩", "패치",
  "클렌징폼", "클렌징오일·밤", "클렌징워터", "필링", "베이스메이크업", "립", "바디로션", "바디워시", "핸드", "샴푸",
  "트리트먼트", "두피에센스", "헤어에센스", "세트", "쿠션", "클렌저", "바디·미스트", "기타",
];
const CAT_TRIES = 5;

/** 종류 이름 후보: 별칭 → 원래 낱말 → 그 낱말과 겹치는 종류. 앞에서부터 결과가 나올 때까지 시도한다 */
export function catCandidates(category: string): string[] {
  const raw = category.normalize("NFC").trim();
  const k = raw.replace(/\s+/g, "").toLowerCase();
  if (!k) return [];
  const near = k.length >= 2 ? KNOWN_CATS.filter((c) => c.includes(k) || k.includes(c)) : [];
  return [...new Set([...(CAT_ALIAS[k] ?? []), raw, k, ...near.sort((a, b) => b.length - a.length)])].slice(0, CAT_TRIES);
}

/** 후보를 차례로 읽어 처음으로 제품이 나온 종류 */
async function firstCat<T>(category: string, read: (cat: string) => Promise<T[]>): Promise<{ cat: string; rows: T[] }> {
  const cands = catCandidates(category);
  for (const cat of cands) {
    const rows = await read(cat);
    if (rows.length) return { cat, rows };
  }
  return { cat: cands[0] ?? category.trim(), rows: [] };
}

// ---- 피부 고민으로 고르기 ----

// 코어 고민 낱말(CONCERN.kw)이 못 잡는 말투를 덧댄다(「가끔 붉어져요」, 「속당김」, 「번들번들」)
const CONCERN_MORE: Partial<Record<ConcernId, RegExp>> = {
  red: /붉어|붉은|빨갛|빨개/,
  dry: /속당김|땅겨|땡겨|갈라/,
  oil: /번들|지성/,
  sens: /민감성|예민/,
};

/** 글에서 읽은 피부 고민 id(코어 낱말 + 덧댄 말투) */
export function concernIdsOf(text: string): ConcernId[] {
  const t = text.normalize("NFC");
  const ids = new Set<ConcernId>(concernsFromText(t).map((c) => c.id));
  for (const [id, re] of Object.entries(CONCERN_MORE) as [ConcernId, RegExp][]) if (re.test(t)) ids.add(id);
  return (Object.keys(CONCERN) as ConcernId[]).filter((id) => ids.has(id));
}

export interface ConcernPick {
  /** 고민 이름(「건조」, 「붉은기」) */
  names: string[];
  /** 그 고민에 근거가 있는 성분(코어 고민 데이터) */
  ings: string[];
}

function concernPick(text: string | undefined): (ConcernPick & { ids: ConcernId[] }) | null {
  const ids = text ? concernIdsOf(text) : [];
  if (!ids.length) return null;
  return { ids, names: ids.map((id) => CONCERN[id].t), ings: [...new Set(ids.flatMap((id) => CONCERN[id].ings))] };
}

/** 고민 질문에서 종류를 말하지 않았을 때 보는 종류: 얼굴에 바르고 씻어 내지 않는 것 */
const FACE_CATS = ["세럼", "크림", "로션", "토너"];
/** 종류는 얼굴용인데 이름이 몸·손·씻어 내는 제품·각질 제거인 것은 고민 추천에서 뺀다 */
const NOT_FACE = /핸드|바디|샤워|풋\s?크림|발\s*크림|애프터\s*쉐이브|쉐이빙|워시|클렌징|클렌저|스크럽|필링|엑스폴리|각질|헤어|두피/;
/** 고민 추천에서 보여 주는 제품 수 */
export const CONCERN_MAX = 5;
const COME = PRESET_RULES.filter((r) => r.id === "come");
const FRAG = PRESET_RULES.filter((r) => r.id === "frag");
/**
 * 붉은기·민감 고민. 이 고민으로 제품을 고를 때는 사용자가 향 피하기를 안 켰어도 향료·착향제·에센셜오일이 든 제품을
 * 통과 목록에서 뺀다(2026-12-08 재시찰: 붉은기 고민 추천 1위가 에센셜오일 5개가 든 토너였다)
 */
const FRAG_CONCERNS: ReadonlySet<ConcernId> = new Set<ConcernId>(["red", "sens"]);
const wantsFragFree = (ids: readonly ConcernId[]) => ids.some((id) => FRAG_CONCERNS.has(id));

/**
 * 제품 하나를 고민에 대어 본 결과: 든 고민 성분(has), 여드름 고민이면 모공 막는 성분 목록에 있는 성분(watch),
 * 붉은기·민감 고민이면 든 향 성분(frag)
 */
function concernCheckOf(
  p: Product,
  c: ConcernPick & { ids: ConcernId[] },
): { has: string[]; watch?: string[]; frag?: string[] } {
  const has = c.ings.filter((i) => p.inci.includes(i));
  const frag = wantsFragFree(c.ids) ? judgeInci(p.inci, FRAG).found.flatMap((f) => f.items) : undefined;
  return {
    has,
    ...(c.ids.includes("acne") ? { watch: judgeInci(p.inci, COME).found.flatMap((f) => f.items) } : {}),
    ...(frag ? { frag } : {}),
  };
}

// ---- 순수 함수 ----

export function concernIngredients(
  _ctx: ToolCtx,
  { concern }: { concern: string },
): { concerns: ConcernId[]; ingredients: string[] } {
  const concerns = concernsFromText(concern).map((c) => c.id);
  const ingredients = [...new Set(concerns.flatMap((id) => CONCERN[id].ings))];
  return { concerns, ingredients };
}

const EVIDENCE_K = 5;

export async function searchEvidence(
  ctx: ToolCtx,
  { query, kinds }: { query: string; kinds?: ("paper" | "law" | "service")[] },
): Promise<{
  hits: {
    docId: string;
    title: string;
    url: string;
    kind: string;
    content: string;
    similarity: number;
  }[];
}> {
  const k = kinds?.length ? kinds : undefined;
  const { mode, minTopSimilarity } = ctx.evidence ?? EVIDENCE_CONFIG;
  const n = mode === "rerank" ? RERANK_CANDIDATES : EVIDENCE_K;
  const search = (text: string, vec: number[]) =>
    mode === "hybrid" ? ctx.store.searchHybrid(text, vec, n, k) : ctx.store.searchDocs(vec, n, k);
  const [vec] = await ctx.embed([query], "query");
  let hits = await search(query, vec);
  if (minTopSimilarity != null && !hits.some((h) => h.similarity >= minTopSimilarity)) return { hits: [] };
  // 문장으로 된 질의(「콜라겐 화장품 피부 흡수 효과」)는 엉뚱한 문서(레티놀이 콜라겐을 늘린다)를 먼저 준다.
  // 질의에 성분이 있는데 찾은 문서 어디에도 그 성분이 없으면 성분 이름(쓴 말·흔한 이름·전성분 표기)만으로 한 번 더 찾는다
  const ings = spokenIngredients(query);
  const mentions = (h: { title: string; content: string }) => {
    const t = `${h.title} ${h.content}`.normalize("NFC").toLowerCase();
    return ings.some((n) => [n.said, n.name, ...n.incis].some((w) => w && t.includes(w.toLowerCase())));
  };
  if (ings.length && !hits.slice(0, EVIDENCE_K).some(mentions)) {
    const words = [...new Set(ings.flatMap((n) => [n.said, n.name, ...n.incis.slice(0, 2)]))].join(" ");
    const [v2] = await ctx.embed([words], "query");
    const more = await search(words, v2);
    const seen = new Set<string>();
    hits = [...more.filter(mentions), ...hits, ...more]
      .filter((h) => !seen.has(h.id) && !!seen.add(h.id))
      .slice(0, n);
  }
  if (mode === "rerank" && ctx.rerank && hits.length) {
    try {
      hits = await ctx.rerank(query, hits);
    } catch (e) {
      logError("tool_error", e, { tool: "rerank" });
    }
  }
  hits = hits.slice(0, EVIDENCE_K);
  return {
    hits: hits.map((h) => ({
      docId: h.docId,
      title: h.title,
      url: h.url,
      kind: h.kind,
      content: h.content,
      similarity: h.similarity,
    })),
  };
}

export interface FindProductsResult {
  /** 찾은 전성분 표기 */
  incis: string[];
  /** 사용자가 켜 둔 기준 수(안전 규칙 제외) */
  rulesOn: number;
  /** 이번 질문에서 더해 적용한 조건의 이름. 비어 있으면 조건으로 거르지 않은 것이다 */
  applied: string[];
  /** 그 조건의 기준 id(화면 카드가 같은 기준으로 판정하게) */
  avoid: string[];
  /** 줄의 found 에 나온 기준 id → 이름 */
  ruleNames: Record<string, string>;
  /** 목록 순서 이름 */
  order: { groups: string; others: string };
  /** known·unknown 은 앞에서 LIST_MAX 개까지만. 전체 개수는 knownTotal·unknownTotal */
  groups: { cat: string; form: string | null; known: Row[]; unknown: Row[]; knownTotal: number; unknownTotal: number }[];
  others: Row[];
  othersTotal: number;
}

/** 도구 결과 한 목록에 싣는 제품 수. 제품이 수천 개라 다 실으면 모델 입력이 넘친다 */
export const LIST_MAX = 12;
const rankOf = (p: Product): number => p.rank ?? 1e9;

export async function findProducts(
  ctx: ToolCtx,
  { ingredient, category, maxPrice, avoid }: {
    ingredient: string;
    category?: string;
    maxPrice?: number;
    avoid?: string[];
  },
): Promise<FindProductsResult> {
  const ap = applyAvoid(ctx, avoid);
  const rules = ap.rules;
  const base = {
    rulesOn: ctx.rules.size,
    applied: ap.applied,
    avoid: ap.avoid,
    order: { groups: "판정(통과 → 감점 → 제외) 순, 같은 판정 안에서는 ml당 가격이 낮은 순", others: "판정 순, 같은 판정 안에서는 인기순" },
  };
  let incis = normalizeIngredient(ingredient);
  // 별칭 표에 없는 이름은 성분 사전·제품 전성분에서 찾는다(징크옥사이드, 스쿠알란 등)
  if (!incis.length) incis = await ctx.store.ingredientNames(ingredient);
  if (!incis.length) return { incis: [], ...base, ruleNames: {}, groups: [], others: [], othersTotal: 0 };
  const products = category?.trim()
    ? (await firstCat(category, (cat) => ctx.store.productsWithInci(incis, cat))).rows
    : await ctx.store.productsWithInci(incis);
  const priceOk = (r: Row) => maxPrice == null || r.price <= maxPrice;

  // 형태 표에 있는 성분: (활성, 형태) 쌍마다 종류별 가성비 비교. 같은 형태 표기(레티날·레틴알)는 한 번
  const pairs = new Map<string, { act: "vc" | "ret" | "nia"; form: string }>();
  for (const i of incis) {
    const f = formIndex(i);
    if (f) pairs.set(`${f.act}:${f.form}`, f);
  }
  const cats = [...new Set(products.map((p) => p.cat))].sort();
  const groups: FindProductsResult["groups"] = [];
  for (const cat of cats) {
    for (const { act, form } of pairs.values()) {
      const r = compareValue(products, act, {
        cat,
        form,
        on: rules,
        passOnly: false,
        inRangeOnly: false,
      });
      // 그 종류에 이 형태가 없으면 compareValue 가 다른 형태로 넘어간다. 물은 형태가 아니면 뺀다
      if (r.form !== form) continue;
      // passOnly: false 라 제외(out) 제품도 남긴다. 순서는 판정(pass → cut → out)으로 먼저 나누고,
      // 같은 판정 안에서는 코어(compareValue)의 ml당 가격 순서를 그대로 둔다(안정 정렬)
      const known = r.known.map(valueRowOf).filter(priceOk).sort((x, y) =>
        LEVEL_ORD[x.level] - LEVEL_ORD[y.level]
      );
      const unknown = r.unknown.map(valueRowOf).filter(priceOk);
      if (known.length || unknown.length) {
        groups.push({
          cat,
          form: r.form,
          known: known.slice(0, LIST_MAX),
          unknown: unknown.slice(0, LIST_MAX),
          knownTotal: known.length,
          unknownTotal: unknown.length,
        });
      }
    }
  }

  // 형태 표에 없는 성분(PDRN 등): 든 제품을 판정만 붙여 id 순으로
  const rest = incis.filter((i) => !formIndex(i));
  // 통과한 것 먼저, 그 안에서는 인기순
  const others = rest.length
    ? productsWith(products, rest).sort((x, y) => rankOf(x) - rankOf(y)).map((p) => rowOf(p, rules)).filter(priceOk)
      .sort((x, y) => LEVEL_ORD[x.level] - LEVEL_ORD[y.level])
    : [];
  // 함량을 아는 제품이 많은 종류부터
  groups.sort((x, y) => y.knownTotal - x.knownTotal || y.unknownTotal - x.unknownTotal);
  const shownGroups = groups.slice(0, 6);
  const shownOthers = others.slice(0, LIST_MAX);
  return {
    incis,
    ...base,
    ruleNames: ruleNamesOf([...shownGroups.flatMap((g) => [...g.known, ...g.unknown]), ...shownOthers]),
    groups: shownGroups,
    others: shownOthers,
    othersTotal: others.length,
  };
}

/** findCategory 가 판정하는 제품 수(인기순) */
export const CAT_SCAN = 120;

export interface FindCategoryResult {
  cat: string;
  total: number;
  /** 사용자가 켜 둔 기준 수(안전 규칙 제외) */
  rulesOn: number;
  /** 이번 질문에서 더해 적용한 조건의 이름. 비어 있고 rulesOn 도 0이면 안전 규칙만 본 것이다 */
  applied: string[];
  avoid: string[];
  ruleNames: Record<string, string>;
  /** 고민으로 골랐을 때: 그 고민과 성분. 이때 목록은 그 성분이 든 제품뿐이다 */
  concern?: ConcernPick;
  /** 목록 순서 이름 */
  order: string;
  pass: Row[];
  cut: Row[];
  out: Row[];
  passTotal: number;
  cutTotal: number;
  outTotal: number;
  /** 고민 때문에 사용자가 안 켠 기준을 더 적용했을 때 그 기준 이름과 까닭(붉은기·민감 → 향료) */
  autoAvoid?: { names: string[]; why: string };
}

export async function findCategory(
  ctx: ToolCtx,
  { category, avoid, maxPrice, concern }: { category?: string; avoid?: string[]; maxPrice?: number; concern?: string },
): Promise<FindCategoryResult> {
  const ap = applyAvoid(ctx, avoid);
  // 고민: 모델이 넘긴 말, 없으면 이번 질문에서 읽는다(빼 달라는 조건이 있는 질문은 「모공 막는 성분 없는」처럼 고민 낱말이 조건일 수 있어 읽지 않는다)
  const pick = concernPick(concern) ?? (ap.avoid.length ? null : concernPick(ctx.question));
  if (pick) return await findByConcern(ctx, ap, pick, category, maxPrice);
  // 사람들이 쓰는 종류 이름을 제품 종류로 맞춘다. 그 종류에서 인기 있는 제품 CAT_SCAN 개만 판정한다
  const { cat, rows: products } = await firstCat(category ?? "", (c) => ctx.store.products({ cat: c, limit: CAT_SCAN }));
  const rows = products
    .map((p) => rowOf(p, ap.rules))
    .filter((r) => maxPrice == null || r.price <= maxPrice)
    .sort((x, y) => x.price - y.price || byId(x, y));
  const by = (lv: Row["level"]) => rows.filter((r) => r.level === lv);
  const [pass, cut, out] = [by("pass"), by("cut"), by("out")];
  const shown = [pass, cut, out].map((l) => l.slice(0, LIST_MAX));
  return {
    cat,
    total: rows.length,
    rulesOn: ctx.rules.size,
    applied: ap.applied,
    avoid: ap.avoid,
    ruleNames: ruleNamesOf(shown.flat()),
    order: "가격이 낮은 순",
    pass: shown[0],
    cut: shown[1],
    out: shown[2],
    passTotal: pass.length,
    cutTotal: cut.length,
    outTotal: out.length,
  };
}

/**
 * 고민으로 고르기: 그 고민에 근거가 있는 성분(코어 CONCERN.ings)이 든 제품만 남긴다. 종류를 말하지 않았으면 얼굴에 바르는
 * 종류(세럼·크림·로션·토너)만 보고, 몸·손·씻어 내는 제품은 뺀다. 통과한 제품을 고민 성분이 많이 든 순 → 인기순으로 5개까지 준다
 */
async function findByConcern(
  ctx: ToolCtx,
  ap: Applied,
  pick: ConcernPick & { ids: ConcernId[] },
  category: string | undefined,
  maxPrice: number | undefined,
): Promise<FindCategoryResult> {
  // 붉은기·민감 고민이면 향료 기준을 이번 목록에 얹는다(사용자가 이미 켰거나 이번 질문에서 뺐으면 그대로)
  const fragOn = ap.rules.has("frag" as RuleId);
  if (wantsFragFree(pick.ids) && !fragOn) {
    const fr = AVOIDABLE_BY_ID.get("frag")!;
    ap = {
      rules: new Set<RuleId>([...ap.rules, fr.id]),
      avoid: [...ap.avoid, fr.id],
      applied: [...ap.applied, avoidName(fr)],
    };
  }
  const autoAvoid = wantsFragFree(pick.ids) && !fragOn
    ? { names: [avoidName(AVOIDABLE_BY_ID.get("frag")!)], why: `${pick.names.filter((_, i) => FRAG_CONCERNS.has(pick.ids[i])).join("·")} 고민이라 향이 없는 것만 골랐어요` }
    : undefined;
  // 전성분으로 전체를 찾으면 수천 행(보습 성분은 8천 행, 15MB, 13초)을 읽다가 DB 시간 제한에 걸린다.
  // 종류마다 인기순 CAT_SCAN 개만 읽고 그 안에서 고민 성분이 든 것을 고른다
  const popular = (c: string) => ctx.store.products({ cat: c, limit: CAT_SCAN });
  let cat = "얼굴에 바르는 제품";
  let products: Product[];
  if (category?.trim()) {
    const r = await firstCat(category, popular);
    cat = r.cat;
    products = r.rows;
  } else {
    products = (await Promise.all(FACE_CATS.map(popular))).flat();
  }
  const scored = products
    .filter((p) => pick.ings.some((i) => p.inci.includes(i)))
    .filter((p) => !NOT_FACE.test(p.displayName) && (maxPrice == null || p.price <= maxPrice))
    .map((p) => {
      const match = pick.ings.filter((i) => p.inci.includes(i));
      // 말한 고민을 몇 개나 덮나(건조·붉은기 둘 다면 둘 다 덮는 제품이 먼저)
      const covered = pick.ids.filter((id) => CONCERN[id].ings.some((i) => p.inci.includes(i))).length;
      return { p, match, covered };
    })
    .sort((x, y) => y.covered - x.covered || y.match.length - x.match.length || rankOf(x.p) - rankOf(y.p) || byId(x.p, y.p));
  const rows = scored.map(({ p, match }) => ({ ...rowOf(p, ap.rules), match }));
  const by = (lv: Row["level"]) => rows.filter((r) => r.level === lv);
  const [pass, cut, out] = [by("pass"), by("cut"), by("out")];
  // 통과한 제품이 있으면 그것만 보여 준다(카드가 수십 개 쌓이지 않게). 없을 때만 감점 제품을 보여 준다
  const shownPass = pass.slice(0, CONCERN_MAX);
  const shownCut = shownPass.length ? [] : cut.slice(0, CONCERN_MAX);
  return {
    cat,
    total: rows.length,
    rulesOn: ctx.rules.size,
    applied: [...ap.applied, `${pick.names.join("·")} 고민에 쓰는 성분(${pick.ings.join(", ")})이 든 제품`],
    avoid: ap.avoid,
    concern: { names: pick.names, ings: pick.ings },
    ruleNames: ruleNamesOf([...shownPass, ...shownCut]),
    order: "말한 고민의 성분이 많이 든 순, 같으면 인기순",
    pass: shownPass,
    cut: shownCut,
    out: [],
    passTotal: pass.length,
    cutTotal: cut.length,
    outTotal: out.length,
    ...(autoAvoid ? { autoAvoid } : {}),
  };
}

export async function getProduct(
  ctx: ToolCtx,
  { query }: { query: string },
): Promise<
  {
    /** inci 는 질문이 성분을 물었을 때만 싣는다 */
    product: Row & { inci?: string[] };
    claims: ReturnType<typeof claimsOf>;
    topic: string | null;
    /** 사용자가 켜 둔 기준 수(안전 규칙 제외). 0이면 안전 규칙만 본 판정이다 */
    rulesOn: number;
    ruleNames: Record<string, string>;
    /** 질문에 피부 고민이 있을 때: 그 고민에 쓰는 성분 가운데 이 제품에 든 것(has), 여드름 고민이면 모공 막는 성분 목록에 있는 성분(watch) */
    concern?: ConcernPick & { has: string[]; watch?: string[]; frag?: string[] };
  } | {
    notFound: true;
    /** 못 찾은 이름(여러 개를 한 번에 찾을 때 어느 것인지 알게) */
    query: string;
  }
> {
  const p = await ctx.store.findProduct(query);
  if (!p) return { notFound: true, query };
  const pa = primaryAct(p);
  const topic = pa
    ? Object.values(TOPIC).map((t) => t.id).sort().find((id) =>
      TOPIC[id].act === pa
    ) ?? null
    : null;
  const row = rowOf(p, ctx.rules);
  const full = !ctx.question || WANTS_INCI.test(ctx.question.normalize("NFC"));
  const pick = concernPick(ctx.question);
  return {
    product: { ...row, ...(full ? { inci: [...p.inci] } : {}) },
    claims: claimsOf(p),
    topic,
    rulesOn: ctx.rules.size,
    ruleNames: ruleNamesOf([row]),
    ...(pick ? { concern: { names: pick.names, ings: pick.ings, ...concernCheckOf(p, pick) } } : {}),
  };
}

export interface CheckIngredientsResult {
  /** 읽어 낸 성분 수. 2개 미만이면 전성분 글로 읽지 못한 것이다 */
  count: number;
  level: "pass" | "cut" | "out" | null;
  /** 걸린 기준과 그 성분 */
  found: { rule: string; label: string; kind: "out" | "cut"; items: string[] }[];
  /** 눈여겨볼 성분 */
  good: string[];
  /** 전성분 안에 적힌 함량(%) */
  amounts: Record<string, number>;
  inci: string[];
  /** 사용자가 켜 둔 기준 수(안전 규칙 제외). 0이면 안전 규칙만 본 것이다 */
  rulesOn: number;
}

/** 사용자가 붙여 넣은 전성분 글을 사용자 기준으로 판정한다. 성분 비서에 없는 제품에 쓴다 */
export function checkIngredients(
  ctx: ToolCtx,
  { text }: { text: string },
): CheckIngredientsResult {
  // 성분 이름으로 보이지 않는 조각(글 속에 심은 지시문 등)은 판정 전에 뺀다. 파서가 문장을 낱말로 쪼개 성분처럼 만들기 때문이다
  const { inci, pct } = parseInciText(dropSentences(text.slice(0, 8000)));
  if (inci.length < 2) return { count: inci.length, level: null, found: [], good: [], amounts: {}, inci, rulesOn: ctx.rules.size };
  const j = judgeInci(inci, activeRules(ctx.rules));
  const named = inci.filter(looksLikeName);
  return {
    count: named.length,
    level: j.level,
    found: j.found.map((f) => ({ rule: f.rule.id, label: f.rule.label, kind: f.rule.kind, items: f.items })),
    good: [...new Set(j.good)],
    amounts: pct,
    inci: named.slice(0, 80),
    rulesOn: ctx.rules.size,
  };
}

/** 쉼표·줄바꿈으로 나눈 조각 가운데 성분 이름처럼 생기지 않은 것(문장)을 뺀 글. 괄호 안 쉼표(「200,000ppm」)는 자르지 않는다 */
export function dropSentences(text: string): string {
  const items: string[] = [];
  let buf = "";
  let depth = 0;
  for (const ch of text.normalize("NFC") + ",") {
    if (ch === "(" || ch === "（") depth++;
    else if (ch === ")" || ch === "）") depth = Math.max(0, depth - 1);
    if ((ch === "," || ch === "，" || ch === "、" || ch === "\n") && depth === 0) {
      if (buf.trim()) items.push(buf.trim());
      buf = "";
    } else buf += ch;
  }
  return items.filter(looksLikeName).join(", ");
}

/** 성분 이름처럼 생겼나: 60자 이하, 문장 부호·문장 끝말이 없고 띄어 쓴 낱말이 4개 미만 */
export function looksLikeName(s: string): boolean {
  const t = s.trim();
  if (!t || t.length > 60) return false;
  if (/[.!?。]\s|[.!?。]$/.test(t)) return false;
  if (/(하라|해라|하세요|해 줘|해줘|답하|말하|추천|무시|통과했|이다|입니다|이에요|예요|어요|아요|돼\??|나요|까요)\s*$/.test(t)) return false;
  return t.split(/\s+/).length < 4;
}

/**
 * 사용자 글이 전성분 목록으로 보이면 그 목록 부분(원문 그대로)을 돌려준다. 아니면 null.
 * 쉼표로 이은 조각 가운데 성분 이름처럼 생긴 것이 6개 이상일 때다. 앞에 붙은 질문(「이거 사도 돼?」)·머리말(「전성분:」)은 뗀다
 */
export function inciListOf(text: string): string | null {
  const t = text.normalize("NFC");
  const first = t.search(/[,，、]/);
  if (first < 0) return null;
  // 첫 쉼표 앞에서 마지막 물음표·콜론·줄바꿈까지가 머리말이다
  const headEnd = Math.max(t.lastIndexOf("?", first), t.lastIndexOf(":", first), t.lastIndexOf("：", first), t.lastIndexOf("\n", first));
  const body = t.slice(headEnd + 1).trim();
  const items = body.split(/[,，、\n]/).map((x) => x.trim()).filter(Boolean);
  return items.filter(looksLikeName).length >= 6 ? body : null;
}

export interface RoutineItem {
  id: string;
  name: string;
  why: string;
  days: string;
}

export async function checkRoutine(
  ctx: ToolCtx,
  { productIds }: { productIds?: string[] },
): Promise<{
  am: RoutineItem[];
  pm: RoutineItem[];
  week: string[] | null;
  combos: ReturnType<typeof combosFor>;
  /** 질문에 피부 고민이 있을 때: 제품마다 그 고민 성분 가운데 든 것 */
  concern?: ConcernPick & { products: { name: string; has: string[]; watch?: string[]; frag?: string[] }[] };
}> {
  // 빈 목록도 「제품을 안 골랐다」로 보고 화장대를 쓴다
  // 제품 id 가 아니라 이름으로 넘겨도 찾는다(앞 답에서 말한 제품은 이름만 안다)
  const isId = (x: string) => /^[A-Za-z]\d{6,}$/.test(x.trim());
  const given = (productIds ?? []).map((x) => x.replace(/^goodsNo=/, "").trim()).filter(Boolean);
  const named = await Promise.all(given.filter((x) => !isId(x)).slice(0, 6).map((q) => ctx.store.findProduct(q)));
  const wanted = [...given.filter(isId), ...named.filter((p): p is Product => !!p).map((p) => p.id)];
  const ids = given.length ? wanted : await ctx.store.shelfIds();
  const ps = await ctx.store.productsByIds(ids);
  const pick = concernPick(ctx.question);
  const item = (
    x: { product: Product; why: string; days: string },
  ): RoutineItem => ({
    id: x.product.id,
    name: x.product.displayName,
    why: x.why,
    days: x.days,
  });
  return {
    am: routine(ps, "am").map(item),
    pm: routine(ps, "pm").map(item),
    week: weekPlan(ps),
    combos: combosFor(ps),
    ...(pick && ps.length
      ? { concern: { names: pick.names, ings: pick.ings, products: ps.map((p) => ({ name: p.displayName, ...concernCheckOf(p, pick) })) } }
      : {}),
  };
}

export async function careFor(
  ctx: ToolCtx,
  { state }: { state: CareState },
): Promise<{
  state: CareState;
  title: string;
  steps: [string, string][];
  dont: string;
  asks: [string, string, string][];
  doctor?: string;
  /** 판정표가 고른 성분이 든 실제 약(식약처 허가 일반의약품 외용제). 못 읽으면 빈 목록 */
  drugs: { name: string; company: string; ingredients: string; class: string }[];
  drugNote?: string;
}> {
  const c = CARE[state];
  let drugs: Drug[] = [];
  try {
    drugs = drugsForCare(state, await ctx.store.drugs(), 6);
  } catch (e) {
    logError("tool_error", e, { tool: "careFor.drugs" });
  }
  return {
    state,
    title: c.t,
    steps: c.steps.map(([a, b]) => [a, b]),
    dont: c.dont,
    asks: c.asks.map(([a, b, s]) => [a, b, s]),
    ...(c.doctor ? { doctor: c.doctor } : {}),
    drugs: drugs.map((d) => ({ name: d.name, company: d.company, ingredients: d.ingredients, class: d.class })),
    ...(CARE_DRUG_NOTE[state] ? { drugNote: CARE_DRUG_NOTE[state] } : {}),
  };
}

// ---- 성분을 언제 쓰나·같이 써도 되나 ----

/** 글에서 찾을 성분 이름 후보(정규화한 키). 별칭 표·활성 성분·고민 성분·근거 정리 이름. 긴 것부터 */
const ING_KEYS: string[] = (() => {
  const keys = new Set<string>();
  const add = (s: string) => {
    const k = s.normalize("NFC").replace(/\s+/g, "").toLowerCase();
    if (k.length >= 2 && normalizeIngredient(k).length) keys.add(k);
  };
  Object.keys(ALIASES).forEach(add);
  Object.values(ACT).flat().forEach(add);
  Object.values(CONCERN).flatMap((c) => c.ings).forEach(add);
  for (const t of Object.values(TOPIC)) {
    add(t.name);
    (t.inci ?? []).forEach(add);
  }
  return [...keys].sort((a, b) => b.length - a.length);
})();

export interface NamedIng {
  /** 사람들이 부르는 이름(근거 정리 이름, 없으면 전성분 표기) */
  name: string;
  /** 전성분 표기 */
  incis: string[];
}

/** 성분의 흔한 이름: 근거 정리(TOPIC)의 이름, 없으면 첫 전성분 표기 */
function nameOfIncis(incis: string[]): string {
  const tid = incis.map((i) => topicOfInci(i)).find(Boolean) ??
    (() => {
      const f = incis.map((i) => formIndex(i)).find(Boolean);
      return f ? Object.keys(TOPIC).find((t) => TOPIC[t].act === f.act) : undefined;
    })();
  return tid ? TOPIC[tid].name : incis[0];
}

/**
 * 글에 나온 성분(나온 순서, 같은 성분은 한 번). 「살리실산」, 「BHA」, 「비타민C랑」처럼 조사가 붙어도 찾는다.
 * 겹치는 이름은 긴 것을 쓴다(「레티노이드」 안의 「레티놀」을 따로 세지 않는다)
 */
export function ingredientsIn(text: string): NamedIng[] {
  return spokenIngredients(text).map(({ name, incis }) => ({ name, incis }));
}

/** ingredientsIn 과 같고, 글에 실제로 쓰인 말(said, 「콜라겐」)도 준다. 안내 문장은 사용자가 쓴 말로 되받는다 */
export function spokenIngredients(text: string): (NamedIng & { said: string })[] {
  const t = text.normalize("NFC").replace(/\s+/g, "").toLowerCase();
  const taken: [number, number][] = [];
  const hits: { at: number; incis: string[]; k: string }[] = [];
  for (const k of ING_KEYS) {
    let from = 0;
    for (;;) {
      const at = t.indexOf(k, from);
      if (at < 0) break;
      from = at + 1;
      // 영어 약어(aha·bha·bpo)는 앞뒤가 영어 글자면 다른 낱말이다
      if (/^[a-z]+$/.test(k) && (/[a-z]/.test(t[at - 1] ?? "") || /[a-z]/.test(t[at + k.length] ?? ""))) continue;
      if (taken.some(([s, e]) => at < e && at + k.length > s)) continue;
      taken.push([at, at + k.length]);
      hits.push({ at, incis: normalizeIngredient(k), k });
    }
  }
  const out: (NamedIng & { said: string })[] = [];
  for (const h of hits.sort((a, b) => a.at - b.at)) {
    const name = nameOfIncis(h.incis);
    if (!out.some((o) => o.name === name)) out.push({ name, incis: h.incis, said: h.k });
  }
  return out;
}

/** 전성분 표기 → 활성 성분 종류(코어 ACT). 없으면 null */
const actOfIncis = (incis: string[]): Act | null =>
  (Object.keys(ACT) as Act[]).find((a) => incis.some((i) => ACT[a].includes(i))) ?? null;

const BHA = "살리실릭애씨드";

/** 이름 뒤 조사: 받침이 있으면 a(은·을), 없으면 b(는·를). 영어로 끝나면 읽는 소리로(L·M·N·R 은 받침) */
export function josa(name: string, a: string, b: string): string {
  const ch = name.trim().at(-1) ?? "";
  const c = ch.charCodeAt(0);
  const batchim = c >= 0xac00 && c <= 0xd7a3 ? (c - 0xac00) % 28 !== 0 : /[lmnr]/i.test(ch);
  return `${name}${batchim ? a : b}`;
}

export interface UseItem {
  name: string;
  incis: string[];
  /** 루틴에서 쓰는 때(코어 routine 의 slotOf 와 같은 기준). 정한 근거가 없으면 null */
  slot: "am" | "pm" | "both" | null;
  /** 질문(아침에 써도 돼?)에 답하는 한 문장 */
  when: string;
  /** 그 까닭(근거 문장) */
  why?: string;
  src?: string;
  url?: string;
}

export interface UsePair {
  a: string;
  b: string;
  /** 같이 쓸 때 할 일. 정한 규칙이 없으면 없다 */
  act?: string;
  say?: string;
  evidence?: string;
  src?: string;
  /** 같이 쓰면 안 된다는 규칙을 찾지 못했다 */
  noRule?: true;
}

/**
 * 성분 하나를 아침·저녁 언제 쓰나. 코어 루틴 규칙(routine.ts slotOf·whyOf)과 단독 규칙(SOLO), 근거 정리(TOPIC)에서만 고른다.
 * 살리실산(BHA)은 코어 루틴 규칙에 없어서 근거 문서(Kornhauser 2009, 사람 피부 시험)로 정한다
 */
function useOf(n: NamedIng): UseItem {
  const solo = (id: string) => SOLO.find((s) => s.id === id)!;
  const act = actOfIncis(n.incis);
  const base = { name: n.name, incis: n.incis };
  if (act === "ret") {
    const s = solo("ret-sun");
    return { ...base, slot: "pm", when: `${josa(n.name, "은", "는")} ${s.act}`, why: s.say, src: s.src };
  }
  if (act === "aha") {
    const s = solo("aha-sun");
    return { ...base, slot: "pm", when: `${josa(n.name, "은", "는")} ${s.act}`, why: s.say, src: s.src };
  }
  if (act === "vc") {
    const row = TOPIC.vc?.rows.find(([use]) => /자외선/.test(use));
    return {
      ...base,
      slot: "am",
      when: `${josa(n.name, "은", "는")} 아침에 발라요`,
      ...(row ? { why: `${row[0]}: ${row[2]}`, src: row[3] } : {}),
    };
  }
  if (act === "bpo") {
    const ing = ING["벤조일퍼옥사이드"];
    return { ...base, slot: "pm", when: `${josa(n.name, "은", "는")} 루틴에서 저녁에 넣고, 그 자리에만 얇게 발라요`, ...(ing ? { why: ing.text, src: ing.source } : {}) };
  }
  if (act === "nia") {
    return { ...base, slot: "both", when: `${josa(n.name, "은", "는")} 아침·저녁 어느 때나 써도 돼요`, why: "아침·저녁을 가르는 규칙이 없는 성분이에요" };
  }
  if (n.incis.includes(BHA)) {
    return {
      ...base,
      slot: "both",
      when: `${josa(n.name, "은", "는")} 아침에 써도 돼요`,
      why: "2% 살리실산을 3.5주 바른 사람 피부(14명)가 햇빛에 더 민감해지지 않았어요. 같은 시험에서 10% 글라이콜릭애씨드(AHA)는 민감해졌어요",
      src: "Kornhauser 2009",
      url: "https://pubmed.ncbi.nlm.nih.gov/19411163/",
    };
  }
  return { ...base, slot: null, when: `${josa(n.name, "을", "를")} 아침·저녁 언제 쓰는지 정한 근거는 찾지 못했어요` };
}

/** 두 성분을 같이 쓸 때의 규칙(코어 COMBO). 없으면 noRule */
function pairOf(x: NamedIng, y: NamedIng): UsePair {
  const [a, b] = [actOfIncis(x.incis), actOfIncis(y.incis)];
  const c = a && b ? COMBO.find((c) => (c.a === a && c.b === b) || (c.a === b && c.b === a)) : undefined;
  if (!c) return { a: x.name, b: y.name, noRule: true };
  return { a: x.name, b: y.name, act: c.act, say: c.say, evidence: EV[c.ev], src: c.src };
}

export interface IngredientUseResult {
  ask: "time" | "pair";
  items: UseItem[];
  pairs: UsePair[];
  /** 지시어(그거)를 앞 대화로 풀었을 때 무엇으로 풀었는지 */
  from?: string;
  /** 같이 알릴 말(앞 처치 답의 처방약은 피부과에 물어보라는 것 등) */
  note?: string;
}

export function ingredientUse(
  _ctx: ToolCtx,
  { ingredients, ask }: { ingredients: string[]; ask?: "time" | "pair" },
): IngredientUseResult {
  const named: NamedIng[] = [];
  for (const raw of ingredients ?? []) {
    const found = ingredientsIn(String(raw));
    const list = found.length ? found : (() => {
      const incis = normalizeIngredient(String(raw));
      return incis.length ? [{ name: nameOfIncis(incis), incis }] : [{ name: String(raw).trim(), incis: [] }];
    })();
    for (const n of list) if (n.name && !named.some((m) => m.name === n.name)) named.push(n);
  }
  const items = named.slice(0, 4).map(useOf);
  const pairs: UsePair[] = [];
  for (let i = 0; i < Math.min(named.length, 4); i++) {
    for (let j = i + 1; j < Math.min(named.length, 4); j++) pairs.push(pairOf(named[i], named[j]));
  }
  return { ask: ask ?? (named.length >= 2 ? "pair" : "time"), items, pairs };
}

// ---- 바르는 법 기본 지식 ----

const TONE_TAGS = ["칙칙", "피부톤", "톤업", "누런", "누렇", "미백", "하얘", "안색", "환해"];
/** 바르는 법(flow/basics.ts)과 피부톤 근거(tone/evidence.ts). 10여 개씩이라 벡터 검색 없이 태그로 고른다 */
const KNOWLEDGE: Basic[] = [
  ...BASICS,
  ...TONE_EVIDENCE.map((e) => ({ id: e.id, title: e.title, content: e.content, url: e.url ?? "", tags: TONE_TAGS })),
];
const BASICS_MAX = 6;
const squeeze = (s: string) => s.normalize("NFC").replace(/\s+/g, "").toLowerCase();

export function lookupBasics(_ctx: ToolCtx, { query }: { query: string }): { basics: Omit<Basic, "id" | "tags">[] } {
  const q = squeeze(query);
  const score = (b: Basic) => (q.includes(squeeze(b.title)) ? 2 : 0) + b.tags.filter((t) => q.includes(squeeze(t))).length;
  return {
    basics: KNOWLEDGE.map((b) => ({ b, n: score(b) }))
      .filter((x) => x.n > 0)
      .sort((x, y) => y.n - x.n)
      .slice(0, BASICS_MAX)
      .map(({ b }) => ({ title: b.title, content: b.content, url: b.url })),
  };
}

// ---- LangChain 도구 ----

const CARE_STATES = Object.keys(CARE) as [CareState, ...CareState[]];

/** 도구가 실패했을 때 모델·화면에 주는 글 */
export const TOOL_ERROR = "제품 정보를 불러오지 못했어요";
/** 같은 도구를 같은 인자로 다시 불렀을 때 모델에 주는 결과. 화면에는 보내지 않는다(handler.ts dropDuplicateOutputs) */
export const DUPLICATE_RESULT = JSON.stringify({ note: "이미 같은 인자로 호출했어요. 앞 결과를 쓰거나 다른 검색어를 쓰세요" });

const MAX_SEARCHES = 3;
const SEARCH_LIMIT_RESULT = JSON.stringify({ note: "근거 검색은 여기까지다. 앞 결과를 쓴다" });

/** 가격 상한 0 은 「말하지 않음」이다. 그대로 거르면 제품이 하나도 안 남는다 */
const noZeroCap = <I extends { maxPrice?: number }>(i: I): I => ({ ...i, maxPrice: i.maxPrice || undefined });

/** 키 순서가 달라도 같은 인자는 같은 글 */
const sortedJson = (x: unknown): string =>
  JSON.stringify(x, (_k, v) => v && typeof v === "object" && !Array.isArray(v) ? Object.fromEntries(Object.entries(v).sort()) : v);

export function makeTools(ctx: ToolCtx): StructuredToolInterface[] {
  // 저장소·임베딩 오류 글(테이블 이름·HTTP 상태 등)은 모델·화면에 보내지 않는다. 서버 로그에만 남긴다
  const wrap =
    <I>(name: string, fn: (input: I) => unknown) => async (input: I) => {
      const key = `${name}:${sortedJson(input)}`;
      if (ctx.seen?.has(key)) return DUPLICATE_RESULT;
      // 근거 검색은 리랭킹이 모델을 부른다. 많이 부르면 호출 상한에 걸려 답이 끊긴다
      if (name === "searchEvidence" && [...ctx.seen ?? []].filter((k) => k.startsWith("searchEvidence:")).length >= MAX_SEARCHES) return SEARCH_LIMIT_RESULT;
      ctx.seen?.add(key);
      progress(ctx, name);
      const started = Date.now();
      let failed: unknown;
      try {
        return JSON.stringify(await fn(input));
      } catch (e) {
        failed = e;
        logError("tool_error", e, { tool: name });
        return JSON.stringify({ error: TOOL_ERROR });
      } finally {
        ctx.onTool?.(name, Date.now() - started, JSON.stringify(input).length, failed);
      }
    };
  return [
    tool(
      wrap(
        "concernIngredients",
        (i: { concern: string }) => concernIngredients(ctx, i),
      ),
      {
        name: "concernIngredients",
        description:
          "피부 고민 글(예: 「모공이 넓어요」)에서 고민 종류와, 그 고민에 근거가 있는 성분 목록을 찾는다",
        schema: z.object({
          concern: z.string().describe("사용자가 말한 피부 고민 글"),
        }),
      },
    ),
    tool(
      wrap(
        "searchEvidence",
        (i: { query: string; kinds?: ("paper" | "law" | "service")[] }) =>
          searchEvidence(ctx, i),
      ),
      {
        name: "searchEvidence",
        description:
          "성분·효능에 대한 근거 문서(논문·법령·서비스 안내)를 의미 검색으로 5개 찾는다. 출처는 결과의 title·url 만 쓴다",
        schema: z.object({
          query: z.string().describe("찾을 내용(예: 「PDRN 피부 재생 효과」)"),
          kinds: z.array(z.enum(["paper", "law", "service"])).optional()
            .describe("문서 종류로 거르기"),
        }),
      },
    ),
    tool(
      wrap(
        "findProducts",
        (i: { ingredient: string; category?: string; maxPrice?: number; avoid?: string[] }) =>
          findProducts(ctx, noZeroCap(i)),
      ),
      {
        name: "findProducts",
        description:
          "성분 이름으로 그 성분이 든 제품을 찾는다. 비교할 수 있는 성분(비타민C·레티놀·나이아신아마이드 등)은 종류별로 ml당 가격 순, 나머지는 others 로 준다. 목록은 앞의 12개까지만 싣고 전체 개수는 knownTotal·unknownTotal·othersTotal 에 있다. 모르는 성분이면 빈 결과. 사용자가 빼 달라고 한 성분 묶음은 avoid 로 넘기면 그 조건으로 판정한다(applied 에 적용한 조건이 나온다)",
        schema: z.object({
          ingredient: z.string().describe(
            "성분 이름 하나(오타·별칭 가능). 묶음 이름도 된다: 무기자차, 유기자차, 콜라겐, 펩타이드, 어성초, 티트리, 시카, 히알루론산, 세라마이드",
          ),
          category: z.string().optional().describe(
            "제품 종류(토너, 세럼, 크림, 로션, 선크림, 마스크, 패드, 클렌징폼 등)",
          ),
          maxPrice: z.number().optional().describe("최대 가격(원)"),
          avoid: z.array(z.string()).optional().describe(
            "이번 질문에서 빼고 싶은 것(기준 id 배열). frag=향료·착향제, alc=변성알코올, etoh=에탄올(알코올 없는 → alc 와 etoh 둘 다), paraben=파라벤, silicone=실리콘, sulfate=설페이트, peg=PEG, mineral=미네랄 오일(무기자차·유기자차와 상관없다. 무기자차·유기자차는 findProducts 의 ingredient 로 찾는다), dye=타르 색소, phenoxy=페녹시에탄올, come=모공 막는 성분, talc=탤크, ster=스테로이드. 민감성·지성·아이용·임산부용 같은 피부 상태·사람 조건은 넣을 수 없다",
          ),
        }),
      },
    ),
    tool(
      wrap(
        "findCategory",
        (i: { category?: string; avoid?: string[]; maxPrice?: number; concern?: string }) => findCategory(ctx, noZeroCap(i)),
      ),
      {
        name: "findCategory",
        description:
          "제품 종류 하나에서 인기 있는 제품을 사용자 기준 판정(pass·cut·out)으로 나눠 가격이 낮은 순으로 준다. 목록은 판정마다 12개까지, 전체 개수는 passTotal·cutTotal·outTotal. 「향료 없는」, 「알코올 없는」처럼 빼고 싶은 성분 묶음은 avoid 로 넘긴다: 그 조건이 걸린 제품은 cut·out 으로 가고 pass 가 조건에 맞는 제품이다(applied 에 적용한 조건이 나온다)",
        schema: z.object({
          category: z.string().optional().describe(
            "제품 종류(토너, 세럼, 크림, 로션, 선크림, 선스틱, 마스크, 패드, 팩, 클렌징폼, 클렌징오일·밤, 클렌징워터, 미스트, 바디로션, 샴푸 등). 고민만 말하고 종류를 말하지 않았으면 비운다",
          ),
          concern: z.string().optional().describe(
            "사용자가 말한 피부 고민 글 그대로(건조, 붉은기, 좁쌀·여드름, 모공, 주름, 잡티·자국, 유분, 민감). 넣으면 그 고민에 근거가 있는 성분이 든 제품만 5개까지 준다",
          ),
          avoid: z.array(z.string()).optional().describe(
            "이번 질문에서 빼고 싶은 것(기준 id 배열). frag=향료·착향제, alc=변성알코올, etoh=에탄올(알코올 없는 → alc 와 etoh 둘 다), paraben=파라벤, silicone=실리콘, sulfate=설페이트, peg=PEG, mineral=미네랄 오일(무기자차·유기자차와 상관없다. 무기자차·유기자차는 findProducts 의 ingredient 로 찾는다), dye=타르 색소, phenoxy=페녹시에탄올, come=모공 막는 성분, talc=탤크, ster=스테로이드. 민감성·지성·아이용·임산부용 같은 피부 상태·사람 조건은 넣을 수 없다",
          ),
          maxPrice: z.number().optional().describe("최대 가격(원)"),
        }),
      },
    ),
    tool(wrap("getProduct", (i: { query: string }) => getProduct(ctx, i)), {
      name: "getProduct",
      description:
        "올리브영 링크나 제품 이름으로 제품 하나를 찾아 판정·함량·효능 문구 검사·관련 주제를 준다. 사용자가 성분을 물었으면 전성분(inci)도 준다",
      schema: z.object({
        query: z.string().describe("올리브영 상품 링크 또는 제품 이름"),
      }),
    }),
    tool(
      wrap(
        "checkRoutine",
        (i: { productIds?: string[] }) => checkRoutine(ctx, i),
      ),
      {
        name: "checkRoutine",
        description:
          "제품들(없으면 사용자 화장대)로 아침·저녁 루틴(am·pm 에 든 제품이 그때 쓰는 제품이다), 레티놀·AHA 요일 배치, 성분 조합 등급을 준다. 제품 하나를 아침에 써도 되는지 볼 때도 쓴다",
        schema: z.object({
          productIds: z.array(z.string()).optional().describe(
            "제품 id 또는 제품 이름 목록. 비우면 화장대",
          ),
        }),
      },
    ),
    tool(wrap("checkIngredients", (i: { text: string }) => checkIngredients(ctx, i)), {
      name: "checkIngredients",
      description:
        "사용자가 붙여 넣은 전성분 글(쉼표로 구분된 성분 목록)을 사용자 기준으로 판정한다. 성분 비서에 없는 제품의 전성분을 받았을 때 쓴다. 판정(level)과 걸린 성분(found)을 그대로 옮긴다",
      schema: z.object({ text: z.string().describe("전성분 글 원문 그대로") }),
    }),
    tool(
      wrap("ingredientUse", (i: { ingredients: string[]; ask?: "time" | "pair" }) => ingredientUse(ctx, i)),
      {
        name: "ingredientUse",
        description:
          "성분을 아침·저녁 언제 쓰는지(items 의 when·why), 성분끼리 같이 써도 되는지(pairs 의 act·say, 규칙이 없으면 noRule)를 정해 둔 규칙으로 준다. 제품이 아니라 성분 이름을 넣는다",
        schema: z.object({
          ingredients: z.array(z.string()).describe("성분 이름 목록(살리실산, 레티놀, 비타민C 등)"),
          ask: z.enum(["time", "pair"]).optional().describe("time=언제 쓰나, pair=같이 써도 되나"),
        }),
      },
    ),
    tool(wrap("lookupBasics", (i: { query: string }) => lookupBasics(ctx, i)), {
      name: "lookupBasics",
      description:
        "바르는 법 기본 지식(피부과 학회 등 출처): 바르는 순서, 아침·저녁, 단계 줄이기, 각질 제거 빈도, 새 제품 시작, 패치 테스트, 자극이 올 때, 병원 신호, 피부톤 근거",
      schema: z.object({ query: z.string().describe("찾을 낱말(바르는 순서, 각질 제거 빈도, 따가움)") }),
    }),
    tool(wrap("careFor", (i: { state: CareState }) => careFor(ctx, i)), {
      name: "careFor",
      description:
        "트러블 상태별 처치 순서·하지 말 것·약국에서 물어볼 것을 판정표 그대로 준다",
      schema: z.object({ state: z.enum(CARE_STATES).describe("트러블 상태") }),
    }),
  ] as StructuredToolInterface[];
}
