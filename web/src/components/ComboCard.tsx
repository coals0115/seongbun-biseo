// 같이 쓸 때 지킬 것 카드 (프로토타입 comboHtml). 제품 화면과 화장대가 같이 쓴다
import { ACTN, EV, type Combo, type Product } from "@core/mod.ts";

export const SAFE = "같이 써도 돼요";

export function ComboCard(
  { c, keys, names, isNew }: {
    c: Combo & { productIds: string[] };
    keys: Product[];
    names: Map<string, Product>;
    isNew?: boolean;
  },
) {
  const sun = keys.some((p) => p.cat === "선크림");
  const act = c.id === "aha-sun" && !sun ? "저녁에 바르고, 선크림을 먼저 챙겨요" : c.act;
  return (
    <div className="cb" data-combo={c.id}>
      <div className="cbh">
        <span className="cbn">
          {c.b ? `${ACTN[c.a]} + ${ACTN[c.b]}` : ACTN[c.a]}
          {isNew ? <span className="newtag">새로 생김</span> : null}
        </span>
        <span className={`evi ${c.ev}`}>{EV[c.ev]}</span>
      </div>
      <span className="cba">{act}</span>
      <p className="cbc">흔히 하는 말: {c.claim}</p>
      <p>
        {c.say} <span className="cite">{c.src}</span>
      </p>
      <div className="cbm">
        <span className="ktag">{c.type}</span>
        <span>{c.productIds.map((id) => names.get(id)?.displayName ?? id).join(" · ")}</span>
      </div>
    </div>
  );
}
