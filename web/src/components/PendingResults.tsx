// 검색 결과 아래의 「전성분 준비 중」 제품. 올리브영 목록에는 있지만 전성분을 아직 못 받아 확인하지 못한 제품이다.
// 판정할 수 없으므로 판정 배지와 「맞는 점」은 그리지 않고, 바로 할 수 있는 일(사진으로 확인)을 줄마다 적는다
import { type ReactNode, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import type { Product } from "@core/mod.ts";
import { type PendingProduct, searchPending, usePending } from "../data/pending";
import { fitOf } from "../lib/fit";
import { useAppData } from "../state";
import { Art } from "./Art";
import { Sec } from "./layout";
import { readChecked } from "./product/checked";
import { FitMark, LV, Stamp, won } from "./verdict";

const STEP = 10;
const STATE = "전성분 준비 중 · 사진으로 확인할 수 있어요";
const MINE = "내가 넣은 전성분으로 확인했어요";
const hitText = (hits: readonly string[]) => (hits.length > 1 ? `${hits[0]} 외 ${hits.length - 1}개` : hits[0]);

export function PendingArt({ p }: { p: PendingProduct }) {
  return <Art p={{ id: p.id, cat: p.cat, img: p.img ?? undefined } as unknown as Product} />;
}

/** `fallback`: 준비 중 제품도 없을 때 대신 보여 줄 것(확인한 제품이 0개일 때의 「결과 없음」 안내) */
export function PendingResults({ query, fallback }: { query: string; fallback?: ReactNode }) {
  const { products, rules, concerns } = useAppData();
  const navigate = useNavigate();
  const list = usePending(!!query.trim());
  const [shown, setShown] = useState(STEP);
  const have = useMemo(() => new Set(products.map((p) => p.id)), [products]);
  const found = useMemo(() => searchPending(list, query, have, 200), [list, query, have]);
  if (!found.total) return fallback ?? null;
  const rows = found.rows.slice(0, shown);
  const more = Math.min(found.rows.length, found.total) - rows.length;
  return (
    <div>
      <Sec label={`전성분 준비 중 ${found.total}`} />
      <p className="note listhint">전성분을 아직 못 받아서 확인하지 못한 제품이에요.</p>
      <div className="list" aria-label="전성분 준비 중">
        {rows.map((p) => {
          // 올리브영 이름은 브랜드로 시작하는 것이 많다. 그렇지 않을 때만 브랜드를 앞에 붙인다
          // 앞의 [기획]·[어워즈] 같은 꼬리표는 판정된 제품 이름(core displayName)처럼 뗀다
          const bare = p.name.replace(/^(\s*\[[^\]]*\]\s*)+/, "").trim() || p.name;
          const name = !p.brand || bare.startsWith(p.brand) ? bare : `${p.brand} ${bare}`;
          // 이 탭에서 전성분을 넣어 확인한 제품은 그 결과(맞는 점·걸리는 점)를 줄에도 남긴다(제품 화면과 같은 계산)
          const c = readChecked(p.id);
          const fit = c && c.inci.length >= 2 ? fitOf({ inci: c.inci, rules, concerns, pct: c.pct }) : null;
          const good = fit && fit.level !== "out" && fit.concernIngs.length ? `${fit.concernLabel} 성분 ${fit.concernIngs.length}` : null;
          const hit = fit?.hits.length ? hitText(fit.hits) : null;
          const spoken = fit
            ? [name, won(p.price), good, hit ? `${LV[fit.level][0]}, ${hit}` : rules.size ? "걸리는 성분 없음" : null, MINE].filter(Boolean).join(", ")
            : `${name}, ${won(p.price)}, ${STATE}`;
          return (
            <button
              type="button"
              className={"row" + (fit?.level === "out" ? " dim" : "")}
              key={p.id}
              aria-label={spoken}
              onClick={() => navigate(`/product/${p.id}`)}
            >
              <PendingArt p={p} />
              <span className="nm">{name}</span>
              <span className="pr">{won(p.price)}</span>
              <span className="facts">
                {good
                  ? (
                    <span className="fact good">
                      <FitMark kind="good" />
                      <span><b>{good}</b> · {fit!.concernIngs[0]}</span>
                    </span>
                  )
                  : null}
                {fit && hit
                  ? (
                    <span className={`fact ${fit.level}`}>
                      <Stamp level={fit.level} />
                      <span>{hit}</span>
                    </span>
                  )
                  : null}
                <span className="fact"><span>{fit ? MINE : STATE}</span></span>
              </span>
            </button>
          );
        })}
      </div>
      {more > 0
        ? (
          <button type="button" className="btn-line" style={{ marginTop: 12 }} onClick={() => setShown((n) => n + STEP * 2)}>
            더 보기 ({rows.length}/{Math.min(found.rows.length, found.total)})
          </button>
        )
        : null}
    </div>
  );
}
