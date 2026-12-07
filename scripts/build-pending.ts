// 목록(list.jsonl)에는 있지만 전성분을 아직 못 받은 제품을 「전성분 준비 중」 목록(pending-index.json)으로 묶어
// Supabase Storage 공개 버킷 `app` 에 올린다. 웹은 검색할 때 이 파일을 읽어 판정 없는 제품으로 보여 준다.
// products 표에는 넣지 않는다(전성분이 빈 제품이 「통과」로 판정되지 않게).
//   python3 scripts/withkeys.py deno run -A scripts/build-pending.ts <수집 폴더> [--dry]
import { supabaseAdmin } from "./lib/env.ts";
import { catByName, CAT_BY_SOURCE, imageUrl } from "./build-products.ts";

interface ListRow {
  no: string;
  brand: string;
  name: string;
  price: number;
  img: string;
  catName: string;
  rank: number;
}

/** 한 줄: [id, 브랜드 번호, 이름, 가격, 종류 번호, 사진 경로(공통 앞뒤를 뗀 것), 순위] */
export type PendingRow = [string, number, string, number, number, string, number];
export interface PendingIndex {
  v: 1;
  brands: string[];
  cats: string[];
  rows: PendingRow[];
}

const IMG_HEAD = "https://image.oliveyoung.co.kr/cfimages/cf-goods/uploads/images/thumbnails/";
const IMG_TAIL = "?l=ko&RS=160x160&QT=80&SF=webp";

export function encodePending(list: ListRow[], have: ReadonlySet<string>): PendingIndex {
  const brands: string[] = [];
  const cats: string[] = [];
  const ix = (arr: string[], v: string) => {
    let i = arr.indexOf(v);
    if (i < 0) i = arr.push(v) - 1;
    return i;
  };
  const seen = new Set<string>();
  const rows: PendingRow[] = [];
  for (const x of list) {
    if (have.has(x.no) || seen.has(x.no) || !x.price) continue;
    seen.add(x.no);
    const name = x.name.replace(/\s+/g, " ").trim();
    const cat = CAT_BY_SOURCE[x.catName] ?? catByName(name, x.catName);
    const img = imageUrl(x.img) ?? "";
    rows.push([x.no, ix(brands, x.brand), name, x.price, ix(cats, cat), img.startsWith(IMG_HEAD) ? img.slice(IMG_HEAD.length, -IMG_TAIL.length) : "", x.rank ?? 9999]);
  }
  rows.sort((a, b) => a[6] - b[6] || (a[0] < b[0] ? -1 : 1));
  return { v: 1, brands, cats, rows };
}

if (import.meta.main) {
  const dir = Deno.args.find((a) => !a.startsWith("--"));
  if (!dir) {
    console.error("사용법: deno run -A scripts/build-pending.ts <수집 폴더> [--dry]");
    Deno.exit(1);
  }
  const list = Deno.readTextFileSync(`${dir}/list.jsonl`).split("\n").filter(Boolean).map((l) => JSON.parse(l) as ListRow);
  const db = supabaseAdmin();
  const have = new Set<string>();
  for (let from = 0;; from += 1000) {
    const { data, error } = await db.from("products").select("id").order("id").range(from, from + 999);
    if (error) throw new Error(`products 읽기 실패: ${error.message}`);
    for (const r of data ?? []) have.add((r as { id: string }).id);
    if ((data ?? []).length < 1000) break;
  }
  const index = encodePending(list, have);
  const body = JSON.stringify(index);
  console.log(`목록 ${list.length} · 이미 있는 제품 ${have.size} · 준비 중 ${index.rows.length} · ${(body.length / 1e6).toFixed(2)}MB(글자 수)`);
  if (Deno.args.includes("--dry")) Deno.exit(0);
  const { error } = await db.storage.from("app").upload("pending-index.json", new Blob([body], { type: "application/json" }), {
    upsert: true,
    contentType: "application/json; charset=utf-8",
    cacheControl: "300",
  });
  if (error) throw new Error(`올리기 실패: ${error.message}`);
  console.log("올림: storage/v1/object/public/app/pending-index.json");
}
