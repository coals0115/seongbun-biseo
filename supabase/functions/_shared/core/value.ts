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

/** 같은 종류·같은 형태끼리 ml당 가격 오름차순. 범위 밖은 표시만 하고 순서에는 안 쓴다. */
export function compareValue(
  products: Product[],
  a: "vc" | "ret" | "nia",
  opts: ValueOpts,
): { forms: string[]; form: string | null; known: ValueRow[]; unknown: ValueRow[]; hidden: number } {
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

  const mine = inCat.filter((p) => formOf(p, a)!.form === form);
  const knownAll = mine.filter((p) => isKnown(p, formOf(p, a)!.ing)).map(rowOf);
  const unknown = mine.filter((p) => !isKnown(p, formOf(p, a)!.ing)).map(rowOf);
  const known = knownAll
    .filter((r) => (!opts.passOnly || r.judgement.level === "pass") && (!opts.inRangeOnly || rangeOf(r.product, r.ing)?.inRange === true))
    .sort((x, y) => x.perMl! - y.perMl!);
  return { forms, form, known, unknown, hidden: knownAll.length - known.length };
}
