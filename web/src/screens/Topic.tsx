// 성분 화면 (프로토타입 vTopic)
import { useMemo, useState } from "react";
import { useParams, useSearchParams } from "react-router-dom";
import { spellingVariants, TOPIC } from "@core/mod.ts";
import { useAppData } from "../state";
import { HowLink, HowSheet } from "../components/HowSheet";
import { Sec, TopBar } from "../components/layout";
import { ProductResults } from "../components/ProductResults";
import { ValueCompare } from "../components/ValueCompare";
import { GR, Grade } from "../components/verdict";
import { glosser } from "../lib/words";

export default function Topic() {
  const { id = "" } = useParams();
  const [qs] = useSearchParams();
  const { products, loading, error } = useAppData();
  const [how, setHow] = useState(false);
  const t = TOPIC[id];
  // 가성비 비교가 없는 주제: 이 전성분 표기(표기 변형 포함)가 든 제품
  const hits = useMemo(() => {
    const want = new Set((TOPIC[id]?.inci ?? []).flatMap(spellingVariants));
    if (TOPIC[id]?.act || !want.size) return [];
    return products.filter((p) => p.inci.some((i) => want.has(i))).map((p) => ({ p, byName: true }));
  }, [products, id]);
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
  // 어려운 낱말(병변·위약·대조군)은 이 화면에서 처음 나올 때 쉬운 말을 붙인다. 글이 나오는 순서대로 부른다
  const g = glosser();
  return (
    <>
      <TopBar title="성분" />
      <main className="screen">
        <div className="ihead">
          <h2>{t.name}</h2>
          <div className="alias">{t.alias}</div>
          <p>{g(t.line)}</p>
        </div>
        <div>
          <Sec label="어디에 근거가 있나요" />
          <div className="board">
            {t.rows.map(([use, n, d, s]) => (
              <div className="brow" key={use}>
                <span className="use">{use}</span>
                <Grade n={n} text={GR[n]} />
                <p>
                  {g(d)} <span className="cite">{s}</span>
                </p>
              </div>
            ))}
          </div>
        </div>
        {t.range || t.caution
          ? (
            <div className="callout">
              {t.range ? <span><b>연구로 확인된 함량</b> {t.range.min === t.range.max ? t.range.min : `${t.range.min}-${t.range.max}`}{t.range.unit} · {g(t.range.note)}</span> : null}
              {t.caution ? <span><b>쓸 때</b> {g(t.caution)}</span> : null}
            </div>
          )
          : null}
        <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
          <p className="verdict-line">{g(t.sum)}</p>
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
            <ProductResults hits={hits} ings={t.inci} label="이 성분이 든 제품" empty={<p className="note">이 성분이 든 제품이 아직 없어요.</p>} />
          )}
      </main>
      {how ? <HowSheet topic={id} onClose={() => setHow(false)} /> : null}
    </>
  );
}
