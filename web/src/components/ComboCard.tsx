// 같이 쓸 때 지킬 것 카드 (프로토타입 comboHtml). 제품 화면과 화장대가 같이 쓴다
import { ACTN, EV, type Combo, type Evidence, type Product } from "@core/mod.ts";

export const SAFE = "같이 써도 돼요";

// 배지는 카드의 「흔히 하는 말」에 근거가 있는지를 말한다. 「반증됨」만 떼어 놓으면 무엇이 틀렸다는 건지 알 수 없어 대상을 밝힌다
const EV_TEXT: Record<Evidence, string> = { ...EV, refuted: "흔한 말은 틀림" };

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
        <span className={`evi ${c.ev}`}>{EV_TEXT[c.ev]}</span>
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
