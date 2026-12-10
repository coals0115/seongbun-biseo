// 성분 화면(설계서 4.4): 이 성분이 무엇이고, 나와 어떤 관계이고, 어디에 근거가 있고, 어느 제품에 들었는지 한 화면에서 본다.
// 옛 근거 화면(/topic/:id)이 여기로 들어왔다. 근거 정리가 없는 성분은 같은 틀에서 없는 구역만 빠진다
import { useCallback, useMemo, useState } from "react";
import { useNavigate, useParams, useSearchParams } from "react-router-dom";
import {
  ACT,
  activeRules,
  commonNameOf,
  CONCERN,
  customRuleId,
  formIndex,
  ING,
  isCustomRuleId,
  ruleMatches,
  spellingVariants,
  TOPIC,
  type RuleId,
} from "@core/mod.ts";
import { useIngInfo } from "../data/ingInfo";
import { useAppData } from "../state";
import { HowLink, HowSheet } from "../components/HowSheet";
import { easyLead, ruleHitText, topicIdFor } from "../components/IngredientSheet";
import { Fold, Sec, Toast, TopBar } from "../components/layout";
import { ProductResults } from "../components/ProductResults";
import { SAVE_FAIL } from "../components/pickers";
import { ValueCompare } from "../components/ValueCompare";
import { FitMark, GR, Grade } from "../components/verdict";
import { concernEvidence } from "../lib/concernEvidence";
import { findIng } from "../lib/fit";
import { glosser, ingLabel } from "../lib/words";

const rangeText = (r: { min: number; max: number; unit: string }) => `${r.min === r.max ? r.min : `${r.min}-${r.max}`}${r.unit}`;

export default function Ingredient() {
  const { name: rawName = "" } = useParams();
  const name = rawName.normalize("NFC").trim();
  const [qs] = useSearchParams();
  const navigate = useNavigate();
  const { products, rules, concerns, setRule, loading, error } = useAppData();
  const { info, loading: infoLoading, failed: infoFailed } = useIngInfo(name);
  const [toast, setToast] = useState<string | null>(null);
  const [how, setHow] = useState(false);
  const clearToast = useCallback(() => setToast(null), []);

  const topicId = topicIdFor(name);
  const T = topicId ? TOPIC[topicId] : null;
  const f = formIndex(name);

  // 같은 성분의 다른 표기(에틸/에칠)도 같이 찾는다. 가성비 주제는 ValueCompare 가 제품을 고른다
  const hits = useMemo(() => {
    if (T?.act) return [];
    const want = new Set(spellingVariants(name));
    return products.filter((p) => p.inci.some((i) => want.has(i))).map((p) => ({ p, byName: false }));
  }, [products, name, T]);
  // 같은 근거 정리에 묶인 다른 표기(병풀추출물 ↔ 마데카소사이드). 든 제품이 있는 것만 길을 낸다
  const siblings = useMemo(() => {
    const others = (T?.inci ?? []).filter((i) => i !== name);
    if (!others.length || loading) return [];
    return others.filter((i) => products.some((p) => findIng(p.inci, i)));
  }, [T, name, products, loading]);

  const d = ING[name];
  const hit = activeRules(rules).find((r) => ruleMatches(r, name));
  const mine = hit && isCustomRuleId(hit.id) ? hit : null;
  const myConcerns = concerns.filter((c) => CONCERN[c].ings.some((i) => findIng([name], i)));
  const blank = !rules.size && !concerns.length;

  const save = (id: RuleId, on: boolean, done: string) =>
    void setRule(id, on).then(() => setToast(done), () => setToast(SAVE_FAIL));
  const addBtn = (
    <button
      type="button"
      className="textbtn"
      onClick={() => save(customRuleId(name, "out"), true, "피하고 싶은 성분에 넣었어요. 이 성분이 든 제품은 제외로 보여요")}
    >
      피하고 싶은 성분에 넣기
    </button>
  );

  // 화면마다 「살리실산」/「살리실릭애씨드」로 다르게 불러서, 제목은 흔한 이름을 앞에, 전성분 표기를 괄호로 적는다
  const common = commonNameOf(name);
  // 유도체·다른 형태는 어느 근거 정리에 드는지 이름 아래에 적는다(「비타민C · 유도체」)
  const formOfTopic = T?.act && f && ACT[T.act][0] !== name ? `${T.name} · ${f.form}` : null;
  const alias = [formOfTopic, info?.en].filter(Boolean).join(" · ");
  const easy = easyLead(name, info?.purpose);
  // 어려운 낱말(병변·위약·대조군)은 이 화면에서 처음 나올 때 쉬운 말을 붙인다. 글이 나오는 순서대로 부른다
  const g = glosser();
  const ev = myConcerns.map((c) => concernEvidence(c, name)).find(Boolean) ?? null;
  const hasDict = !!info && !!(info.purpose || info.definition || info.source);

  return (
    <>
      <TopBar title="성분" />
      <main className="screen" key={name}>
        <div className="ihead">
          <h2>{ingLabel(name, common)}</h2>
          {alias ? <div className="alias">{alias}</div> : null}
          {T
            ? (
              <>
                <p className="ihead-line">{g(T.line)}</p>
                <p className="ihead-grade"><Grade n={T.home[0]} text={T.home[1]} /></p>
              </>
            )
            : d
            ? (
              <>
                <p className="ihead-line">{d.text}</p>
                <p className="ihead-grade">
                  <span className="cite">{d.source}</span>
                  {d.grade ? <Grade n={d.grade} text={GR[d.grade]} /> : null}
                </p>
              </>
            )
            : (
              <>
                {easy.line ? <p className="ihead-line">{easy.line}</p> : null}
                {infoLoading
                  ? <p>성분 사전에서 찾는 중이에요.</p>
                  : infoFailed
                  ? <p>성분 사전을 불러오지 못했어요. 새로고침해 주세요.</p>
                  : !info
                  ? <p>성분 사전에 아직 설명이 없는 성분이에요. 든 제품은 아래에서 볼 수 있어요.</p>
                  : !easy.line
                  ? <p>쉬운 설명이 아직 없어요. 성분 사전에 적힌 내용은 아래에서 볼 수 있어요.</p>
                  : null}
              </>
            )}
        </div>

        <section className="irel" aria-label="나와의 관계">
          {hit
            ? (
              <>
                <p className="irel-line">
                  <FitMark kind="bad" level={hit.kind} />
                  <span>{ruleHitText(hit)}</span>
                </p>
                {mine
                  ? (
                    <button type="button" className="textbtn" onClick={() => save(mine.id, false, "피하고 싶은 성분에서 뺐어요")}>
                      피하고 싶은 성분에서 빼기
                    </button>
                  )
                  : null}
              </>
            )
            : myConcerns.length
            ? (
              <>
                <p className="irel-line">
                  <FitMark kind="good" />
                  <span>
                    내 고민 {myConcerns.map((c) => CONCERN[c].t).join(", ")}에 쓰는 성분이에요
                    {ev ? <small>{ev.use} <Grade n={ev.grade} text={GR[ev.grade]} /></small> : null}
                  </span>
                </p>
                {addBtn}
              </>
            )
            : blank
            ? (
              <>
                <p className="irel-line">
                  <FitMark kind="unknown" />
                  <span>고민을 고르면 나와 어떤 관계인지 알려 줘요</span>
                </p>
                <div className="irel-acts">
                  <button type="button" className="textbtn" onClick={() => navigate("/concern")}>고민 고르기</button>
                  {addBtn}
                </div>
              </>
            )
            : (
              <>
                <p className="irel-line">
                  <span>내 고민이나 피하고 싶은 것과 상관없는 성분이에요</span>
                </p>
                {addBtn}
              </>
            )}
        </section>

        {T
          ? (
            <div>
              <Sec label="어디에 근거가 있나요" />
              <div className="board">
                {T.rows.map(([use, n, text, source]) => (
                  <div className="brow" key={use}>
                    <span className="use">{use}</span>
                    <Grade n={n} text={GR[n]} />
                    <p>
                      {g(text)} <span className="cite">{source}</span>
                    </p>
                  </div>
                ))}
              </div>
              {siblings.length
                ? (
                  <div className="isib">
                    <p className="note">{T.name} 근거 정리에 같이 묶인 성분</p>
                    <div className="seg scroll" role="group" aria-label={`${T.name} 근거 정리에 같이 묶인 성분`}>
                      {siblings.map((i) => (
                        <button key={i} type="button" onClick={() => navigate(`/ing/${encodeURIComponent(i)}`)}>{i}</button>
                      ))}
                    </div>
                  </div>
                )
                : null}
            </div>
          )
          : null}

        {T
          ? (
            <div className="isum">
              <p className="verdict-line">{g(T.sum)}</p>
              {T.range || T.caution
                ? (
                  <dl>
                    {T.range
                      ? (
                        <div>
                          <dt>연구로 확인된 함량</dt>
                          <dd><b>{rangeText(T.range)}</b> · {g(T.range.note)}</dd>
                        </div>
                      )
                      : null}
                    {T.caution
                      ? (
                        <div>
                          <dt>쓸 때</dt>
                          <dd>{g(T.caution)}</dd>
                        </div>
                      )
                      : null}
                  </dl>
                )
                : null}
              <HowLink onClick={() => setHow(true)} />
            </div>
          )
          : null}

        {error ? <p className="note">제품을 불러오지 못했어요. 새로고침해 주세요.</p> : null}
        {loading
          ? <p className="note">제품을 불러오는 중이에요.</p>
          : T?.act
          ? (
            <ValueCompare
              key={`${topicId}|${qs.get("cat") ?? ""}|${qs.get("form") ?? ""}`}
              topicId={topicId!}
              initialCat={qs.get("cat") ?? undefined}
              initialForm={qs.get("form") ?? f?.form}
            />
          )
          : (
            <ProductResults
              hits={hits}
              ings={[name]}
              label="이 성분이 든 제품"
              empty={<p className="note">이 성분이 든 제품이 아직 없어요.</p>}
            />
          )}

        {hasDict
          ? (
            <div>
              {/* 머리에서 이미 쉬운 한 줄을 말했으면(근거 정리가 없는 성분) 접힌 줄에 되풀이하지 않는다 */}
              <Fold title="성분 사전" summary={(T || d) && easy.fromPurpose ? easy.line : undefined}>
                {(T || d) && easy.fromPurpose ? <p className="idict">{easy.line}</p> : null}
                {info!.purpose ? <p className="idict"><b>사전에 적힌 하는 일</b> {info!.purpose}</p> : null}
                {info!.definition ? <p className="idict"><b>사전의 정의</b> {info!.definition}</p> : null}
                {info!.source ? <span className="cite idict-src">{info!.source}</span> : null}
              </Fold>
            </div>
          )
          : null}
      </main>
      {how && topicId ? <HowSheet topic={topicId} onClose={() => setHow(false)} /> : null}
      {toast ? <Toast msg={toast} onDone={clearToast} /> : null}
    </>
  );
}
