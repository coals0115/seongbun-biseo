// 성분 화면 (프로토타입 vTopic)
import { useState } from "react";
import { useParams, useSearchParams } from "react-router-dom";
import { TOPIC } from "@core/mod.ts";
import { useAppData } from "../state";
import { HowLink, HowSheet } from "../components/HowSheet";
import { Sec, TopBar } from "../components/layout";
import { ProductList } from "../components/ProductRow";
import { ValueCompare } from "../components/ValueCompare";
import { GR, Grade } from "../components/verdict";
import { sortedByVerdict } from "./sorted";

// 가성비 비교가 없는 성분(PDRN)의 제품 찾기: 이 전성분 이름이 든 제품
const TOPIC_INCI: Record<string, string> = { pdrn: "소듐디엔에이" };

export default function Topic() {
  const { id = "" } = useParams();
  const [qs] = useSearchParams();
  const { products, rules, loading, error } = useAppData();
  const [how, setHow] = useState(false);
  const t = TOPIC[id];
  if (!t) {
    return (
      <>
        <TopBar title="성분" />
        <main className="screen">
          <p className="note">이 성분은 아직 정리하지 못했어요. 물어보기에서 물어보세요.</p>
        </main>
      </>
    );
  }
  const rs = !t.act && TOPIC_INCI[id]
    ? sortedByVerdict(products.filter((p) => p.inci.includes(TOPIC_INCI[id])), rules)
    : [];
  return (
    <>
      <TopBar title="성분" />
      <main className="screen">
        <div className="ihead">
          <h2>{t.name}</h2>
          <div className="alias">{t.alias}</div>
          <p>{t.line}</p>
        </div>
        <div>
          <Sec label="어디에 근거가 있나요" />
          <div className="board">
            {t.rows.map(([use, n, d, s]) => (
              <div className="brow" key={use}>
                <span className="use">{use}</span>
                <Grade n={n} text={GR[n]} />
                <p>
                  {d} <span className="cite">{s}</span>
                </p>
              </div>
            ))}
          </div>
        </div>
        <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
          <p className="verdict-line">{t.sum}</p>
          <HowLink onClick={() => setHow(true)} />
        </div>
        {error ? <p className="note">제품을 불러오지 못했어요. 새로고침해 주세요.</p> : null}
        {loading ? <p className="note">제품을 불러오는 중이에요.</p> : t.act
          ? (
            <ValueCompare
              key={`${id}|${qs.get("cat") ?? ""}|${qs.get("form") ?? ""}`}
              topicId={id}
              initialCat={qs.get("cat") ?? undefined}
              initialForm={qs.get("form") ?? undefined}
            />
          )
          : (
            <div>
              <Sec label={`이 성분이 든 제품 ${rs.length}`} />
              <p className="count">{rs.filter((r) => r.j.level === "pass").length}개가 내 기준을 통과했어요.</p>
              <ProductList products={rs.map((r) => r.p)} />
            </div>
          )}
      </main>
      {how ? <HowSheet topic={id} onClose={() => setHow(false)} /> : null}
    </>
  );
}
