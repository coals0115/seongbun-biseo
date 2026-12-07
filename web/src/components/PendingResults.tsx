// 검색 결과 아래의 「전성분 준비중」 제품. 올리브영 목록에는 있지만 전성분을 아직 못 받아 내 기준으로 확인하지 못한 제품이다
import { type ReactNode, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import type { Product } from "@core/mod.ts";
import { type PendingProduct, searchPending, usePending } from "../data/pending";
import { useAppData } from "../state";
import { Art } from "./Art";
import { Sec } from "./layout";
import { won } from "./verdict";

const STEP = 10;

export function PendingArt({ p }: { p: PendingProduct }) {
  return <Art p={{ id: p.id, cat: p.cat, img: p.img ?? undefined } as unknown as Product} />;
}

/** `fallback`: 준비중 제품도 없을 때 대신 보여 줄 것(확인한 제품이 0개일 때의 「결과 없음」 안내) */
export function PendingResults({ query, fallback }: { query: string; fallback?: ReactNode }) {
  const { products } = useAppData();
  const navigate = useNavigate();
  const list = usePending(!!query.trim());
  const [shown, setShown] = useState(STEP);
  const have = useMemo(() => new Set(products.map((p) => p.id)), [products]);
  const found = useMemo(() => searchPending(list, query, have, 200), [list, query, have]);
  if (!found.total) return fallback ?? null;
  return (
    <div>
      <Sec label={`전성분 준비중 ${found.total}`} />
      <p className="note" style={{ marginBottom: 8 }}>
        전성분을 아직 받지 못해서 내 기준으로 확인하지 못한 제품이에요. 눌러서 상자 사진이나 전성분 글로 바로 확인할 수 있어요.
      </p>
      <div className="list" aria-label="전성분 준비중">
        {found.rows.slice(0, shown).map((p) => (
          <button type="button" className="row" key={p.id} onClick={() => navigate(`/product/${p.id}`)}>
            <PendingArt p={p} />
            <span className="tx">
              <span className="nm">{p.name}</span>
              <span className="meta">
                <span>{p.brand ? `${p.brand} · ` : ""}{p.cat} · 전성분 준비중</span>
              </span>
            </span>
            <span className="pr">{won(p.price)}</span>
          </button>
        ))}
      </div>
      {Math.min(found.rows.length, found.total) > shown
        ? <button type="button" className="btn-line" style={{ marginTop: 10 }} onClick={() => setShown((n) => n + STEP * 2)}>더 보기</button>
        : null}
    </div>
  );
}
