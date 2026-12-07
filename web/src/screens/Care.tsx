// 트러블 처치 (프로토타입 vCare): 지금 할 일, 하지 마세요, 약국·병원에서 물어볼 것. 집 처치 단계가 아니면 피부과 안내
import { useState } from "react";
import { useParams } from "react-router-dom";
import { CARE, CARE_DRUG_NOTE, type CareState, drugsForCare } from "@core/mod.ts";
import { HowLink, HowSheet } from "../components/HowSheet";
import { Sec, TopBar } from "../components/layout";
import { useDrugs } from "../data/drugs";

/** 판정표가 고른 성분이 든 실제 약(식약처 허가정보). 목록도 이유도 없으면 아무것도 그리지 않는다 */
function DrugList({ state }: { state: CareState }) {
  const { drugs, loading, error } = useDrugs();
  const list = drugsForCare(state, drugs);
  const note = CARE_DRUG_NOTE[state];
  if (loading) return null;
  // 약 목록만 못 읽었을 때 구역이 말없이 사라지지 않게 한 줄로 알린다(나머지 처치 안내는 그대로 쓸 수 있다)
  if (error) return <p className="note" role="status">약 목록을 불러오지 못했어요. 새로고침하면 다시 읽어요.</p>;
  if (!list.length) return note ? <p className="note">{note}</p> : null;
  return (
    <div>
      <Sec label="약국에서 살 수 있는 약 (식약처 허가)" />
      {list.length
        ? (
          <div className="ask-ph drugs">
            {list.map((d) => (
              <div key={d.id}>
                <div className="ing-line">
                  <b>{d.name}</b>
                  <span className="cite">{d.class}</span>
                </div>
                <p>{d.company} · {d.ingredients}</p>
              </div>
            ))}
          </div>
        )
        : null}
      {note ? <p className="note">{note}</p> : null}
      {list.length ? <p className="note">식약처 허가 정보에서 바르는 일반의약품만 골랐어요. 사기 전에 약사와 한 번 확인해 보세요.</p> : null}
    </div>
  );
}

export default function Care() {
  const { state = "" } = useParams();
  const [how, setHow] = useState(false);
  const c = Object.hasOwn(CARE, state) ? CARE[state as CareState] : undefined;
  if (!c) {
    return (
      <>
        <TopBar title="처치" />
        <main className="screen">
          <p className="note">이 상태는 아직 안내가 없어요. 검색에서 상태를 다시 골라 주세요.</p>
        </main>
      </>
    );
  }
  return (
    <>
      {/* 상태 이름은 본문 제목에 한 번만 쓴다 */}
      <TopBar title="트러블 처치" />
      <main className="screen">
        <div className="ihead">
          <h2 style={{ fontSize: 24 }}>{c.t}</h2>
          <p>{c.d}</p>
        </div>
        {c.doctor
          ? (
            <div className="doctor">
              <b>피부과 진료를 받아 보세요</b>
              <span>{c.doctor}</span>
            </div>
          )
          : null}
        <div>
          <Sec label="지금 할 일" />
          <div className="plan">
            <ol>
              {c.steps.map(([t, d]) => (
                <li key={t}>
                  <div>
                    <b>{t}</b>
                    <p>{d}</p>
                  </div>
                </li>
              ))}
            </ol>
          </div>
        </div>
        <div className="dont">
          <b>하지 마세요</b>
          <span>{c.dont}</span>
        </div>
        {c.asks.length
          ? (
            <div>
              <Sec label="약국·병원에서 이렇게 물어보세요" />
              <div className="ask-ph">
                {c.asks.map(([n, d, src]) => (
                  <div key={n}>
                    <div className="ing-line">
                      <b>{n}</b>
                      <span className="cite">{src}</span>
                    </div>
                    <p>{d}</p>
                  </div>
                ))}
              </div>
            </div>
          )
          : null}
        <DrugList state={state as CareState} />
        <p className="note">진단을 대신하지는 않아요. 붉은기가 번지거나 2-3주가 지나도 그대로면 피부과에 가 보세요.</p>
        <HowLink onClick={() => setHow(true)} />
      </main>
      {how ? <HowSheet topic="care" onClose={() => setHow(false)} /> : null}
    </>
  );
}
