// 성분 설명 시트 (프로토타입 openIng)
import { ING, RULES } from "@core/mod.ts";
import { useAppData } from "../state";
import { Sheet } from "./layout";
import { GR, Grade } from "./verdict";

export function IngredientSheet({ name, onClose }: { name: string; onClose: () => void }) {
  const { rules } = useAppData();
  const d = ING[name] ?? { text: "성분사전에 아직 설명이 없는 성분이에요.", source: "성분사전" };
  const hit = RULES.find((r) => rules.has(r.id) && r.hits.includes(name));
  return (
    <Sheet title={name} onClose={onClose}>
      <p style={{ margin: 0, fontSize: 15 }}>{d.text}</p>
      <div style={{ display: "flex", gap: 10, alignItems: "center", flexWrap: "wrap" }}>
        <span className="cite">{d.source}</span>
        {d.grade ? <Grade n={d.grade} text={GR[d.grade]} /> : null}
      </div>
      {hit
        ? (
          <div className="callout" style={{ background: "var(--fill)" }}>
            <span>
              내 기준 <b>{hit.label}</b>에 걸리는 성분이에요.
            </span>
          </div>
        )
        : null}
    </Sheet>
  );
}
