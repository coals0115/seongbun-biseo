/**
 * 식약처 의약품 제품 허가정보 API 응답 -> drugs 행.
 *
 * 출처(공식 페이지): https://www.data.go.kr/data/15095677/openapi.do
 *  - 기본 주소 https://apis.data.go.kr/1471000/DrugPrdtPrmsnInfoService08
 *  - 목록 오퍼레이션 getDrugPrdtPrmsnInq08 (영문 페이지에 표기)
 *  - 요청: serviceKey(필수), pageNo, numOfRows, type=json, item_name, entp_name, spclty_pblc(전문/일반 구분) ...
 *  - 응답: header / body 두 항목만 문서에 있다.
 * 확인(2026-11-30 실제 응답): 아래 FIELD 이름은 상세정보 오퍼레이션 getDrugPrdtPrmsnDtlInq08 응답에 모두 있다.
 * 목록 오퍼레이션에는 ETC_OTC_CODE·CHART·MAIN_ITEM_INGR·EE_DOC_DATA 가 없다.
 *
 * TODO(의약외품·의료기기): 이 API 는 의약품만 준다. 의료기기(창상피복재 등)는 별도 데이터
 *  「의료기기 품목허가 정보」https://www.data.go.kr/data/15057456/openapi.do
 *  (MdlpPrdlstPrmisnInfoService05/getMdlpPrdlstPrmisnList04)로 보인다. 의약외품 데이터셋은
 *  찾지 못했다. 그래서 class 는 지금 「일반의약품」만 나온다.
 */
export type DrugClass = "일반의약품" | "의약외품" | "의료기기";

export interface DrugRow {
  id: string;
  name: string;
  company: string;
  ingredients: string;
  efficacy: string;
  class: DrugClass;
  updated_at: string;
}

type Item = Record<string, unknown>;

export const FIELD = {
  id: "ITEM_SEQ",
  name: "ITEM_NAME",
  company: "ENTP_NAME",
  etcOtc: "ETC_OTC_CODE",
  form: "CHART",
  ingredients: "MAIN_ITEM_INGR",
  efficacy: "EE_DOC_DATA",
} as const;

const str = (v: unknown): string => (typeof v === "string" ? v : v == null ? "" : String(v));

/** 응답에서 품목 배열을 꺼낸다. 오류 응답(resultCode 가 00 이 아님)은 던진다. */
export function extractItems(resp: unknown): Item[] {
  const r = resp as { header?: { resultCode?: string; resultMsg?: string }; body?: { items?: unknown } };
  const code = r?.header?.resultCode;
  if (code !== undefined && code !== "00") {
    throw new Error(`식약처 API 오류 ${code}: ${r?.header?.resultMsg ?? ""}`);
  }
  const items = r?.body?.items;
  if (Array.isArray(items)) return items as Item[];
  if (items && typeof items === "object") {
    const inner = (items as { item?: unknown }).item;
    if (Array.isArray(inner)) return inner as Item[];
    if (inner && typeof inner === "object") return [inner as Item];
  }
  return [];
}

/**
 * 글에서 키를 가린다. 날것, encodeURIComponent, URLSearchParams(폼 인코딩) 세 모양을 다 본다.
 * data.go.kr 일반 인증키(Decoding)에는 `+ / =` 가 들어 있어, 요청 주소에는 인코딩된 모양으로 나간다.
 */
export function maskKey(text: string, key: string): string {
  if (!key) return text;
  const forms = new Set([key, encodeURIComponent(key), new URLSearchParams({ k: key }).toString().slice(2)]);
  let out = text;
  for (const f of [...forms].sort((a, b) => b.length - a.length)) out = out.split(f).join("***");
  return out;
}

/** 응답 본문을 JSON 으로 읽는다. 아니면(키 오류 때 data.go.kr 는 XML 을 준다) 앞 200자를 키를 가린 채 보인다. */
export function parseApiBody(text: string, key: string): unknown {
  try {
    return JSON.parse(text);
  } catch {
    const head = maskKey(text, key).slice(0, 200);
    throw new Error(`식약처 API 가 JSON 이 아닌 응답을 줬다(키 오류면 XML 이 온다). 앞 200자: ${head}`);
  }
}

/**
 * 쪽을 차례로 받는다. 빈 쪽이나 덜 찬 쪽이 오면 멈춘다.
 * maxPages 번째 쪽까지 꽉 차 있으면 hitMaxPages = true(뒤에 더 있을 수 있다).
 */
export async function fetchAllPages(
  get: (pageNo: number) => Promise<unknown>,
  pageSize: number,
  maxPages: number,
): Promise<{ items: Item[]; hitMaxPages: boolean }> {
  const items: Item[] = [];
  for (let p = 1; p <= maxPages; p++) {
    const got = extractItems(await get(p));
    items.push(...got);
    if (got.length < pageSize) return { items, hitMaxPages: false };
  }
  return { items, hitMaxPages: true };
}

/**
 * XML 조각에서 글만 남긴다. 식약처 문서(EE_DOC_DATA 등)는 본문을 `<ARTICLE title="1. 여드름" />` 처럼
 * title 속성에 넣기도 해서, 태그를 지우기 전에 title 값을 글로 꺼낸다(맨 위 DOC 제목 「효능효과」는 뺀다).
 */
export function stripTags(s: string): string {
  return s
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, " $1 ")
    .replace(/<DOC\b[^>]*>/gi, " ")
    .replace(/<[^>]*\btitle="([^"]*)"[^>]*>/gi, (_, t: string) => (/^\s*(효능효과|용법용량)?\s*$/.test(t) ? " " : ` ${t} `))
    .replace(/<[^>]*>/g, " ")
    .replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&amp;/g, "&")
    .replace(/\s+/g, " ").trim();
}

/** 상세정보 오퍼레이션. 목록(getDrugPrdtPrmsnInq08)에는 효능·성상·주성분·전문/일반 구분이 없다(2026-11-30 실제 응답) */
export const DETAIL_OP = "getDrugPrdtPrmsnDtlInq08";
/** 외용제를 찾는 제품명 검색어. 상세정보는 전체 의약품을 주므로 이름으로 좁혀 받는다 */
export const TOPICAL_NAME_QUERIES = ["연고", "겔", "젤", "크림", "로션", "패치", "외용"];
/**
 * 성분 이름 검색어. 국내 제품명은 괄호에 주성분을 적어서(「벤작에이씨겔2.5%(과산화벤조일)」) 이름 검색으로 찾힌다.
 * 제형 검색만으로는 빠지는 제품이 있었다(「겔」 검색 400건에 벤작에이씨겔이 없음, 2026-11-30 실측)
 */
export const INGREDIENT_NAME_QUERIES = [
  "과산화벤조일", "살리실산", "아젤라", "아크네", "노스카나", "헤파린", "알란토인", "양파", "덱스판테놀", "판테놀",
  "센텔라", "마데카", "퓨시드산", "바시트라신", "포비돈",
];

const TOPICAL = /연고|겔|젤|크림|로션|패치|외용|도포|스프레이|액$/;
/** 먹거나 주사하는 제형. 괄호 앞 제품 이름만 본다(괄호 속 「정량추출물」의 「정」에 걸리지 않게) */
const SYSTEMIC = /캡슐|정$|시럽|현탁|주사|과립|산$/;
const EFFICACY = /여드름|흉터|켈로이드|상처|창상|찰과상|화상/;
/** 「외상(상처)성 염증」처럼 근육·관절 진통제 효능에 상처가 섞인 경우를 뺀다 */
const PAIN = /관절|근육|류마티스|요통|타박|삠/;

/** `[M000000]양파추출물` 앞의 코드 꼬리표를 뗀다. 여러 성분은 쉼표로 잇는다. */
function cleanIngredients(s: string): string {
  return s.split(/[|;]/).map((p) => p.replace(/^\s*\[[^\]]*\]\s*/, "").trim()).filter(Boolean).join(", ");
}

/**
 * 외용제 + 여드름·흉터·상처·창상 효능 + 일반의약품만. 전문의약품은 넣지 않는다(설계 5.5).
 * 수출용과 허가가 취소된 제품(CANCEL_NAME 이 「정상」이 아님)도 뺀다.
 */
export function filterAcneScar(items: Item[], updatedAt: string): DrugRow[] {
  const rows: DrugRow[] = [];
  for (const it of items) {
    if (str(it[FIELD.etcOtc]) !== "일반의약품") continue;
    const cancel = str(it.CANCEL_NAME);
    if (cancel && cancel !== "정상") continue;
    const name = str(it[FIELD.name]);
    if (/수출/.test(name)) continue;
    const base = name.split("(")[0].trim();
    if (SYSTEMIC.test(base)) continue;
    const form = str(it[FIELD.form]);
    if (!TOPICAL.test(name) && !TOPICAL.test(form)) continue;
    const efficacy = stripTags(str(it[FIELD.efficacy]));
    if (!EFFICACY.test(efficacy)) continue;
    if (PAIN.test(efficacy) && !/여드름|흉터|켈로이드/.test(efficacy)) continue;
    const id = str(it[FIELD.id]);
    if (!id || !name) continue;
    rows.push({
      id,
      name,
      company: str(it[FIELD.company]),
      ingredients: cleanIngredients(str(it[FIELD.ingredients])),
      efficacy,
      class: "일반의약품",
      updated_at: updatedAt,
    });
  }
  return rows;
}
