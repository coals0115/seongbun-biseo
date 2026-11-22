// 식약처 의약품 제품 허가정보(data.go.kr 15095677)에서 여드름·흉터·상처 외용제를 받아 drugs 에 upsert 한다.
// 사용: DATA_GO_KR_KEY=... deno run -A scripts/ingest-drugs.ts [--probe] [--fixture]
//  --probe   : 한 건의 원본 응답 필드 이름만 출력(필드 이름 확인용, 키는 출력하지 않는다)
//  --fixture : 가짜 응답(scripts/data/drug_fixture.json)으로 돌린다(키 불필요, 흐름 확인용)
import { supabaseAdmin } from "./lib/env.ts";
import { extractItems, filterAcneScar } from "./lib/drugs.ts";

const BASE = "https://apis.data.go.kr/1471000/DrugPrdtPrmsnInfoService08/getDrugPrdtPrmsnInq08";
const PAGE = 100;
const MAX_PAGES = 200;
const args = Deno.args;

async function fetchPage(key: string, pageNo: number): Promise<unknown> {
  const u = new URL(BASE);
  u.searchParams.set("serviceKey", key);
  u.searchParams.set("pageNo", String(pageNo));
  u.searchParams.set("numOfRows", String(PAGE));
  u.searchParams.set("type", "json");
  u.searchParams.set("spclty_pblc", "일반의약품");
  const res = await fetch(u);
  if (!res.ok) throw new Error(`식약처 API HTTP ${res.status}`);
  return await res.json();
}

let items: Record<string, unknown>[];
if (args.includes("--fixture")) {
  const fx = JSON.parse(await Deno.readTextFile(new URL("./data/drug_fixture.json", import.meta.url)));
  items = extractItems(fx);
} else {
  const key = Deno.env.get("DATA_GO_KR_KEY");
  if (!key) {
    console.error("DATA_GO_KR_KEY 가 없다. data.go.kr 에서 15095677 활용신청 뒤 받은 일반 인증키(Decoding)를 환경변수로 준다.");
    Deno.exit(1);
  }
  items = [];
  try {
    for (let p = 1; p <= MAX_PAGES; p++) {
      const got = extractItems(await fetchPage(key, p));
      if (args.includes("--probe")) {
        console.log("필드:", got[0] ? Object.keys(got[0]).join(", ") : "(빈 응답)");
        Deno.exit(got[0] ? 0 : 1);
      }
      if (got.length === 0) break;
      items.push(...got);
      if (got.length < PAGE) break;
    }
  } catch (e) {
    console.error(String((e as Error).message).split(key).join("***"));
    Deno.exit(1);
  }
}

const rows = filterAcneScar(items, new Date().toISOString());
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
