// 더 나은 선택(설계서 4.3의 4번):
// 제품 이름이 내세운 성분이 함량을 견줄 수 있는 성분(비타민C·레티놀·나이아신아마이드)이면 같은 종류·형태에서 함량이 확인되고
// 내 기준에 맞는 것을 ml당 싼 순서로 3개. 그 밖에는 같은 종류에서 이 제품의 주 성분(이름이 내세운 성분, 없으면 내 고민 성분)이
// 든 것 가운데 ml당 더 싼 3개. 주 성분이 없으면 같은 종류에서 ml당 더 싼 3개
import { useNavigate } from "react-router-dom";
import { amountText, commonNameOf, compareValue, formOf, isKnown, judge, primaryAct, rangeOf, type Product, type RuleId } from "@core/mod.ts";
import { ingAmountLine } from "../../data/ingAmount";
import { findIng, keyIngredient } from "../../lib/fit";
import { ingLabel, withIGa } from "../../lib/words";
import { useAppData } from "../../state";
import { Sec } from "../layout";
import { ProductList } from "../ProductRow";
import { perMlText } from "../verdict";

export function AltList({ p, products, rules }: { p: Product; products: Product[]; rules: ReadonlySet<RuleId> }) {
  const navigate = useNavigate();
  const { concerns } = useAppData();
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
  // 주 성분이 있으면 그 성분이 든 것만 본다(살리실산 토너 대신 성분 없는 대용량 보습 토너를 권하지 않게)
  const key = keyIngredient(p, concerns, products);
  const common = key ? commonNameOf(key.ing) : null;
  const keyName = key ? ingLabel(key.ing, common) : "";
  // 「살리실산(살리실릭애씨드)」의 조사는 괄호 앞 이름에 맞춘다
  const josa = key ? withIGa(common ?? key.ing).slice((common ?? key.ing).length) : "";
  const per = (x: Product) => x.price / x.ml!;
  const mine = p.ml ? per(p) : null;
  const alts = products
    .filter((x) =>
      x.id !== p.id && x.cat === p.cat && x.ml && (mine == null || per(x) < mine) && judge(x, rules).level === "pass" &&
      (!key || !!findIng(x.inci, key.ing))
    )
    .sort((a, b) => per(a) - per(b) || (a.rank ?? 1e9) - (b.rank ?? 1e9))
    .slice(0, 3);
  const base = rules.size ? `내 기준에 맞는 ${p.cat}` : p.cat;
  const pool = key ? `${keyName}${josa} 든 ${base}` : base;
  // 줄마다 그 성분이 몇 번째에 들었는지 짚는다
  const why = key
    ? Object.fromEntries(alts.map((x) => {
      const w = findIng(x.inci, key.ing)!;
      return [x.id, `${keyName} 있음 · ${ingAmountLine(x, [w]) ?? ""}`.replace(/ · $/, "")];
    }))
    : undefined;
  const more = key
    ? `/search?q=${encodeURIComponent(key.ing)}&cat=${encodeURIComponent(p.cat)}&sort=perMl`
    : `/search?cat=${encodeURIComponent(p.cat)}&sort=perMl`;
  return (
    <div data-sec="alt">
      <Sec
        label={mine == null ? `ml당 싼 ${p.cat}` : `ml당 더 싼 ${p.cat}`}
        btn={["더 보기", () => navigate(more)]}
      />
      {mine == null ? null : (
        <p className="fitline">
          이 제품 <b>{perMlText(Math.round(mine))}</b> · {pool} 중 ml당 싼 순서예요.
        </p>
      )}
      {alts.length
        ? <ProductList products={alts} why={why} label="더 나은 선택" />
        : (
          <p className="note sec-note">
            {mine == null ? `${pool} 중 용량을 아는 제품이 아직 없어요.` : `${pool} 중에서는 이 제품이 ml당 가장 싸요.`}
          </p>
        )}
    </div>
  );
}
