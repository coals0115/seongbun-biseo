// 「전성분 준비 중」 제품: 올리브영 목록에는 있지만 전성분을 아직 못 받은 제품(scripts/build-pending.ts 가 올린다).
// 판정할 수 없으므로 제품 목록(products)과 섞지 않고, 검색 결과 아래와 제품 화면에서 따로 보여 준다.
import { useEffect, useState } from "react";
import { supabaseUrl } from "../lib/supabase";
import { koreanQuery } from "./search";

export interface PendingProduct {
  id: string;
  brand: string;
  name: string;
  price: number;
  cat: string;
  img: string | null;
  rank: number;
  url: string;
  /** 비교용: 공백 없는 소문자(브랜드+이름+종류) */
  key: string;
}

type Row = [string, number, string, number, number, string, number];
interface PendingIndex {
  v: 1;
  brands: string[];
  cats: string[];
  rows: Row[];
}

const IMG_HEAD = "https://image.oliveyoung.co.kr/cfimages/cf-goods/uploads/images/thumbnails/";
const IMG_TAIL = "?l=ko&RS=160x160&QT=80&SF=webp";
const squash = (s: string) => s.normalize("NFC").replace(/\s+/g, "").toLowerCase();

export function decodePending(ix: PendingIndex): PendingProduct[] {
  if (ix?.v !== 1 || !Array.isArray(ix.rows)) return [];
  return ix.rows.map(([id, b, name, price, c, img, rank]) => {
    const brand = ix.brands[b] ?? "";
    const cat = ix.cats[c] ?? "기타";
    return {
      id,
      brand,
      name,
      price,
      cat,
      img: img ? IMG_HEAD + img + IMG_TAIL : null,
      rank,
      url: `https://www.oliveyoung.co.kr/store/goods/getGoodsDetail.do?goodsNo=${id}`,
      key: squash(`${brand} ${name} ${cat}`),
    };
  });
}

let cache: Promise<PendingProduct[]> | null = null;

/** 한 번만 읽는다. 못 읽으면 빈 목록(준비 중 제품이 안 보일 뿐, 다른 기능은 그대로다) */
export function loadPending(): Promise<PendingProduct[]> {
  cache ??= fetch(`${supabaseUrl}/storage/v1/object/public/app/pending-index.json`, { cache: "no-cache" })
    .then((r) => (r.ok ? r.json() : null))
    .then((j) => (j ? decodePending(j as PendingIndex) : []))
    .catch(() => {
      cache = null;
      return [];
    });
  return cache;
}

/**
 * 검색어의 낱말이 모두 든 준비 중 제품(인기 순). 이미 전성분이 있는 제품(have)은 뺀다.
 * 영문 브랜드·종류(dalba, toner)는 확인한 제품 검색과 같은 표로 한글로 바꿔 찾는다(준비 중 제품 이름은 한글이다)
 */
export function searchPending(list: readonly PendingProduct[], query: string, have: ReadonlySet<string>, limit = 30): { rows: PendingProduct[]; total: number } {
  const words = koreanQuery(query).split(/\s+/).filter(Boolean);
  if (!words.length) return { rows: [], total: 0 };
  const rows: PendingProduct[] = [];
  let total = 0;
  for (const p of list) {
    if (have.has(p.id) || !words.every((w) => p.key.includes(w))) continue;
    total++;
    if (rows.length < limit) rows.push(p);
  }
  return { rows, total };
}

export function usePending(on: boolean): PendingProduct[] {
  const [list, setList] = useState<PendingProduct[]>([]);
  useEffect(() => {
    if (!on) return;
    let alive = true;
    void loadPending().then((l) => alive && setList(l));
    return () => {
      alive = false;
    };
  }, [on]);
  return list;
}
