// 트러블 처치 (프로토타입 vCare): 지금 할 일, 하지 마세요, 약국·병원에서 물어볼 것. 집 처치 단계가 아니면 피부과 안내
import { useState } from "react";
import { useParams } from "react-router-dom";
import { CARE, type CareState } from "@core/mod.ts";
import { HowLink, HowSheet } from "../components/HowSheet";
import { Sec, TopBar } from "../components/layout";

export default function Care() {
  const { state = "" } = useParams();
  const [how, setHow] = useState(false);
  const c = Object.hasOwn(CARE, state) ? CARE[state as CareState] : undefined;
  if (!c) {
    return (
      <>
        <TopBar title="처치" />
        <main className="screen">
          <p className="note">모르는 상태예요. 검색에서 상태를 다시 골라 주세요.</p>
        </main>
      </>
    );
  }
  return (
    <>
      <TopBar title={c.t} />
      <main className="screen">
        <div className="ihead">
          <h2 style={{ fontSize: 24 }}>{c.t}</h2>
          <p>{c.d}</p>
        </div>
        {c.doctor
          ? (
            <div className="doctor">
              <b>피부과로 가세요</b>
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
        <p className="note">이전 리서치를 옮긴 예시예요. 진단을 대신하지 않아요. 붉기가 번지거나 2-3주가 지나도 그대로면 피부과에 가세요.</p>
        <HowLink onClick={() => setHow(true)} />
      </main>
      {how ? <HowSheet topic="care" onClose={() => setHow(false)} /> : null}
    </>
  );
}
