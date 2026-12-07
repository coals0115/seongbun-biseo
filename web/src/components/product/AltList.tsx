// 더 나은 선택(설계서 4.3의 4번). 계산은 옛 제품 화면 그대로다:
// 제품 이름이 내세운 성분이 있으면 같은 종류·형태에서 함량이 확인되고 내 기준에 맞는 것을 ml당 싼 순서로 3개,
// 없으면 같은 종류에서 ml당 더 싼 3개
import { useNavigate } from "react-router-dom";
import { amountText, compareValue, formOf, isKnown, judge, primaryAct, rangeOf, type Product, type RuleId } from "@core/mod.ts";
import { Sec } from "../layout";
import { ProductList } from "../ProductRow";
import { perMlText } from "../verdict";

export function AltList({ p, products, rules }: { p: Product; products: Product[]; rules: ReadonlySet<RuleId> }) {
  const navigate = useNavigate();
  // 제품 이름이 내세운 성분(p.pa)일 때만 한다. 전성분 어딘가에 비타민C 유도체가 든 토너까지 비타민C 가성비로 보내면 엉뚱한 화면이 된다
  const pa = p.pa && formOf(p, p.pa) ? primaryAct(p) : null;

  if (pa && p.ml) {
    const f = formOf(p, pa)!;
    const me = isKnown(p, f.ing);
    const myPerMl = Math.round(p.price / p.ml);
    const cmp = compareValue(products, pa, { cat: p.cat, form: f.form, on: rules, passOnly: true, inRangeOnly: false });
    const alts = cmp.known.filter((x) => x.product.id !== p.id && (!me || x.perMl! < myPerMl)).slice(0, 3);
    const r = rangeOf(p, f.ing);
    return (
      <div data-sec="alt">
        <Sec
          label={me ? `같은 성분, 더 싼 ${p.cat}` : `같은 성분, 함량이 확인된 ${p.cat}`}
          // 가 봐야 비교할 제품이 하나도 없으면 길을 내지 않는다
          btn={cmp.known.length + cmp.unknown.length
            ? ["가성비 전체 보기", () => navigate(`/ing/${encodeURIComponent(f.ing)}?cat=${encodeURIComponent(p.cat)}&form=${encodeURIComponent(f.form)}`)]
            : undefined}
        />
        <p className="fitline">
          {me
            ? (
              <>
                이 제품 <b>{amountText(p, f.ing)} · {perMlText(myPerMl)}</b>
                {r ? " · " + r.label : ""}
              </>
            )
            : `이 제품은 함량을 적지 않아서 가성비를 계산할 수 없어요. 아래는 같은 형태(${f.form}) 중 함량이 확인된 제품이에요.`}
        </p>
        {alts.length
          ? <ProductList products={alts.map((x) => x.product)} amountOf={[f.ing]} label="더 나은 선택" />
          : (
            <p className="note sec-note">
              {me ? "내 기준에 맞는 같은 형태 중에서는 이 제품이 ml당 가장 싸요." : "함량이 확인된 같은 형태 제품이 아직 없어요."}
            </p>
          )}
      </div>
    );
  }

  // 같은 종류에서 ml당 더 싼 것. 절대 가격순이면 용량이 작은 것이 위로 와서 ml당으로는 더 비싼 것을 권하게 된다
  const per = (x: Product) => x.price / x.ml!;
  const mine = p.ml ? per(p) : null;
  const alts = products
    .filter((x) => x.id !== p.id && x.cat === p.cat && x.ml && (mine == null || per(x) < mine) && judge(x, rules).level === "pass")
    .sort((a, b) => per(a) - per(b) || (a.rank ?? 1e9) - (b.rank ?? 1e9))
    .slice(0, 3);
  const pool = rules.size ? `내 기준에 맞는 ${p.cat}` : p.cat;
  return (
    <div data-sec="alt">
      <Sec
        label={mine == null ? `ml당 싼 ${p.cat}` : `ml당 더 싼 ${p.cat}`}
        btn={["더 보기", () => navigate(`/search?cat=${encodeURIComponent(p.cat)}&sort=perMl`)]}
      />
      {mine == null ? null : (
        <p className="fitline">
          이 제품 <b>{perMlText(Math.round(mine))}</b> · {pool} 중 ml당 싼 순서예요.
        </p>
      )}
      {alts.length
        ? <ProductList products={alts} label="더 나은 선택" />
        : (
          <p className="note sec-note">
            {mine == null ? `${pool} 중 용량을 아는 제품이 아직 없어요.` : `${pool} 중에서는 이 제품이 ml당 가장 싸요.`}
          </p>
        )}
    </div>
  );
}
