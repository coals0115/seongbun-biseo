// 식약처 의약품 제품 허가정보(data.go.kr 15095677)에서 여드름·흉터·상처 외용제를 받아 drugs 에 upsert 한다.
// 사용: DATA_GO_KR_KEY=... deno run -A scripts/ingest-drugs.ts [--probe] [--fixture]
//  --probe   : 한 건의 원본 응답 필드 이름만 출력(필드 이름 확인용, 키는 출력하지 않는다)
//  --fixture : 가짜 응답(scripts/data/drug_fixture.json)으로 거르기까지만 돌리고 행 수를 출력한다.
//              DB 에는 쓰지 않는다(키·DB 불필요, 흐름 확인용)
import { supabaseAdmin } from "./lib/env.ts";
import {
  DETAIL_OP,
  extractItems,
  fetchAllPages,
  filterAcneScar,
  INGREDIENT_NAME_QUERIES,
  maskKey,
  parseApiBody,
  TOPICAL_NAME_QUERIES,
} from "./lib/drugs.ts";

// 상세정보 오퍼레이션에만 효능·성상·주성분·전문/일반 구분이 있다. 전체 의약품을 주므로 제품명 검색어로 좁혀 받는다
const BASE = `https://apis.data.go.kr/1471000/DrugPrdtPrmsnInfoService08/${DETAIL_OP}`;
const PAGE = 100;
const MAX_PAGES = 50;
const args = Deno.args;

async function fetchPage(key: string, pageNo: number, itemName: string): Promise<unknown> {
  const u = new URL(BASE);
  u.searchParams.set("serviceKey", key);
  u.searchParams.set("pageNo", String(pageNo));
  u.searchParams.set("numOfRows", String(PAGE));
  u.searchParams.set("type", "json");
  u.searchParams.set("item_name", itemName);
  const res = await fetch(u);
  const text = await res.text();
  if (!res.ok) throw new Error(`식약처 API HTTP ${res.status}. 앞 200자: ${maskKey(text, key).slice(0, 200)}`);
  return parseApiBody(text, key);
}

const stamp = new Date().toISOString();

if (args.includes("--fixture")) {
  const fx = JSON.parse(await Deno.readTextFile(new URL("./data/drug_fixture.json", import.meta.url)));
  const items = extractItems(fx);
  const rows = filterAcneScar(items, stamp);
  console.log(`drugs (fixture): ${rows.length} rows (받은 품목 ${items.length}건). DB 에 쓰지 않았다.`);
  Deno.exit(rows.length > 0 ? 0 : 1);
}

const key = Deno.env.get("DATA_GO_KR_KEY");
if (!key) {
  console.error("DATA_GO_KR_KEY 가 없다. data.go.kr 에서 15095677 활용신청 뒤 받은 일반 인증키(Decoding)를 환경변수로 준다.");
  Deno.exit(1);
}

let items: Record<string, unknown>[];
try {
  if (args.includes("--probe")) {
    const got = extractItems(await fetchPage(key, 1, "연고"));
    console.log("필드:", got[0] ? Object.keys(got[0]).join(", ") : "(빈 응답)");
    Deno.exit(got[0] ? 0 : 1);
  }
  const seen = new Map<string, Record<string, unknown>>();
  let hitMax = false;
  for (const q of [...TOPICAL_NAME_QUERIES, ...INGREDIENT_NAME_QUERIES]) {
    const r = await fetchAllPages((p) => fetchPage(key, p, q), PAGE, MAX_PAGES);
    hitMax ||= r.hitMaxPages;
    for (const it of r.items) seen.set(String(it.ITEM_SEQ), it);
  }
  items = [...seen.values()];
  if (hitMax) {
    console.warn(
      `경고: 쪽 한도 MAX_PAGES=${MAX_PAGES}(${MAX_PAGES * PAGE}건)까지 꽉 차서 멈췄다. 뒤에 품목이 더 있을 수 있다. ` +
        "scripts/ingest-drugs.ts 의 MAX_PAGES 를 올리고 다시 돌린다.",
    );
  }
} catch (e) {
  console.error(maskKey(String((e as Error).message), key));
  Deno.exit(1);
}

const rows = filterAcneScar(items, stamp);
if (rows.length === 0) {
  console.error(`조건에 맞는 약이 0건이다(받은 품목 ${items.length}건). 필드 이름이 다를 수 있다: --probe 로 확인한다.`);
  Deno.exit(1);
}
const { error } = await supabaseAdmin().from("drugs").upsert(rows, { onConflict: "id" });
if (error) {
  console.error(`upsert 실패: ${error.message}`);
  Deno.exit(1);
}
console.log(`drugs: ${rows.length} upserted (받은 품목 ${items.length}건)`);
