// 성분 설명 시트 (프로토타입 openIng). 맨 위에 쉬운 한 줄을 크게 보여 주고, 성분 사전 원문(정의·사전에 적힌 「하는 일」·출처)은 「자세히」로 접어 둔다.
// 쉬운 한 줄은 근거 정리가 있으면 그 요약, 없으면 사전의 「하는 일」을 쉬운 말로 바꾼 것(purposeEasy), 그것도 없으면 이름 끝말에서 알 수 있는 것
import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { activeRules, ING, ruleMatches, RULES } from "@core/mod.ts";
import { useIngInfo } from "../data/ingInfo";
import { easyFromName, easyPurposes } from "../data/purposeEasy";
import { useAppData } from "../state";
import { Sheet } from "./layout";
import { GR, Grade } from "./verdict";

const FRAG = RULES.find((r) => r.id === "frag");
const BIG = { margin: 0, fontSize: 17, fontWeight: 600, lineHeight: 1.45 } as const;
const SMALL = { margin: 0, fontSize: 14, color: "var(--t2)" } as const;

export function IngredientSheet({ name, onClose }: { name: string; onClose: () => void }) {
  const { rules } = useAppData();
  const navigate = useNavigate();
  const { info, loading, failed } = useIngInfo(name);
  const [more, setMore] = useState(false);
  const d = ING[name];
  const hit = activeRules(rules).find((r) => ruleMatches(r, name));
  const ps = easyPurposes(info?.purpose);
  const fromName = easyFromName(name, !!FRAG && ruleMatches(FRAG, name));
  // 맨 위 한 줄에 쓴 「하는 일」은 아래 「이런 일로도 넣어요」에서 뺀다
  const lead = d ? null : ps.main[0] ?? null;
  const rest = [...new Set(ps.main.filter((p) => p !== lead).map((p) => p.group))].filter((g) => g !== lead?.group);
  const hair = ps.hair.map((p) => p.group);
  const hasDict = !!info && !!(info.en || info.purpose || info.definition || info.source);
  return (
    <Sheet title={name} onClose={onClose}>
      {d
        ? (
          <>
            <p style={BIG}>{d.text}</p>
            <div style={{ display: "flex", gap: 10, alignItems: "center", flexWrap: "wrap" }}>
              <span className="cite">{d.source}</span>
              {d.grade ? <Grade n={d.grade} text={GR[d.grade]} /> : null}
            </div>
          </>
        )
        : lead
        ? <p style={BIG}>{lead.easy}</p>
        : ps.hair.length
        ? <p style={BIG}>머리카락용 제품에서 {ps.hair[0].easy}</p>
        : loading
        ? <p style={{ margin: 0, fontSize: 15 }}>성분 사전에서 찾는 중이에요.</p>
        : fromName
        ? (
          <>
            <p style={BIG}>{fromName}</p>
            <p style={SMALL}>
              {failed ? "성분 사전을 불러오지 못해서 넣는 이유는 보여 드리지 못했어요." : "왜 넣는지는 성분 사전에 아직 설명이 없어요."}
            </p>
          </>
        )
        : (
          <p style={{ margin: 0, fontSize: 15 }}>
            {failed
              ? "성분 사전을 불러오지 못했어요. 잠시 뒤에 다시 눌러 주세요."
              : info
              ? "쉬운 설명이 아직 없어요. 성분 사전에 적힌 내용은 「자세히」에서 볼 수 있어요."
              : "성분 사전에 아직 설명이 없는 성분이에요."}
          </p>
        )}
      {(d ? ps.main.length : rest.length)
        ? <p style={SMALL}>{d ? "제품에서 하는 일" : "이런 일로도 넣어요"}: {(d ? [...new Set(ps.main.map((p) => p.group))] : rest).join(", ")}</p>
        : null}
      {hair.length && (d || lead) ? <p style={SMALL}>머리카락용 제품에서는: {hair.join(", ")}</p> : null}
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
      {hasDict
        ? (
          <>
            <button type="button" className="how" aria-expanded={more} onClick={() => setMore(!more)}>
              {more ? "자세히 접기" : "자세히"}
            </button>
            {more
              ? (
                <>
                  {info?.en ? <p style={SMALL}>영문 이름: {info.en}</p> : null}
                  {info?.purpose ? <p style={SMALL}>사전에 적힌 하는 일: {info.purpose}</p> : null}
                  {info?.definition ? <p style={SMALL}>사전의 정의: {info.definition}</p> : null}
                  {info?.source ? <span className="cite" style={{ whiteSpace: "normal" }}>{info.source}</span> : null}
                </>
              )
              : null}
          </>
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
