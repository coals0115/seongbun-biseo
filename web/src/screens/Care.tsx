// 트러블 났을 때 (프로토타입 vCare): 지금 할 일, 하지 마세요, 약국·병원에서 물어볼 것. 집에서 다룰 단계가 아니면 피부과 안내
import { useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { CARE, CARE_DRUG_NOTE, type CareState, CONCERN, type ConcernId, cosmeticIngsForCare, drugsForCare, type Product, TOPIC } from "@core/mod.ts";
import { HowLink, HowSheet } from "../components/HowSheet";
import { Sec, TopBar } from "../components/layout";
import { ProductList } from "../components/ProductRow";
import { useDrugs } from "../data/drugs";
import { ingAmountLine } from "../data/ingAmount";
import { sortHits } from "../data/search";
import { findIng, rowFit } from "../lib/fit";
import { glosser, withIGa } from "../lib/words";
import { useAppData } from "../state";

/** 트러블 안내가 고른 성분이 든 실제 약(식약처 허가정보). 목록도 이유도 없으면 아무것도 그리지 않는다 */
function DrugList({ state }: { state: CareState }) {
  const { drugs, loading, error } = useDrugs();
  const list = drugsForCare(state, drugs);
  const note = CARE_DRUG_NOTE[state];
  if (loading) return null;
  // 약 목록만 못 읽었을 때 구역이 말없이 사라지지 않게 한 줄로 알린다(나머지 안내는 그대로 쓸 수 있다)
  if (error) return <p className="note" role="status">약 목록을 불러오지 못했어요. 새로고침해 주세요.</p>;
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

const GO = (
  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="m9 5 7 7-7 7" />
  </svg>
);

/** 화장품으로 잇는 고민. 코어의 처치 → 화장품 길(cosmeticIngsForCare)이 여드름·트러블 고민 표에서 성분을 고른다 */
const CARE_CONCERN: ConcernId = "acne";
const TOP = 3;

/**
 * 성분으로 묶은 칸의 순서: 제외는 맨 뒤, 그다음 그 성분이 전성분 앞에 있는 제품(많이 든 제품)부터. 자리가 같으면 추천순 그대로.
 * 추천순만 쓰면 그 성분이 52번째에 든 제품이 다른 고민 성분 덕에 1위가 된다
 */
export function byPosition<T extends { p: Product; level: string }>(rows: T[], inci: string): T[] {
  const at = (p: Product) => {
    const w = findIng(p.inci, inci);
    return w ? p.inci.indexOf(w) : Infinity;
  };
  return rows
    .map((r, i) => ({ r, i, at: at(r.p) }))
    .sort((a, b) => Number(a.r.level === "out") - Number(b.r.level === "out") || a.at - b.at || a.i - b.i)
    .map((x) => x.r);
}

/**
 * 약 말고 화장품으로 이어 가는 길(설계서 4.5). 어떤 성분으로 이을지는 코어가 고민 표와 근거 정리에서 고른다(좁쌀 → 살리실산).
 * 성분을 주는 상태는 그 성분이 든 제품 3개를 추천순으로 바로 보이고, 성분을 주지 않는 상태는 제품을 권하지 않고 고민 화면으로 가는 한 줄만 둔다.
 * 그 성분이 든 제품이 하나도 없거나 아직 못 읽었으면 그리지 않는다
 */
function CosmeticLink({ state }: { state: CareState }) {
  const navigate = useNavigate();
  const { products, loading, rules } = useAppData();
  const ings = cosmeticIngsForCare(state);
  if (!ings.length) {
    return (
      <button type="button" className="carelink" onClick={() => navigate(`/concern/${CARE_CONCERN}`)}>
        <span>가라앉은 뒤의 관리는 {CONCERN[CARE_CONCERN].t} 고민에서 볼 수 있어요</span>
        {GO}
      </button>
    );
  }
  if (loading) return null;
  const g = glosser();
  const list = ings.map((x) => {
    const has = products.filter((p) => findIng(p.inci, x.inci));
    const top = byPosition(sortHits(has.map((p) => ({ p, byName: false, ...rowFit(p, rules, [CARE_CONCERN]) })), "best"), x.inci)
      .slice(0, TOP).map((r) => r.p);
    // 줄마다 묶은 성분을 이름으로 짚는다(「살리실산 · 함량 모름 · 전성분 3번째」)
    const why = Object.fromEntries(top.map((p) => [p.id, `${x.name} · ${ingAmountLine(p, [x.inci]) ?? "들어 있음"}`]));
    return { ...x, n: has.length, top, why };
  }).filter((x) => x.n > 0);
  if (!list.length) return null;
  return (
    <div>
      <Sec label="화장품으로 관리하려면" />
      {list.map((x) => {
        const r = TOPIC[x.topicId].range;
        return (
          <div className="carecos" key={x.inci}>
            <p className="fitline">
              <b>{x.name}</b> · {g(TOPIC[x.topicId].line)}
              {r ? ` 연구로 확인된 함량은 ${r.min === r.max ? r.min : `${r.min}-${r.max}`}${r.unit}예요.` : ""}
            </p>
            <ProductList products={x.top} concerns={[CARE_CONCERN]} why={x.why} focus={x.inci} label={`${withIGa(x.name)} 든 화장품`} />
            {x.n > x.top.length
              ? (
                <button type="button" className="btn-line" onClick={() => navigate(`/concern/${CARE_CONCERN}?ing=${encodeURIComponent(x.inci)}`)}>
                  {x.n}개 모두 보기
                </button>
              )
              : null}
          </div>
        );
      })}
      <p className="note listhint carecos-note">추천순으로 {TOP}개만 골랐어요. 화장품은 함량을 적지 않은 제품이 많아서, 줄마다 함량을 아는지 같이 적었어요.</p>
    </div>
  );
}

export default function Care() {
  const { state = "" } = useParams();
  const navigate = useNavigate();
  const [how, setHow] = useState(false);
  const c = Object.hasOwn(CARE, state) ? CARE[state as CareState] : undefined;
  if (!c) {
    return (
      <>
        <TopBar title="트러블 났을 때" />
        <main className="screen">
          <p className="note">이 상태는 아직 안내가 없어요. {CONCERN[CARE_CONCERN].t} 고민에서 상태를 다시 골라 주세요.</p>
          <button type="button" className="btn-line" onClick={() => navigate(`/concern/${CARE_CONCERN}`)}>상태 다시 고르기</button>
        </main>
      </>
    );
  }
  return (
    <>
      {/* 상태 이름은 본문 제목에 한 번만 쓴다 */}
      <TopBar title="트러블 났을 때" />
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
        <CosmeticLink state={state as CareState} />
        <p className="note">진단을 대신하지는 않아요. 붉은기가 번지거나 2-3주가 지나도 그대로면 피부과에 가 보세요.</p>
        <HowLink onClick={() => setHow(true)} />
      </main>
      {how ? <HowSheet topic="care" onClose={() => setHow(false)} /> : null}
    </>
  );
}
