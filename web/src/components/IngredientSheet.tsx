// 성분 설명 시트 (프로토타입 openIng). 성분 비서가 근거를 정리한 성분은 그 설명을, 나머지는 성분 사전 정보를 보여 준다
import { useNavigate } from "react-router-dom";
import { activeRules, ING, ruleMatches } from "@core/mod.ts";
import { useIngInfo } from "../data/ingInfo";
import { useAppData } from "../state";
import { Sheet } from "./layout";
import { GR, Grade } from "./verdict";

export function IngredientSheet({ name, onClose }: { name: string; onClose: () => void }) {
  const { rules } = useAppData();
  const navigate = useNavigate();
  const { info, loading, failed } = useIngInfo(name);
  const d = ING[name];
  const hit = activeRules(rules).find((r) => ruleMatches(r, name));
  return (
    <Sheet title={name} onClose={onClose}>
      {info?.en ? <p className="cite" style={{ margin: 0 }}>{info.en}</p> : null}
      {d
        ? (
          <>
            <p style={{ margin: 0, fontSize: 15 }}>{d.text}</p>
            <div style={{ display: "flex", gap: 10, alignItems: "center", flexWrap: "wrap" }}>
              <span className="cite">{d.source}</span>
              {d.grade ? <Grade n={d.grade} text={GR[d.grade]} /> : null}
            </div>
          </>
        )
        : null}
      {info?.purpose
        ? (
          <p style={{ margin: 0, fontSize: 15 }}>
            <b>하는 일</b> {info.purpose}
          </p>
        )
        : null}
      {info?.definition ? <p style={{ margin: 0, fontSize: 14, color: "var(--t2)" }}>{info.definition}</p> : null}
      {info?.source ? <span className="cite">{info.source}</span> : null}
      {!d && !info
        ? (
          <p style={{ margin: 0, fontSize: 15 }}>
            {loading
              ? "성분 사전에서 찾는 중이에요."
              : failed
              ? "성분 사전을 불러오지 못했어요. 잠시 뒤에 다시 눌러 주세요."
              : "성분 사전에 아직 설명이 없는 성분이에요."}
          </p>
        )
        : null}
      {d && failed ? <p className="note" style={{ margin: 0 }}>성분 사전을 불러오지 못해서 하는 일은 보여 드리지 못했어요.</p> : null}
      {hit
        ? (
          <div className="callout" style={{ background: "var(--fill)" }}>
            <span>
              내 기준 <b>{hit.label}</b>에 걸리는 성분이에요.
            </span>
          </div>
        )
        : null}
      <button
        type="button"
        className="btn-line"
        style={{ background: "var(--fill)", color: "var(--t1)" }}
        onClick={() => {
          onClose();
          navigate(`/ing/${encodeURIComponent(name)}`);
        }}
      >
        이 성분이 든 제품 보기
      </button>
    </Sheet>
  );
}
