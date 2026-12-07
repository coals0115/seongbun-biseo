// 성분 구성: 전성분이 무슨 일을 하려고 들어갔는지 쉬운 묶음(촉촉하게·질감 잡기…)별로 몇 개씩인지. 성분 사전(식약처 + CosIng)을 읽는다.
// 기본은 접어 두고 한 줄 요약만 보여 준다. 머리카락용 기능과 드문 기능은 「그 밖에」로 모은다(purposeEasy)
import { useState } from "react";
import { usePurposes } from "../data/ingInfo";
import { ETC_GROUP, groupPurposes } from "../data/purposeEasy";
import { Sec } from "./layout";

/** 접었을 때 한 줄에 보여 주는 묶음 수 */
const TOP = 3;

export function PurposeSummary({ inci, onPick }: { inci: string[]; onPick?: (name: string) => void }) {
  const { purposes, known, loading, failed } = usePurposes(inci);
  const [open, setOpen] = useState(false);
  const [pick, setPick] = useState<string | null>(null);
  if (failed) {
    return (
      <div>
        <Sec label="성분 구성" />
        <p className="note">성분 사전을 불러오지 못했어요. 잠시 뒤 다시 열어 주세요.</p>
      </div>
    );
  }
  if (loading || !purposes.length) return null;
  const groups = groupPurposes(purposes);
  const top = groups.filter((g) => g.group !== ETC_GROUP).slice(0, TOP);
  const picked = groups.find((g) => g.group === pick);
  return (
    <div>
      <div className="eyebrow">
        <span>성분 구성</span>
        <button type="button" aria-expanded={open} onClick={() => setOpen(!open)}>{open ? "접기" : "펼치기"}</button>
      </div>
      {!open
        ? (
          <p className="note" style={{ margin: 0 }}>
            {top.length ? top.map((g) => `${g.group} ${g.names.length}개`).join(" · ") : `${ETC_GROUP} ${groups[0].names.length}개`}
            {groups.length > top.length ? " 등" : ""}
          </p>
        )
        : (
          <>
            <div className="seg" role="group" aria-label="하는 일별 성분 수">
              {groups.map((g) => (
                <button key={g.group} type="button" aria-pressed={pick === g.group} onClick={() => setPick(pick === g.group ? null : g.group)}>
                  {g.group} <span style={{ opacity: .6 }}>{g.names.length}</span>
                </button>
              ))}
            </div>
            {picked
              ? (
                <>
                  <p className="note" style={{ margin: "10px 0 0" }}>
                    {picked.group === ETC_GROUP
                      ? "성분 사전에 머리카락용 제품에서 하는 일이나 드문 일만 적힌 성분이에요: " + picked.parts.map((p) => p.name).join(", ")
                      : [...new Set(picked.parts.map((p) => p.easy))].join(". ") + "."}
                  </p>
                  <div className="inci" style={{ marginTop: 6 }}>
                    {picked.names.map((n) => (
                      <span key={n}>
                        <button type="button" onClick={() => onPick?.(n)}>{n}</button>{" "}
                      </span>
                    ))}
                  </div>
                </>
              )
              : null}
            <p className="note" style={{ margin: "10px 0 0" }}>
              전성분 {inci.length}개 중 성분 사전에서 하는 일을 찾은 {known}개를 셌어요. 한 성분이 여러 일을 하면 각각 세요.
            </p>
          </>
        )}
    </div>
  );
}
