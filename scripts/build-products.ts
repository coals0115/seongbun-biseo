// 올리브영 수집본(list.jsonl + detail.jsonl)을 products 표 행으로 만들어 넣는다.
//   deno run -A scripts/build-products.ts <수집 폴더> [--ingest] [--out rows.json] [--collected-at ISO]
// --ingest 가 없으면 행 수와 종류별 개수만 찍는다(DB 에 쓰지 않는다).
import { parseInciText } from "../supabase/functions/_shared/core/mod.ts";
import type { RawProduct } from "../supabase/functions/_shared/core/mod.ts";
import { supabaseAdmin } from "./lib/env.ts";
import { toProductRow, type ProductRow } from "./lib/product_row.ts";

interface ListRow {
  no: string;
  brand: string;
  name: string;
  price: number | null;
  org: number | null;
  img: string;
  catCode: string;
  catName: string;
  rank: number;
}
interface DetailRow {
  no: string;
  err?: number;
  articles?: { title: string; items: [string, string][] }[];
}

const readJsonl = <T>(path: string): T[] =>
  Deno.readTextFileSync(path).split("\n").filter(Boolean).map((l) => JSON.parse(l) as T);

/** 올리브영 카테고리 → 성분 비서 종류. 더모 코스메틱처럼 섞인 카테고리는 null(이름으로 정한다) */
const CAT_BY_SOURCE: Record<string, string | null> = {
  "스킨/토너": "토너",
  "에센스/세럼/앰플": "세럼",
  "크림": "크림",
  "로션": "로션",
  "미스트/오일": null,
  "선크림": "선크림",
  "선스틱": "선스틱",
  "선쿠션": "선쿠션",
  "선스프레이/선패치": "선스프레이·패치",
  "태닝/애프터선": "애프터선",
  "시트팩": "마스크",
  "패드": "패드",
  "페이셜팩": "팩",
  "코팩": "코팩",
  "패치": "패치",
  "클렌징폼/젤": "클렌징폼",
  "클렌징오일/밤": "클렌징오일·밤",
  "클렌징워터/밀크": "클렌징워터",
  "필링/스크럽": "필링",
  "클렌징티슈/패드": "클렌징티슈",
  "립/아이리무버": "리무버",
  "더모스킨케어": null,
  "더모클렌징": null,
  "더모선케어": null,
  "더모마스크팩": null,
  "더모바디케어": null,
  "베이스메이크업": "베이스메이크업",
  "립메이크업": "립",
  "바디로션/크림": "바디로션",
  "샤워/입욕": "바디워시",
  "핸드케어": "핸드",
  "바디세럼/오일/미스트": "바디오일·미스트",
  "샴푸/스케일러": "샴푸",
  "트리트먼트/팩": "트리트먼트",
  "두피에센스": "두피에센스",
  "헤어에센스": "헤어에센스",
  "스킨케어세트": "세트",
};

/** 이름으로 종류 정하기. 앞 단어가 브랜드·수식어인 경우가 많아서, 이름에서 맨 뒤에 나온 종류 단어로 정한다 */
export function catByName(name: string, sourceCat: string): string {
  const n = name.replace(/\[[^\]]*\]|\([^)]*\)/g, " ");
  if (/선크림|선스틱|선 스틱|선젤|선세럼|선에센스|선밀크|자외선|선로션|선쿠션|선블록|선케어|UV/i.test(n)) {
    if (/스틱/.test(n)) return "선스틱";
    if (/쿠션/.test(n)) return "선쿠션";
    return "선크림";
  }
  if (/샴푸/.test(n)) return "샴푸";
  // 씻어 내는 제품은 뒤에 「젤」·「오일」·「밤」이 붙어도 세안제다(「클렌징 젤」, 「클렌징 오일」)
  if (!/바디|핸드|풋/.test(n) && /클렌징|클렌저|미셀라|세안/.test(n)) {
    if (/오일|밤(?![가-힣])/.test(n)) return "클렌징오일·밤";
    if (/워터|밀크|미셀라/.test(n)) return "클렌징워터";
    if (/티슈|패드/.test(n)) return "클렌징티슈";
    return "클렌징폼";
  }
  if (/바디|핸드|풋/.test(n)) {
    if (/워시|클렌저|스크럽/.test(n)) return "바디워시";
    if (/핸드/.test(n)) return "핸드";
    if (/오일|미스트/.test(n)) return "바디오일·미스트";
    return "바디로션";
  }
  const words: [RegExp, string][] = [
    [/패드/g, "패드"],
    [/폼|워시/g, "클렌징폼"],
    [/필링|스크럽/g, "필링"],
    [/패치/g, "패치"],
    [/마스크|시트/g, "마스크"],
    [/팩(?!토리)/g, "팩"],
    [/토너|스킨(?! ?부스터|케어)|토닉/g, "토너"],
    [/미스트/g, "미스트"],
    [/크림(?!미)|밤(?![가-힣])|겔|젤/g, "크림"],
    [/앰플|세럼|에센스|부스터/g, "세럼"],
    [/오일/g, "페이스오일"],
    [/로션|에멀전|에멀젼|플루이드/g, "로션"],
  ];
  let last: [number, string] = [-1, "기타"];
  for (const [re, c] of words) {
    for (const m of n.matchAll(re)) if (m.index > last[0]) last = [m.index, c];
  }
  if (last[1] === "기타" && sourceCat === "미스트/오일") return /오일/.test(n) ? "페이스오일" : "미스트";
  return last[1];
}

const paOf = (name: string): "vc" | "ret" | "nia" | null =>
  /레티놀|레티날|레티노/.test(name)
    ? "ret"
    : /비타민 ?C|비타C|비타 C|아스코빅|비타민씨/i.test(name)
    ? "vc"
    : /나이아신/.test(name)
    ? "nia"
    : null;
const PA_ING = { nia: ["나이아신아마이드"], vc: ["아스코빅애씨드"], ret: ["레티놀", "레티날", "레틴알"] } as const;
const PA_WORD = { nia: /나이아신(아마이드)?/, vc: /비타민 ?C|비타C|비타 C|아스코빅(애씨드)?|비타민씨/i, ret: /레티놀|레티날|레티노[가-힣]*/ } as const;

const VOL = /(\d+(?:\.\d+)?)\s*(ml|g)(?![a-z])/gi;

/**
 * 판매가에 해당하는 용량(ml 또는 g). ml당 가격의 분모라서, 확실하지 않으면 null 로 둔다.
 * - 제품 이름의 괄호 밖 첫 용량이 본품이다. 「50+50ml」·「50ml+50ml」처럼 같은 것을 더한 표기는 합치고, 「2입」·「*2」·「x2」는 곱한다
 * - 괄호 안 「(+크림 20ml)」 같은 증정품은 세지 않는다(다른 제품일 수 있다)
 * - 「(500ml/250ml)」·「30ml/50ml 택1」처럼 용량을 고르는 상품은 어느 값의 가격인지 몰라 null
 * - 이름에 용량이 없으면 고시표의 용량 칸을 쓰되, 숫자가 하나일 때만 쓴다
 */
export function volumeOf(vol: string, title: string): number | null {
  const ok = (v: number) => (v > 0 && v < 100000 ? v : null);
  const name = title.replace(/\s+/g, " ");
  // 용량 선택지: 「숫자ml/숫자ml」
  if (/\d\s*(?:ml|g)\s*\/\s*\d+(?:\.\d+)?\s*(?:ml|g)/i.test(name)) return null;
  const outside = name.replace(/\([^)]*\)|\[[^\]]*\]/g, " ");
  const plus = outside.match(/(\d+(?:\.\d+)?)\s*(?:ml|g)?\s*\+\s*(\d+(?:\.\d+)?)\s*(ml|g)(?![a-z])/i);
  const first = [...outside.matchAll(VOL)][0];
  if (first || plus) {
    const base = plus ? Number(plus[1]) + Number(plus[2]) : Number(first![1]);
    const mult = outside.match(/(?:ml|g)\s*(?:[*x×]\s*(\d+)|(\d+)\s*(?:입|개|매|ea)(?![가-힣a-z]))/i);
    const n = mult ? Number(mult[1] ?? mult[2]) : 1;
    return ok(base * (n >= 2 && n <= 20 ? n : 1));
  }
  // 이름 괄호 안에만 용량이 있으면(「토너 (250ml)」) 그 하나를 쓴다
  const inName = [...name.matchAll(VOL)];
  if (inName.length === 1) return ok(Number(inName[0][1]));
  if (inName.length > 1) return null;
  const inVol = [...vol.matchAll(VOL)];
  return inVol.length === 1 ? ok(Number(inVol[0][1])) : null;
}

/** 제품명에 적힌 주 성분 함량: 성분 이름 바로 뒤에 나오는 「숫자%」 */
export function pctInName(name: string, pa: "vc" | "ret" | "nia"): number | null {
  const at = name.search(PA_WORD[pa]);
  if (at < 0) return null;
  const m = name.slice(at).match(/^[^%]{0,24}?(\d+(?:\.\d+)?)\s*(?:%|퍼센트)/);
  if (!m) return null;
  const v = Number(m[1]);
  return v > 0 && v <= 40 ? v : null;
}

export function build(list: ListRow[], details: DetailRow[]): { rows: Map<string, { raw: RawProduct; extra: { img: string | null; rank: number; sourceCat: string } }>; skipped: Record<string, number> } {
  const meta = new Map(list.map((x) => [x.no, x]));
  const rows = new Map<string, { raw: RawProduct; extra: { img: string | null; rank: number; sourceCat: string } }>();
  const skipped: Record<string, number> = {};
  const skip = (why: string) => (skipped[why] = (skipped[why] ?? 0) + 1);
  for (const d of details) {
    const x = meta.get(d.no);
    if (!x || rows.has(d.no)) continue;
    if (d.err || !d.articles?.length) {
      skip("고시표 없음");
      continue;
    }
    if (!x.price) {
      skip("가격 없음");
      continue;
    }
    const items = new Map<string, string>();
    let kind0 = "";
    for (const a of d.articles) {
      kind0 = kind0 || a.title;
      for (const [k, v] of a.items) if (!items.has(k)) items.set(k, v);
    }
    const find = (test: (k: string) => boolean) => [...items].find(([k]) => test(k))?.[1] ?? "";
    const inciText = find((k) => k.includes("모든 성분") || k.includes("전성분")) || find((k) => k.includes("성분") && !k.includes("주의"));
    const parsed = parseInciText(inciText);
    // 고시표 글의 줄바꿈 때문에 이름 가운데에 공백이 끼는 일이 있다(「소듐아세틸레 이티드하이알루로네이트」).
    // 표준명은 붙여 쓰므로 공백을 없애 같은 성분으로 모은다
    const squash = (n: string) => n.replace(/\s+/g, "");
    const inci = [...new Set(parsed.inci.map(squash))];
    const inciPct = Object.fromEntries(Object.entries(parsed.pct).map(([k, v]) => [squash(k), v]));
    // 전성분이 없거나(「상세페이지 참조」) 여러 구성품이 섞여 성분으로 읽히지 않으면 뺀다
    if (inci.length < 3) {
      skip("전성분 없음");
      continue;
    }
    if (inci.some((i) => i.length > 60)) {
      skip("전성분을 못 나눔");
      continue;
    }
    const vol = find((k) => k.includes("용량") || k.includes("중량"));
    const fn = find((k) => k.includes("기능성")).includes("필함");
    const name = x.name.replace(/\s+/g, " ").trim();
    const pa = paOf(name);
    let pct: number | null = pa ? pctInName(name, pa) : null;
    if (pct == null && pa) {
      for (const i of PA_ING[pa]) {
        if (i in inciPct) {
          pct = inciPct[i];
          break;
        }
      }
    }
    let cat = CAT_BY_SOURCE[x.catName] ?? catByName(name, x.catName);
    if (cat === "기타" && pa) cat = "세럼"; // 「나이아신아마이드 10% + 징크 1%」처럼 종류 단어가 없는 활성 성분 제품
    const kind = kind0.includes("의약외품") ? "의약외품" : fn ? "기능성화장품" : "화장품";
    rows.set(d.no, {
      raw: {
        name,
        brand: x.brand,
        price: x.price,
        ml: volumeOf(vol, name),
        vol: vol.slice(0, 30),
        cat,
        kind,
        fnFlag: fn,
        pa,
        pct,
        inciPct,
        inci,
        url: `https://www.oliveyoung.co.kr/store/goods/getGoodsDetail.do?goodsNo=${d.no}`,
      },
      extra: { img: imageUrl(x.img), rank: x.rank, sourceCat: x.catName },
    });
  }
  return { rows, skipped };
}

/** 목록의 썸네일 주소를 작은 webp 주소로. 올리브영 이미지 서버 주소가 아니면 쓰지 않는다 */
export function imageUrl(src: string): string | null {
  const m = src.match(/^https:\/\/image\.oliveyoung\.co\.kr\/cfimages\/cf-goods\/uploads\/images\/thumbnails\/(?:\d+\/)?(\d{2}\/\d{4}\/\d{4}\/[A-Za-z0-9]+\.(?:jpg|jpeg|png))/);
  return m ? `https://image.oliveyoung.co.kr/cfimages/cf-goods/uploads/images/thumbnails/${m[1]}?l=ko&RS=160x160&QT=80&SF=webp` : null;
}

if (import.meta.main) {
  const args = Deno.args;
  const dir = args.find((a) => !a.startsWith("--"));
  if (!dir) {
    console.error("사용법: deno run -A scripts/build-products.ts <수집 폴더> [--ingest] [--out rows.json]");
    Deno.exit(1);
  }
  const flag = (name: string) => {
    const i = args.indexOf(name);
    return i >= 0 ? args[i + 1] : undefined;
  };
  const collectedAt = flag("--collected-at") ?? new Date().toISOString();
  const list = readJsonl<ListRow>(`${dir}/list.jsonl`);
  const details = readJsonl<DetailRow>(`${dir}/detail.jsonl`);
  const { rows, skipped } = build(list, details);
  const out: ProductRow[] = [...rows].map(([id, { raw, extra }]) => toProductRow(id, raw, collectedAt, extra));
  const cats: Record<string, number> = {};
  for (const r of out) cats[r.cat] = (cats[r.cat] ?? 0) + 1;
  console.log(`목록 ${list.length} · 고시표 ${details.length} · 만든 행 ${out.length}`);
  console.log("뺀 것:", JSON.stringify(skipped));
  console.log("종류:", JSON.stringify(Object.fromEntries(Object.entries(cats).sort((a, b) => b[1] - a[1]))));
  console.log(`함량 확인 ${out.filter((r) => r.pct != null).length} · 사진 ${out.filter((r) => r.image_url).length}`);
  const outPath = flag("--out");
  if (outPath) Deno.writeTextFileSync(outPath, JSON.stringify(out));
  if (args.includes("--ingest")) {
    const db = supabaseAdmin();
    const BATCH = 300;
    for (let s = 0; s < out.length; s += BATCH) {
      const { error } = await db.from("products").upsert(out.slice(s, s + BATCH), { onConflict: "id" });
      if (error) {
        console.error(`upsert 실패 (행 ${s}부터): ${error.message}`);
        Deno.exit(1);
      }
    }
    console.log(`products: ${out.length} upserted`);
  }
}
