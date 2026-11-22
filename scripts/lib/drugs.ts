/**
 * 식약처 의약품 제품 허가정보 API 응답 -> drugs 행.
 *
 * 출처(공식 페이지): https://www.data.go.kr/data/15095677/openapi.do
 *  - 기본 주소 https://apis.data.go.kr/1471000/DrugPrdtPrmsnInfoService08
 *  - 목록 오퍼레이션 getDrugPrdtPrmsnInq08 (영문 페이지에 표기)
 *  - 요청: serviceKey(필수), pageNo, numOfRows, type=json, item_name, entp_name, spclty_pblc(전문/일반 구분) ...
 *  - 응답: header / body 두 항목만 문서에 있다.
 * 미확인: 문서 페이지에 응답 필드 목록·예시가 없다. 아래 필드 이름(ITEM_SEQ, ITEM_NAME, ENTP_NAME,
 * ETC_OTC_CODE, CLASS_NO, CHART, MAIN_ITEM_INGR, EE_DOC_DATA)은 과제 지시서가 준 이름이다.
 * 키가 오면 실제 응답 한 건을 보고 이 파일의 FIELD 를 고친다(`ingest-drugs.ts --probe`).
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

/** XML 조각에서 태그를 걷어 글만 남긴다. */
export function stripTags(s: string): string {
  return s.replace(/<[^>]*>/g, " ").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&amp;/g, "&")
    .replace(/\s+/g, " ").trim();
}

const TOPICAL = /연고|겔|젤|크림|로션|패치|외용|도포|액$/;
const EFFICACY = /여드름|흉터|상처|창상/;

/** `[M000000]양파추출물` 앞의 코드 꼬리표를 뗀다. 여러 성분은 쉼표로 잇는다. */
function cleanIngredients(s: string): string {
  return s.split(/[|;]/).map((p) => p.replace(/^\s*\[[^\]]*\]\s*/, "").trim()).filter(Boolean).join(", ");
}

/** 외용제 + 여드름·흉터·상처·창상 효능 + 일반의약품만. 전문의약품은 넣지 않는다(설계 5.5). */
export function filterAcneScar(items: Item[], updatedAt: string): DrugRow[] {
  const rows: DrugRow[] = [];
  for (const it of items) {
    if (str(it[FIELD.etcOtc]) !== "일반의약품") continue;
    const name = str(it[FIELD.name]);
    const form = str(it[FIELD.form]);
    if (!TOPICAL.test(name) && !TOPICAL.test(form)) continue;
    const efficacy = stripTags(str(it[FIELD.efficacy]));
    if (!EFFICACY.test(efficacy)) continue;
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
