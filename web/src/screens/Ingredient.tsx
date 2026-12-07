// 성분 하나의 화면: 성분 사전 정보, 내 기준에 걸리는지, 이 성분이 든 제품
import { useCallback, useMemo, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import {
  activeRules,
  customRuleId,
  formIndex,
  ING,
  isCustomRuleId,
  ruleMatches,
  spellingVariants,
  TOPIC,
  topicOfInci,
  type RuleId,
} from "@core/mod.ts";
import { useIngInfo } from "../data/ingInfo";
import { useAppData } from "../state";
import { Sec, Toast, TopBar } from "../components/layout";
import { ProductResults } from "../components/ProductResults";
import { SAVE_FAIL } from "../components/pickers";
import { GR, Grade } from "../components/verdict";

export default function Ingredient() {
  const { name: rawName = "" } = useParams();
  const name = rawName.trim();
  const navigate = useNavigate();
  const { products, rules, setRule, loading, error } = useAppData();
  const { info, loading: infoLoading } = useIngInfo(name);
  const [toast, setToast] = useState<string | null>(null);
  const clearToast = useCallback(() => setToast(null), []);

  // 같은 성분의 다른 표기(에틸/에칠)도 같이 찾는다
  const hits = useMemo(() => {
    const want = new Set(spellingVariants(name));
    return products.filter((p) => p.inci.some((i) => want.has(i))).map((p) => ({ p, byName: true }));
  }, [products, name]);

  const d = ING[name];
  const f = formIndex(name);
  const topicId = f ? Object.keys(TOPIC).find((k) => TOPIC[k].act === f.act) : topicOfInci(name);
  const hit = activeRules(rules).find((r) => ruleMatches(r, name));
  const mine = hit && isCustomRuleId(hit.id) ? hit : null;

  const save = (id: RuleId, on: boolean, done: string) =>
    void setRule(id, on).then(() => setToast(done), () => setToast(SAVE_FAIL));

  return (
    <>
      <TopBar title="성분" />
      <main className="screen">
        <div className="ihead">
          <h2>{name}</h2>
          {info?.en ? <div className="alias">{info.en}</div> : null}
          {info?.purpose ? <p><b>하는 일</b> {info.purpose}</p> : null}
          {d
            ? (
              <p>
                {d.text} <span className="cite">{d.source}</span>
                {d.grade ? <>{" "}<Grade n={d.grade} text={GR[d.grade]} /></> : null}
              </p>
            )
            : null}
          {info?.definition ? <p style={{ fontSize: 14 }}>{info.definition}</p> : null}
          {info?.source ? <p style={{ fontSize: 13, color: "var(--t3)" }}>출처: {info.source}</p> : null}
          {!info && !d
            ? <p>{infoLoading ? "성분 사전에서 찾는 중이에요." : "성분 사전에 아직 설명이 없는 성분이에요. 든 제품은 아래에서 볼 수 있어요."}</p>
            : null}
        </div>

        {topicId
          ? (
            <button type="button" className="addbtn" onClick={() => navigate(`/topic/${topicId}`)}>
              {TOPIC[topicId].name} 근거와 가성비 비교 보기
            </button>
          )
          : null}

        <div>
          <Sec label="내 기준" />
          {hit
            ? (
              <p className="note" style={{ margin: 0 }}>
                내 기준 <b style={{ color: `var(--${hit.kind})` }}>{hit.label}</b>에 걸리는 성분이에요.
              </p>
            )
            : <p className="note" style={{ margin: 0 }}>내 기준에 걸리지 않는 성분이에요. 나한테 안 맞았다면 피할 성분으로 넣어 두세요.</p>}
          {mine
            ? (
              <button type="button" className="btn-line" style={{ marginTop: 10 }} onClick={() => save(mine.id, false, "피할 성분에서 뺐어요")}>
                피할 성분에서 빼기
              </button>
            )
            : !hit
            ? (
              <button
                type="button"
                className="btn-line"
                style={{ marginTop: 10 }}
                onClick={() => save(customRuleId(name, "out"), true, "피할 성분에 넣었어요. 이 성분이 든 제품은 제외로 보여요")}
              >
                피할 성분에 넣기
              </button>
            )
            : null}
        </div>

        {error ? <p className="note">제품을 불러오지 못했어요. 새로고침해 주세요.</p> : null}
        {loading
          ? <p className="note">제품을 불러오는 중이에요.</p>
          : (
            <ProductResults
              hits={hits}
              label="이 성분이 든 제품"
              empty={<p className="note">이 성분이 든 제품이 아직 없어요.</p>}
            />
          )}
      </main>
      {toast ? <Toast msg={toast} onDone={clearToast} /> : null}
    </>
  );
}
