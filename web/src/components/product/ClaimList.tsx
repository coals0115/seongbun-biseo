// 제품이 내세우는 말(설계서 4.3의 6번): 제품명에 붙은 홍보 문구마다 근거가 있는지. 계산은 코어의 claimsOf
import type { ClaimCheck } from "@core/mod.ts";
import { Sec } from "../layout";

const CEV = { yes: "근거 있음", none: "근거 없음·약함", law: "화장품에 쓸 수 없는 표현" } as const;

export function ClaimList({ claims }: { claims: ClaimCheck[] }) {
  if (!claims.length) return null;
  return (
    <div data-sec="claims">
      <Sec label="제품이 내세우는 말" />
      <div className="combos">
        {claims.map((o) => (
          <div className="cb" key={o.tag}>
            <div className="cbh">
              <span className="cbn">{o.tag}</span>
              <span className={`evi ${o.verdict === "yes" ? "yes" : ""}`}>{CEV[o.verdict]}</span>
            </div>
            <span className="cba">{o.title}</span>
            <p>
              {o.body} <span className="cite">{o.source}</span>
            </p>
          </div>
        ))}
      </div>
      <p className="note sec-foot">
        제품명에 붙은 홍보 문구를 확인했어요. 상세페이지 문구는 물어보기에 붙여 넣으면 확인해 드려요.
      </p>
    </div>
  );
}
