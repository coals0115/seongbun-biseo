// 에이전트 도구. 판정·함량·가성비 순서·루틴·조합은 전부 코어 함수가 내고, 도구는 그 결과를 JSON 으로 옮긴다
import { tool } from "@langchain/core/tools";
import type { StructuredToolInterface } from "@langchain/core/tools";
import { z } from "zod";
import {
  amountText,
  CARE,
  CARE_DRUG_NOTE,
  drugsForCare,
  claimsOf,
  combosFor,
  compareValue,
  CONCERN,
  concernsFromText,
  formIndex,
  formOf,
  activeRules,
  judge,
  judgeInci,
  normalizeIngredient,
  parseInciText,
  primaryAct,
  productsWith,
  rangeOf,
  routine,
  TOPIC,
  weekPlan,
} from "../_shared/core/mod.ts";
import type {
  CareState,
  ConcernId,
  Drug,
  Product,
  RuleId,
  ValueRow,
} from "../_shared/core/mod.ts";
import type { Store } from "./lib/store.ts";
import { byId } from "./lib/store.ts";
import type { Embedder } from "./lib/embed.ts";
import { logError } from "./lib/log.ts";

export interface ToolCtx {
  store: Store;
  embed: Embedder;
  rules: ReadonlySet<RuleId>;
  writer?: (chunk: unknown) => void;
}

export interface Row {
  id: string;
  name: string;
  brand: string;
  price: number;
  ml: number | null;
  perMl: number | null;
  /** 주 성분 함량 글(「20%」, 「기능성(…)」, 「함량 모름」). 비교할 활성 성분이 없는 제품은 null */
  amount: string | null;
  outOfRange: boolean;
  level: "pass" | "cut" | "out";
  /** 걸린 규칙 id(SAFETY 포함) */
  found: string[];
  url: string;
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

// ---- 순수 함수 ----

export function concernIngredients(
  _ctx: ToolCtx,
  { concern }: { concern: string },
): { concerns: ConcernId[]; ingredients: string[] } {
  const concerns = concernsFromText(concern).map((c) => c.id);
  const ingredients = [...new Set(concerns.flatMap((id) => CONCERN[id].ings))];
  return { concerns, ingredients };
}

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
  const [vec] = await ctx.embed([query], "query");
  const hits = await ctx.store.searchDocs(
    vec,
    5,
    kinds?.length ? kinds : undefined,
  );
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
  incis: string[];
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
  { ingredient, category, maxPrice }: {
    ingredient: string;
    category?: string;
    maxPrice?: number;
  },
): Promise<FindProductsResult> {
  const incis = normalizeIngredient(ingredient);
  if (!incis.length) return { incis: [], groups: [], others: [], othersTotal: 0 };
  const products = await ctx.store.productsWithInci(incis, category);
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
        on: ctx.rules,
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
    ? productsWith(products, rest).sort((x, y) => rankOf(x) - rankOf(y)).map((p) => rowOf(p, ctx.rules)).filter(priceOk)
      .sort((x, y) => LEVEL_ORD[x.level] - LEVEL_ORD[y.level])
    : [];
  // 함량을 아는 제품이 많은 종류부터
  groups.sort((x, y) => y.knownTotal - x.knownTotal || y.unknownTotal - x.unknownTotal);
  return { incis, groups: groups.slice(0, 6), others: others.slice(0, LIST_MAX), othersTotal: others.length };
}

/** 사용자가 말하는 종류 이름 → 제품 종류 */
const CAT_ALIAS: Record<string, string> = {
  "스킨": "토너",
  "에센스": "세럼",
  "앰플": "세럼",
  "수분크림": "크림",
  "썬크림": "선크림",
  "선블록": "선크림",
  "자외선차단제": "선크림",
  "마스크팩": "마스크",
  "시트팩": "마스크",
  "토너패드": "패드",
  "클렌저": "클렌징폼",
  "클렌징": "클렌징폼",
  "폼클렌징": "클렌징폼",
  "클렌징오일": "클렌징오일·밤",
  "클렌징밤": "클렌징오일·밤",
  "오일": "페이스오일",
  "바디크림": "바디로션",
  "쿠션": "베이스메이크업",
  "파운데이션": "베이스메이크업",
  "립밤": "립",
  "틴트": "립",
};

/** findCategory 가 판정하는 제품 수(인기순) */
export const CAT_SCAN = 120;

export async function findCategory(
  ctx: ToolCtx,
  { category }: { category: string },
): Promise<{ cat: string; total: number; pass: Row[]; cut: Row[]; out: Row[]; passTotal: number; cutTotal: number; outTotal: number }> {
  // 사람들이 쓰는 종류 이름을 제품 종류로 맞춘다
  const cat = CAT_ALIAS[category.replace(/\s+/g, "")] ?? category.trim();
  category = cat;
  // 그 종류에서 인기 있는 제품 CAT_SCAN 개만 판정한다
  const rows = (await ctx.store.products({ cat: category, limit: CAT_SCAN }))
    .map((p) => rowOf(p, ctx.rules))
    .sort((x, y) => x.price - y.price || byId(x, y));
  const by = (lv: Row["level"]) => rows.filter((r) => r.level === lv);
  return {
    cat: category,
    total: rows.length,
    pass: by("pass").slice(0, LIST_MAX),
    cut: by("cut").slice(0, LIST_MAX),
    out: by("out").slice(0, LIST_MAX),
    passTotal: by("pass").length,
    cutTotal: by("cut").length,
    outTotal: by("out").length,
  };
}

export async function getProduct(
  ctx: ToolCtx,
  { query }: { query: string },
): Promise<
  {
    product: Row & { inci: string[] };
    claims: ReturnType<typeof claimsOf>;
    topic: string | null;
  } | {
    notFound: true;
  }
> {
  const p = await ctx.store.findProduct(query);
  if (!p) return { notFound: true };
  const pa = primaryAct(p);
  const topic = pa
    ? Object.values(TOPIC).map((t) => t.id).sort().find((id) =>
      TOPIC[id].act === pa
    ) ?? null
    : null;
  return {
    product: { ...rowOf(p, ctx.rules), inci: [...p.inci] },
    claims: claimsOf(p),
    topic,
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
  const { inci, pct } = parseInciText(text.slice(0, 8000));
  if (inci.length < 2) return { count: inci.length, level: null, found: [], good: [], amounts: {}, inci, rulesOn: ctx.rules.size };
  const j = judgeInci(inci, activeRules(ctx.rules));
  return {
    count: inci.length,
    level: j.level,
    found: j.found.map((f) => ({ rule: f.rule.id, label: f.rule.label, kind: f.rule.kind, items: f.items })),
    good: [...new Set(j.good)],
    amounts: pct,
    inci: inci.slice(0, 80),
    rulesOn: ctx.rules.size,
  };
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
}> {
  // 빈 목록도 「제품을 안 골랐다」로 보고 화장대를 쓴다
  const ids = productIds?.length ? productIds : await ctx.store.shelfIds();
  const ps = await ctx.store.productsByIds(ids);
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

// ---- LangChain 도구 ----

const CARE_STATES = Object.keys(CARE) as [CareState, ...CareState[]];

/** 도구가 실패했을 때 모델·화면에 주는 글 */
export const TOOL_ERROR = "데이터를 불러오지 못했어요";

export function makeTools(ctx: ToolCtx): StructuredToolInterface[] {
  // 저장소·임베딩 오류 글(테이블 이름·HTTP 상태 등)은 모델·화면에 보내지 않는다. 서버 로그에만 남긴다
  const wrap =
    <I>(name: string, fn: (input: I) => unknown) => async (input: I) => {
      progress(ctx, name);
      try {
        return JSON.stringify(await fn(input));
      } catch (e) {
        logError("tool_error", e, { tool: name });
        return JSON.stringify({ error: TOOL_ERROR });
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
        (i: { ingredient: string; category?: string; maxPrice?: number }) =>
          findProducts(ctx, i),
      ),
      {
        name: "findProducts",
        description:
          "성분 이름으로 그 성분이 든 제품을 찾는다. 비교할 수 있는 성분(비타민C·레티놀·나이아신아마이드 등)은 종류별로 ml당 가격 순, 나머지는 others 로 준다. 목록은 앞의 12개까지만 싣고 전체 개수는 knownTotal·unknownTotal·othersTotal 에 있다. 모르는 성분이면 빈 결과",
        schema: z.object({
          ingredient: z.string().describe("성분 이름(오타·별칭 가능)"),
          category: z.string().optional().describe(
            "제품 종류(토너, 세럼, 크림, 로션, 선크림, 마스크, 패드, 클렌징폼 등)",
          ),
          maxPrice: z.number().optional().describe("최대 가격(원)"),
        }),
      },
    ),
    tool(
      wrap("findCategory", (i: { category: string }) => findCategory(ctx, i)),
      {
        name: "findCategory",
        description:
          "제품 종류 하나에서 인기 있는 제품을 사용자 기준 판정(pass·cut·out)으로 나눠 가격 순으로 준다. 목록은 판정마다 12개까지, 전체 개수는 passTotal·cutTotal·outTotal",
        schema: z.object({
          category: z.string().describe("제품 종류(토너, 세럼, 크림, 로션, 선크림, 선스틱, 마스크, 패드, 팩, 클렌징폼, 클렌징오일·밤, 클렌징워터, 미스트, 바디로션, 샴푸 등)"),
        }),
      },
    ),
    tool(wrap("getProduct", (i: { query: string }) => getProduct(ctx, i)), {
      name: "getProduct",
      description:
        "올리브영 링크나 제품 이름으로 제품 하나를 찾아 판정·함량·전성분·효능 문구 검사·관련 주제를 준다",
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
          "제품들(없으면 사용자 화장대)로 아침·저녁 루틴, 레티놀·AHA 요일 배치, 성분 조합 등급을 준다",
        schema: z.object({
          productIds: z.array(z.string()).optional().describe(
            "제품 id 목록. 비우면 화장대",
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
    tool(wrap("careFor", (i: { state: CareState }) => careFor(ctx, i)), {
      name: "careFor",
      description:
        "트러블 상태별 처치 순서·하지 말 것·약국에서 물어볼 것을 판정표 그대로 준다",
      schema: z.object({ state: z.enum(CARE_STATES).describe("트러블 상태") }),
    }),
  ] as StructuredToolInterface[];
}
