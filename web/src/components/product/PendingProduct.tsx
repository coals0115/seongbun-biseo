// 「전성분 준비 중」 제품 화면(설계서 4.10): 올리브영 목록에는 있지만 전성분을 아직 못 받은 제품.
// 확인하지 못했다는 것을 숨기지 않고, 바로 할 수 있는 일(전성분 넣기)을 준다. 담기 막대는 그리지 않는다.
// 이 탭에서 전성분을 넣어 확인한 적이 있으면(checked.ts) 그 결과를 이 제품의 요약 한 장으로 보여 준다
import { useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { activeRules, judgeInci } from "@core/mod.ts";
import type { PendingProduct as Pending } from "../../data/pending";
import { sortHits } from "../../data/search";
import { findIng, fitOf, rowFit } from "../../lib/fit";
import { useAppData } from "../../state";
import { FitCard } from "../FitCard";
import { IngredientSheet } from "../IngredientSheet";
import { Sec, TopBar } from "../layout";
import { ProductList } from "../ProductRow";
import { QuickProfile } from "../QuickProfile";
import { readChecked } from "./checked";
import { HitSheet, hitsOf } from "./HitSheet";
import { InciPanel } from "./InciPanel";
import { PendingArt, ProductHead } from "./ProductHead";

export function PendingProduct({ pend }: { pend: Pending }) {
  const navigate = useNavigate();
  const { products, rules, concerns, profileReady } = useAppData();
  const [ing, setIng] = useState<string | null>(null);
  const [why, setWhy] = useState<string | null>(null);
  const checked = useMemo(() => readChecked(pend.id), [pend.id]);
  const done = checked && checked.inci.length >= 2 ? checked : null;

  const j = useMemo(() => (done ? judgeInci(done.inci, activeRules(rules)) : null), [done, rules]);
  const fit = useMemo(() => (done ? fitOf({ inci: done.inci, rules, concerns, pct: done.pct }) : null), [done, rules, concerns]);
  const mine = useMemo(
    () => new Set(done && fit ? fit.concernIngs.map((i) => findIng(done.inci, i)).filter((x): x is string => !!x) : []),
    [done, fit],
  );
  const open = (name: string) => (j && hitsOf(j, name).length ? setWhy(name) : setIng(name));

  // 같은 종류에서 이미 확인한 제품 3개(추천순)
  const same = useMemo(
    () =>
      sortHits(products.filter((p) => p.cat === pend.cat).map((p) => ({ p, byName: false, ...rowFit(p, rules, concerns) })), "best")
        .slice(0, 3)
        .map((r) => r.p),
    [products, pend.cat, rules, concerns],
  );
  const checkUrl = `/check?for=${encodeURIComponent(pend.id)}`;

  return (
    <>
      <TopBar title="제품" />
      <main className="screen">
        <ProductHead art={<PendingArt p={pend} />} name={pend.name.replace(/^(\s*\[[^\]]*\]\s*)+/, "").trim() || pend.name} brand={pend.brand} meta={[pend.cat]} price={pend.price} />

        {done && fit
          ? (
            <>
              <FitCard fit={fit} onIngredient={open} />
              {profileReady === false ? null : <QuickProfile />}
              <InciPanel inci={done.inci} rules={rules} mine={mine} pct={done.pct} onPick={open} />
              <div className="pend-mine">
                <p className="note">내가 넣은 전성분으로 확인한 결과예요. 이 기기에만 있고, 탭을 닫으면 사라져요.</p>
                <div className="pend-acts">
                  <button type="button" className="btn-line" onClick={() => navigate(checkUrl)}>다시 넣기</button>
                  <a className="btn-line" href={pend.url} target="_blank" rel="noreferrer noopener">올리브영에서 전성분 보기</a>
                </div>
              </div>
            </>
          )
          : (
            <section className="pend" aria-label="전성분 준비 중">
              <h2>전성분을 아직 못 받아서 확인하지 못했어요</h2>
              <p>상자의 전성분을 찍거나 붙여 넣으면 바로 확인할 수 있어요.</p>
              <div className="pend-acts">
                <button type="button" className="btn-line main" onClick={() => navigate(checkUrl)}>전성분으로 바로 확인하기</button>
                <a className="btn-line" href={pend.url} target="_blank" rel="noreferrer noopener">올리브영에서 전성분 보기</a>
              </div>
            </section>
          )}

        {same.length
          ? (
            <div data-sec="same">
              <Sec label={`이미 확인한 ${pend.cat}`} btn={[`${pend.cat} 모두 보기`, () => navigate(`/search?cat=${encodeURIComponent(pend.cat)}`)]} />
              <ProductList products={same} label={`이미 확인한 ${pend.cat}`} />
            </div>
          )
          : null}
      </main>
      {why && j
        ? (
          <HitSheet
            name={why}
            found={hitsOf(j, why)}
            onClose={() => setWhy(null)}
            onMore={() => {
              setIng(why);
              setWhy(null);
            }}
          />
        )
        : null}
      {ing ? <IngredientSheet name={ing} onClose={() => setIng(null)} /> : null}
    </>
  );
}
