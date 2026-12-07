// 제품 카드 한 줄과 목록 (프로토타입 row·list)
import { useNavigate } from "react-router-dom";
import { judge, type Product } from "@core/mod.ts";
import { useAppData } from "../state";
import { Art } from "./Art";
import { perMlText, Stamp, won } from "./verdict";

export interface RowOpts {
  why?: string;
  dim?: boolean;
  /** 처치 화면: 통과 칩을 숨긴다 */
  care?: boolean;
}

export function ProductRow({ p, why, dim, care }: { p: Product } & RowOpts) {
  const { rules, markRecent } = useAppData();
  const navigate = useNavigate();
  const j = judge(p, rules);
  const noRules = rules.size === 0 && j.level === "pass";
  const text = why ?? (noRules ? "내 기준을 정하면 판정해요" : (j.found.length ? j.found.map((f) => f.items.join("·")).join(" / ") : "걸리는 성분 없음"));
  return (
    <button
      type="button"
      className={"row" + (j.level === "out" || dim ? " dim" : "")}
      onClick={() => {
        markRecent(p.id);
        navigate(`/product/${p.id}`);
      }}
    >
      <Art p={p} />
      <span className="tx">
        <span className="nm">{p.displayName}</span>
        <span className="meta">
          {(care && j.level === "pass") || noRules ? null : <Stamp level={j.level} />}
          {/화장품$/.test(p.kind) ? null : <span className="ktag">{p.kind}</span>}
          <span>{text}</span>
        </span>
      </span>
      <span className="pr">
        {won(p.price)}
        {p.ml ? <small>{p.ml}ml · {perMlText(Math.round(p.price / p.ml))}</small> : null}
      </span>
    </button>
  );
}

export function ProductList(
  { products, why, dim, care, label }: {
    products: Product[];
    why?: Record<string, string>;
    dim?: boolean;
    care?: boolean;
    label?: string;
  },
) {
  return (
    <div className="list" aria-label={label}>
      {products.map((p) => <ProductRow key={p.id} p={p} why={why?.[p.id]} dim={dim} care={care} />)}
    </div>
  );
}
