// 제품 전체를 브라우저가 한 번에 받는 묶음(색인). 제품이 수천 개라 행을 그대로 받으면 10MB 를 넘어서,
// 성분 이름·브랜드·종류를 번호로 바꿔 싣는다. scripts/build-index.ts 가 만들고 웹이 읽는다.
import type { Product } from "./types.ts";

export const INDEX_VERSION = 1;

/** [id, name, displayName, brand#, price, ml, cat#, kind#, fnAny, fn#, pa, pct, rank, img, inci#[], tags[], url, 받은 날#] */
type Packed = [
  string,
  string,
  string | 0,
  number,
  number,
  number | null,
  number,
  number,
  0 | 1,
  number,
  string | null,
  number | null,
  number | null,
  string | null,
  number[],
  string[] | 0,
  string | 0,
  number,
];

export interface ProductIndex {
  v: number;
  /** 만든 시각(ISO) */
  at: string;
  names: string[];
  brands: string[];
  cats: string[];
  kinds: string[];
  /** 받은 날(YYYY-MM-DD) 목록 */
  dates: string[];
  /** 사진 주소 앞·뒤(가운데만 제품마다 다르다) */
  img: [string, string];
  /** 제품 주소 앞(뒤에 id 가 붙는다) */
  url: string;
  p: Packed[];
}

const IMG_HEAD = "https://image.oliveyoung.co.kr/cfimages/cf-goods/uploads/images/thumbnails/";
const IMG_TAIL = "?l=ko&RS=160x160&QT=80&SF=webp";
const URL_HEAD = "https://www.oliveyoung.co.kr/store/goods/getGoodsDetail.do?goodsNo=";

function table(): { ix(s: string): number; list: string[] } {
  const m = new Map<string, number>();
  const list: string[] = [];
  return {
    list,
    ix(s) {
      let i = m.get(s);
      if (i === undefined) {
        i = list.length;
        list.push(s);
        m.set(s, i);
      }
      return i;
    },
  };
}

export function encodeIndex(products: Product[], at = new Date().toISOString()): ProductIndex {
  const names = table(), brands = table(), cats = table(), kinds = table(), dates = table();
  const p = products.map((x): Packed => {
    const img = x.img && x.img.startsWith(IMG_HEAD) && x.img.endsWith(IMG_TAIL)
      ? x.img.slice(IMG_HEAD.length, x.img.length - IMG_TAIL.length)
      : x.img ?? null;
    return [
      x.id,
      x.name,
      x.displayName === x.name ? 0 : x.displayName,
      brands.ix(x.brand),
      x.price,
      x.ml,
      cats.ix(x.cat),
      kinds.ix(x.kind),
      x.fnAny ? 1 : 0,
      x.fn == null ? -1 : names.ix(x.fn),
      x.pa,
      x.pct,
      x.rank ?? null,
      img,
      x.inci.map((i) => names.ix(i)),
      x.tags.length ? x.tags : 0,
      x.url === URL_HEAD + x.id ? 0 : x.url,
      x.asOf ? dates.ix(x.asOf) : -1,
    ];
  });
  return { v: INDEX_VERSION, at, names: names.list, brands: brands.list, cats: cats.list, kinds: kinds.list, dates: dates.list, img: [IMG_HEAD, IMG_TAIL], url: URL_HEAD, p };
}

export function decodeIndex(ix: ProductIndex): Product[] {
  if (ix.v !== INDEX_VERSION) throw new Error(`제품 색인 판이 다르다: ${ix.v}`);
  return ix.p.map((r): Product => {
    const [id, name, display, brand, price, ml, cat, kind, fnAny, fn, pa, pct, rank, img, inci, tags, url, date] = r;
    const out: Product = {
      id,
      name,
      displayName: display === 0 ? name : display,
      brand: ix.brands[brand],
      price,
      ml,
      cat: ix.cats[cat],
      kind: ix.kinds[kind],
      fnAny: fnAny === 1,
      fn: fn < 0 ? null : ix.names[fn],
      pa: pa === "vc" || pa === "ret" || pa === "nia" ? pa : null,
      pct,
      inci: inci.map((i) => ix.names[i]),
      tags: tags === 0 ? [] : tags,
      url: url === 0 ? ix.url + id : url,
    };
    if (img) out.img = /^https?:/.test(img) ? img : ix.img[0] + img + ix.img[1];
    if (rank != null) out.rank = rank;
    if (date >= 0) out.asOf = ix.dates[date];
    return out;
  });
}
