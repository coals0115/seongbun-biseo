// 내 루틴에 넣으면(설계서 4.3의 5번): 아침·저녁 어디에 바르는지와, 담아 둔 제품과 같이 쓸 때 지킬 것.
// 요약 한 장의 「같이 쓸 때 지킬 것」 줄이 이 구역으로 내려온다(data-fit-jump="routine")
import { useNavigate } from "react-router-dom";
import { slotOf, whyOf, type Combo, type Product } from "@core/mod.ts";
import { ComboCard, SAFE } from "../ComboCard";
import { FIT_JUMP_ATTR } from "../FitCard";
import { Sec } from "../layout";

const SLOT = { am: "아침", pm: "저녁", both: "아침·저녁" } as const;

export function RoutineFit(
  { p, others, combos, names, inShelf }: {
    p: Product;
    /** 담아 둔 다른 제품 */
    others: Product[];
    combos: (Combo & { productIds: string[] })[];
    names: Map<string, Product>;
    inShelf: boolean;
  },
) {
  const navigate = useNavigate();
  const keep = combos.filter((c) => c.act !== SAFE).length;
  const fine = combos.length - keep;
  const has = others.length > 0;
  return (
    <div data-sec="routine" {...{ [FIT_JUMP_ATTR]: "routine" }}>
      <Sec label={inShelf ? "내 루틴에서" : "내 루틴에 넣으면"} btn={has || inShelf ? ["루틴 보기", () => navigate("/shelf")] : undefined} />
      <p className="fitline">
        <b>{SLOT[slotOf(p)]}</b> · {whyOf(p)}
        {[keep && `지킬 것 ${keep}개`, fine && `걱정 안 해도 되는 것 ${fine}개`].filter(Boolean).map((t) => " · " + t).join("")}
      </p>
      {combos.length
        ? (
          <div className="combos">
            {combos.map((c) => <ComboCard key={c.id} c={c} keys={[...others, p]} names={names} />)}
          </div>
        )
        : null}
      {!has
        ? (
          <p className="note sec-note">
            쓰는 제품을 담으면 같이 써도 되는지 알려 줘요.{" "}
            <button type="button" className="linkbtn" onClick={() => navigate("/shelf")}>지금 쓰는 제품 담기</button>
          </p>
        )
        : !combos.length
        ? <p className="note sec-note">내 루틴 제품과 같이 써도 괜찮아요.</p>
        : null}
    </div>
  );
}
