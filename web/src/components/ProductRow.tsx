// 제품 한 줄과 목록(설계서 5절). 줄마다 다른 것만 쓴다: 내 고민 성분, 걸리는 성분, ml당 가격, 함량.
// 통과한 줄에는 판정 배지를 그리지 않는다. 걸리는 것이 있을 때만 배지가 생긴다
import type { ReactNode } from "react";
import { useNavigate } from "react-router-dom";
import { CONCERN, type ConcernId, type Product } from "@core/mod.ts";
import { ingAmountLine } from "../data/ingAmount";
import { findIng, rowFit, type RowFit } from "../lib/fit";
import { useAppData } from "../state";
import { Art } from "./Art";
import { FitMark, LV, perMlText, Stamp, won } from "./verdict";

export interface RowOpts {
  /** 줄의 「맞는 점」을 셀 고민. 안 주면 저장한 내 고민 */
  concerns?: readonly ConcernId[];
  /** 이 성분들의 함량·전성분 자리를 적는다(성분 화면, 성분으로 좁힌 고민 화면) */
  amountOf?: readonly string[];
  /** 옛 화면용: 셋째 줄에 적을 글(가성비 비교의 「2% · 331원/ml」). 새 화면은 쓰지 않는다 */
  why?: string;
  /** 옛 화면용: 줄을 흐리게(함량 모름 묶음) */
  dim?: boolean;
  /** 맞는 점 줄에 이름으로 적을 고민 성분(성분으로 묶은 칸에서 그 성분을 짚는다). 든 고민 성분이 아니면 무시한다 */
  focus?: string;
}

// 고민 성분이 제품 전체에서 몇 개에 들었나. 줄에는 드문 성분을 먼저 적는다(글리세린처럼 어디에나 든 것은 뒤로)
const countMemo = new WeakMap<Product[], Map<string, number>>();
function concernIngCounts(products: Product[]): Map<string, number> {
  let m = countMemo.get(products);
  if (!m) {
    m = new Map();
    const all = [...new Set(Object.values(CONCERN).flatMap((c) => c.ings))];
    for (const p of products) for (const i of all) if (findIng(p.inci, i)) m.set(i, (m.get(i) ?? 0) + 1);
    countMemo.set(products, m);
  }
  return m;
}

/** 줄에 이름으로 적을 고민 성분 하나: 제품 전체에서 가장 드문 것 */
export function rowIngName(fit: Pick<RowFit, "concernIngs">, count: ReadonlyMap<string, number>, focus?: string): string | null {
  if (!fit.concernIngs.length) return null;
  if (focus && fit.concernIngs.includes(focus)) return focus;
  return [...fit.concernIngs].sort((a, b) => (count.get(a) ?? 0) - (count.get(b) ?? 0))[0];
}

const hitText = (hits: readonly string[]) => (hits.length > 1 ? `${hits[0]} 외 ${hits.length - 1}개` : hits[0]);

export function ProductRow(
  { p, concerns, amountOf, action, why, dim, focus }: { p: Product; /** 줄 끝의 버튼(「담기」). 줄 버튼 밖에 놓인다 */ action?: ReactNode } & RowOpts,
) {
  const { rules, concerns: mine, products, markRecent } = useAppData();
  const navigate = useNavigate();
  const fit = rowFit(p, rules, concerns ?? mine);
  const ing = rowIngName(fit, concernIngCounts(products), focus);
  // 제외된 제품에는 맞는 점 체크를 붙이지 않는다(「✓ 민감 성분 3」과 「제외」가 한 줄에 같이 서지 않게)
  const fitLine = ing && fit.level !== "out" ? `${fit.concernLabel} 성분 ${fit.concernIngs.length}` : null;
  const hit = fit.hits.length ? hitText(fit.hits) : null;
  const amount = why ?? (amountOf?.length ? ingAmountLine(p, amountOf) : null);
  const perMl = p.ml ? perMlText(Math.round(p.price / p.ml)) : null;
  // 「화장품」은 모든 제품에 붙는 말이라 뜻이 없다. 기능성화장품·의약외품만 알린다
  const kind = !p.kind || p.kind === "화장품" ? null : p.kind;
  const plain = !fitLine && !hit && !amount ? [p.brand, p.cat].filter(Boolean).join(" · ") : null;
  // 화면 낭독: 이름, 가격, 맞는 점, 걸리는 점을 한 번에 읽는다
  const spoken = [
    p.displayName,
    won(p.price),
    perMl,
    fitLine ? `${fitLine}, ${ing}` : null,
    hit ? `${LV[fit.level][0]}, ${hit}` : rules.size ? "걸리는 성분 없음" : null,
    amount,
    kind,
  ].filter(Boolean).join(", ");
  const row = (
    <button
      type="button"
      className={"row" + (fit.level === "out" || dim ? " dim" : "")}
      aria-label={spoken}
      onClick={() => {
        markRecent(p.id);
        navigate(`/product/${p.id}`);
      }}
    >
      <Art p={p} />
      <span className="nm">{p.displayName}</span>
      <span className="pr">
        {won(p.price)}
        {perMl ? <small>{perMl}</small> : null}
      </span>
      <span className="facts">
        {fitLine
          ? (
            <span className="fact good">
              <FitMark kind="good" />
              <span><b>{fitLine}</b><span className="fact-ing"> · {ing}</span></span>
            </span>
          )
          : null}
        {hit
          ? (
            <span className={`fact ${fit.level}`}>
              <Stamp level={fit.level} />
              <span>{hit}</span>
            </span>
          )
          : null}
        {/* 종류 표시는 줄을 따로 쓰지 않고 마지막 글 줄 앞에 붙인다 */}
        {amount || plain || kind
          ? (
            <span className="fact">
              {kind ? <span className="ktag">{kind}</span> : null}
              {amount ?? plain ? <span>{amount ?? plain}</span> : null}
            </span>
          )
          : null}
      </span>
    </button>
  );
  return action ? <div className="rowwrap">{row}{action}</div> : row;
}

export function ProductList(
  { products, concerns, amountOf, label, why, dim, action, focus, grid }: {
    products: Product[];
    /** 사진 칸 세 개씩 격자로(홈의 묶음). 줄 버튼은 같고 모양만 바뀐다 */
    grid?: boolean;
    concerns?: readonly ConcernId[];
    amountOf?: readonly string[];
    label?: string;
    /** 옛 화면용: 제품 id → 셋째 줄 글 */
    why?: Record<string, string>;
    dim?: boolean;
    /** 줄마다 끝에 붙일 버튼 */
    action?: (p: Product) => ReactNode;
    /** 맞는 점 줄에 이름으로 적을 고민 성분 */
    focus?: string;
  },
) {
  return (
    <div className={grid ? "list grid" : "list"} aria-label={label}>
      {products.map((p) => (
        <ProductRow key={p.id} p={p} concerns={concerns} amountOf={amountOf} why={why?.[p.id]} dim={dim} action={action?.(p)} focus={focus} />
      ))}
    </div>
  );
}
