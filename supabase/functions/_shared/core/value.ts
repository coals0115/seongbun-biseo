import type { Product } from "./types.ts";
import type { RuleId } from "../data/rules.ts";
import { FORM } from "../data/forms.ts";
import { judge } from "./judge.ts";
import type { Judgement } from "./judge.ts";
import { amountText, formOf, isKnown, primaryAct, rangeOf } from "./amount.ts";

export interface ValueRow {
  product: Product;
  ing: string;
  form: string;
  perMl: number | null;
  amount: string;
  outOfRange: boolean;
  judgement: Judgement;
}

export interface ValueOpts {
  cat: string;
  form?: string;
  on: ReadonlySet<RuleId>;
  passOnly: boolean;
  inRangeOnly: boolean;
}

const byId = (x: Product, y: Product): number => (x.id < y.id ? -1 : x.id > y.id ? 1 : 0);

/** 같은 종류·같은 형태끼리 ml당 가격 오름차순(같으면 가격, 그다음 id). 함량 모름은 id 순. 범위 밖은 표시만 하고 순서에는 안 쓴다. */
export function compareValue(
  products: Product[],
  a: "vc" | "ret" | "nia",
  opts: ValueOpts,
): { forms: string[]; form: string | null; known: ValueRow[]; unknown: ValueRow[]; hidden: number; unknownHidden: number } {
  const inCat = products.filter((p) => p.cat === opts.cat && primaryAct(p) === a && formOf(p, a));
  const order = [...new Set(Object.values(FORM[a]))];
  const forms = [...new Set(inCat.map((p) => formOf(p, a)!.form))]
    .sort((x, y) => order.indexOf(x) - order.indexOf(y));
  const form = opts.form && forms.includes(opts.form) ? opts.form : forms[0] ?? null;

  const rowOf = (p: Product): ValueRow => {
    const f = formOf(p, a)!;
    return {
      product: p,
      ing: f.ing,
      form: f.form,
      perMl: p.ml ? Math.round(p.price / p.ml) : null,
      amount: amountText(p, f.ing),
      outOfRange: rangeOf(p, f.ing)?.inRange === false,
      judgement: judge(p, opts.on),
    };
  };

  // 입력 순서(DB 조회 순서)와 상관없이 같은 결과가 나오게 id 순으로 먼저 줄 세운다
  const mine = inCat.filter((p) => formOf(p, a)!.form === form).sort(byId);
  const knownAll = mine.filter((p) => isKnown(p, formOf(p, a)!.ing)).map(rowOf);
  // 「내 기준 통과만」은 함량 모름 목록에도 적용한다(함량 범위 필터는 함량을 모르니 적용할 수 없다)
  const unknownAll = mine.filter((p) => !isKnown(p, formOf(p, a)!.ing)).map(rowOf);
  const unknown = opts.passOnly ? unknownAll.filter((r) => r.judgement.level === "pass") : unknownAll;
  const known = knownAll
    .filter((r) => (!opts.passOnly || r.judgement.level === "pass") && (!opts.inRangeOnly || rangeOf(r.product, r.ing)?.inRange === true))
    .sort((x, y) => x.product.price / x.product.ml! - y.product.price / y.product.ml! || x.product.price - y.product.price || byId(x.product, y.product));
  return { forms, form, known, unknown, hidden: knownAll.length - known.length, unknownHidden: unknownAll.length - unknown.length };
}
