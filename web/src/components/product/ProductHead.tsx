// 제품 머리(설계서 4.3의 1번): 낮게 둔다. 요약 한 장이 첫 화면에 들어와야 하기 때문이다.
// 제품 화면, 「전성분 준비 중」 제품 화면, 전성분 확인(어느 제품인지)이 같이 쓴다
import type { ReactNode } from "react";
import type { Product } from "@core/mod.ts";
import type { PendingProduct } from "../../data/pending";
import { Art } from "../Art";
import { won } from "../verdict";

/** 전성분을 못 받은 제품의 사진(없으면 종류별 그림) */
export function PendingArt({ p }: { p: PendingProduct }) {
  return <Art p={{ id: p.id, cat: p.cat, img: p.img ?? undefined } as unknown as Product} />;
}

export function ProductHead(
  { art, name, brand, onBrand, meta, price, perMl, kind }: {
    art: ReactNode;
    name: string;
    brand?: string;
    /** 브랜드를 누르면(브랜드 검색) */
    onBrand?: () => void;
    /** 브랜드 뒤에 가운뎃점으로 잇는 것: 용량, 종류 */
    meta?: (string | null | undefined | false)[];
    price: number;
    perMl?: string | null;
    /** 화장품이 아닐 때만: 기능성화장품, 의약외품 */
    kind?: string | null;
  },
) {
  const rest = (meta ?? []).filter(Boolean) as string[];
  return (
    <div className="phead">
      {art}
      <div className="phead-tx">
        <h1 className="phead-nm">{name}</h1>
        <p className="phead-sub">
          {brand
            ? onBrand
              ? <button type="button" className="linkbtn" aria-label={`${brand} 제품 모두 보기`} onClick={onBrand}>{brand}</button>
              : <span>{brand}</span>
            : null}
          {rest.map((t) => <span key={t}>{t}</span>)}
          {kind ? <span className="ktag">{kind}</span> : null}
        </p>
        <p className="phead-pr">
          <b>{won(price)}</b>
          {perMl ? <span>{perMl}</span> : null}
        </p>
      </div>
    </div>
  );
}
