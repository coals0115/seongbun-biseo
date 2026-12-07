// 가성비 비교 (프로토타입 cmpView): 종류 → 형태 → 함량 확인됨(ml당 가격순) / 함량 모름
import { useMemo, useState } from "react";
import { useLocation } from "react-router-dom";
import { compareValue, formOf, GOSI, primaryAct, RANGE, TOPIC, type Product } from "@core/mod.ts";
import { readView, writeView } from "../data/recentSearch";
import { useAppData } from "../state";
import { ProductList } from "./ProductRow";
import { Sec } from "./layout";
import { perMlText } from "./verdict";

type Act = "vc" | "ret" | "nia";

export function rangeNote(ing: string): string {
  const r = RANGE[ing];
  if (r) {
    return `* 표시는 이 함량으로 시험한 연구가 없다는 뜻이에요. 효과가 없다는 뜻은 아니에요. 연구로 확인된 함량은 ${r[0]}-${r[1]}%예요(${r[2]}).`;
  }
  return GOSI[ing] ? `이 형태는 식약처가 기능성 화장품에 정한 함량(${GOSI[ing]})을 기준으로 봐요.` : "";
}

/** 이 활성 성분이 주 성분인 제품들의 종류(처음 나온 순서) */
export function catsOf(products: Product[], a: Act): string[] {
  return [...new Set(products.filter((p) => primaryAct(p) === a && formOf(p, a)).map((p) => p.cat))];
}

interface Picked {
  key: string;
  cat?: string;
  form?: string;
  pass: boolean;
  inRange: boolean;
}

/** 이 방문 기록 칸에서 골라 둔 것. 없으면 주소로 받은 처음 값 */
function loadPick(key: string, cat?: string, form?: string): Picked {
  const v = readView(key);
  return {
    key,
    cat: typeof v.cat === "string" && v.cat ? v.cat : cat,
    form: typeof v.form === "string" && v.form ? v.form : form,
    pass: typeof v.pass === "boolean" ? v.pass : true,
    inRange: typeof v.inRange === "boolean" ? v.inRange : false,
  };
}

export function ValueCompare(
  { topicId, initialCat, initialForm }: { topicId: string; initialCat?: string; initialForm?: string },
) {
  const T = TOPIC[topicId];
  const a = T.act as Act;
  const { products, rules } = useAppData();
  const cats = useMemo(() => catsOf(products, a), [products, a]);
  // 제품을 보고 뒤로 오면 같은 방문 기록 칸(location.key)으로 돌아온다. 고른 종류·형태·조건을 그 칸에 둔다
  const loc = useLocation();
  const vkey = `${loc.key}|${loc.pathname}${loc.search}|value:${topicId}`;
  const [state, setState] = useState(() => loadPick(vkey, initialCat, initialForm));
  let pick = state;
  if (pick.key !== vkey) {
    pick = loadPick(vkey, initialCat, initialForm);
    setState(pick);
  }
  const update = (patch: Partial<Omit<Picked, "key">>) => {
    const next = { ...pick, ...patch };
    setState(next);
    writeView(vkey, { cat: next.cat ?? "", form: next.form ?? "", pass: next.pass, inRange: next.inRange });
  };
  const { cat: catPick, form: formPick, pass, inRange } = pick;
  const setCat = (c: string) => update({ cat: c });
  const setForm = (f: string) => update({ form: f });
  const setPass = (v: boolean) => update({ pass: v });
  const setInRange = (v: boolean) => update({ inRange: v });
  // 켜 둔 기준이 하나도 없으면 「통과」는 안전 규칙만 본 결과다
  const passLabel = rules.size ? "통과만 보기" : "안전 규칙 통과만 보기";

  const cat = catPick && cats.includes(catPick) ? catPick : cats.includes("세럼") ? "세럼" : cats[0];
  const r = compareValue(products, a, { cat, form: formPick, on: rules, passOnly: pass, inRangeOnly: inRange });
  const best = r.known[0];

  const why: Record<string, string> = {};
  for (const x of r.known) why[x.product.id] = `${x.amount}${x.outOfRange ? "*" : ""} · ${perMlText(x.perMl!)}`;
  // 함량을 모르면 가성비를 계산하지 않으므로 ml당 가격도 쓰지 않는다
  const whyUnknown: Record<string, string> = {};
  for (const x of r.unknown) whyUnknown[x.product.id] = "함량 모름";
  const note = best ? rangeNote(best.ing) : "";

  return (
    <div>
      <Sec label={`가성비 비교 · ${T.name}`} />
      <div className="seg" style={{ marginBottom: 8 }}>
        {cats.map((c) => (
          <button key={c} type="button" aria-pressed={cat === c} onClick={() => setCat(c)}>{c}</button>
        ))}
      </div>
      {r.forms.length > 1
        ? (
          <>
            <div className="seg" style={{ marginBottom: 8 }}>
              {r.forms.map((f) => (
                <button key={f} type="button" aria-pressed={r.form === f} onClick={() => setForm(f)}>{f}</button>
              ))}
            </div>
            <p className="note" style={{ margin: "0 0 8px" }}>형태가 다르면 같은 함량이어도 효과가 달라서 따로 비교해요.</p>
          </>
        )
        : null}
      <div className="seg" style={{ marginBottom: 10 }}>
        <button type="button" aria-pressed={pass} onClick={() => setPass(!pass)}>{passLabel}</button>
        <button type="button" aria-pressed={inRange} onClick={() => setInRange(!inRange)}>연구된 함량만 보기</button>
      </div>
      <p className="fitline">
        {best
          ? (
            <>
              함량이 확인된 {r.form} {cat} 중 ml당 가장 싼 제품: <b>{best.product.displayName}</b>, {perMlText(best.perMl!)}
            </>
          )
          : "맞는 제품이 없어요. 위에서 켠 버튼을 꺼 보세요."}
      </p>
      {r.known.length
        ? (
          <>
            <ProductList products={r.known.map((x) => x.product)} why={why} label="함량 확인됨" />
            {note ? <p className="note" style={{ marginTop: 8 }}>{note}</p> : null}
          </>
        )
        : null}
      {r.hidden ? <p className="note" style={{ marginTop: 8 }}>위에서 켠 버튼 때문에 안 보이는 제품 {r.hidden}개</p> : null}
      {r.unknown.length
        ? (
          <div style={{ marginTop: 18 }}>
            <Sec label={`함량 모름 ${r.unknown.length}`} />
            <p className="note" style={{ margin: "-4px 0 8px" }}>
              함량을 적지 않았고 기능성 화장품도 아니라서 가성비를 계산할 수 없어요. 이 {r.form} {cat} {r.known.length + r.hidden + r.unknown.length + r.unknownHidden}개 중 {r.unknown.length}개예요.
            </p>
            <ProductList products={r.unknown.map((x) => x.product)} why={whyUnknown} dim label="함량 모름" />
          </div>
        )
        : null}
    </div>
  );
}
