// 성분 구성: 전성분이 하는 일(보습제·계면활성제·향료 등)별로 몇 개씩 들었는지. 성분 사전(식약처 + CosIng)을 읽는다
import { useState } from "react";
import { usePurposes } from "../data/ingInfo";
import { Sec } from "./layout";

const TOP = 8;

export function PurposeSummary({ inci, onPick }: { inci: string[]; onPick?: (name: string) => void }) {
  const { purposes, known, loading, failed } = usePurposes(inci);
  const [open, setOpen] = useState<string | null>(null);
  if (failed) {
    return (
      <div>
        <Sec label="성분 구성" />
        <p className="note">성분 사전을 불러오지 못했어요. 잠시 뒤에 다시 열어 주세요.</p>
      </div>
    );
  }
  if (loading || !purposes.length) return null;
  const shown = purposes.slice(0, TOP);
  const picked = purposes.find(([p]) => p === open);
  return (
    <div>
      <Sec label="성분 구성" />
      <div className="seg" role="group" aria-label="하는 일별 성분 수">
        {shown.map(([p, names]) => (
          <button key={p} type="button" aria-pressed={open === p} onClick={() => setOpen(open === p ? null : p)}>
            {p} <span style={{ opacity: .6 }}>{names.length}</span>
          </button>
        ))}
      </div>
      {picked
        ? (
          <div className="inci" style={{ marginTop: 10 }}>
            {picked[1].map((n) => (
              <span key={n}>
                <button type="button" onClick={() => onPick?.(n)}>{n}</button>{" "}
              </span>
            ))}
          </div>
        )
        : null}
      <p className="note" style={{ marginTop: 10 }}>
        전성분 {inci.length}개 중 성분 사전에서 하는 일을 찾은 {known}개를 셌어요. 한 성분이 여러 일을 하면 각각 세요.
      </p>
    </div>
  );
}
