// 제품 화면(설계서 4.3): 이 제품이 나한테 맞는지 한눈에 본다.
// 순서는 「살지 말지 정하는 데 먼저 필요한 것부터」: 머리 → 요약 한 장 → (내 피부에 맞춰 보기) → 더 나은 선택 → 내 루틴에 넣으면
// → 제품이 내세우는 말 → 전성분(접음) → 공유·기준일. 담기는 아래 고정 막대 하나다
import { useCallback, useMemo, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { claimsOf, combosFor, judge, ORD, type Product as P } from "@core/mod.ts";
import { useAppData, useProductMap } from "../state";
import { usePending } from "../data/pending";
import { Art } from "../components/Art";
import { SAFE } from "../components/ComboCard";
import { FitCard } from "../components/FitCard";
import { HowSheet } from "../components/HowSheet";
import { IngredientSheet } from "../components/IngredientSheet";
import { Toast, TopBar } from "../components/layout";
import { QuickProfile } from "../components/QuickProfile";
import { perMlText } from "../components/verdict";
import { AltList } from "../components/product/AltList";
import { BuyBar } from "../components/product/BuyBar";
import { ClaimList } from "../components/product/ClaimList";
import { HitSheet, hitsOf } from "../components/product/HitSheet";
import { InciPanel } from "../components/product/InciPanel";
import { PendingProduct } from "../components/product/PendingProduct";
import { ProductHead } from "../components/product/ProductHead";
import { RoutineFit } from "../components/product/RoutineFit";
import { findIng, fitOf } from "../lib/fit";

export default function Product() {
  const { id = "" } = useParams();
  const navigate = useNavigate();
  const data = useAppData();
  const { products, rules, shelf, concerns, loading, error } = data;
  const byId = useProductMap();
  const [ing, setIng] = useState<string | null>(null);
  const [why, setWhy] = useState<string | null>(null);
  const [how, setHow] = useState(false);
  const [toast, setToast] = useState<{ msg: string; undo?: () => void } | null>(null);
  const clearToast = useCallback(() => setToast(null), []);

  const p = byId.get(id);
  // 전성분을 아직 못 받은 제품(목록에만 있는 제품)인지 본다
  const pendingList = usePending(!p && !loading);
  const pend = p ? null : pendingList.find((x) => x.id === id) ?? null;

  const others = useMemo(
    () => (p ? shelf.filter((x) => x !== p.id).map((x) => byId.get(x)).filter((x): x is P => !!x) : []),
    [p, shelf, byId],
  );
  const j = useMemo(() => (p ? judge(p, rules) : null), [p, rules]);
  const fit = useMemo(() => (p ? fitOf({ inci: p.inci, rules, concerns, product: p, shelf: others }) : null), [p, rules, concerns, others]);
  // 내 고민에 쓰는 성분(전성분에 적힌 이름): 전성분에서 굵게, 접힌 줄에 「맞는 것」으로
  const mine = useMemo(
    () => new Set(p && fit ? fit.concernIngs.map((i) => findIng(p.inci, i)).filter((x): x is string => !!x) : []),
    [p, fit],
  );

  if (pend) return <PendingProduct pend={pend} />;
  if (!p || !j || !fit) {
    return (
      <>
        <TopBar title="제품" />
        <main className="screen">
          {loading || error
            ? <p className="note">{loading ? "제품을 불러오는 중이에요." : "제품을 불러오지 못했어요. 새로고침해 주세요."}</p>
            : (
              <section className="pend" aria-label="없는 제품">
                <h2>아직 성분 비서에 없는 제품이에요</h2>
                <p>전성분은 상자에 적힌 성분 전체 목록이에요. 사진으로 찍거나 붙여 넣으면 바로 확인할 수 있어요.</p>
                <div className="pend-acts">
                  <button type="button" className="btn-line main" onClick={() => navigate("/check")}>전성분으로 확인하기</button>
                </div>
              </section>
            )}
        </main>
      </>
    );
  }

  const inShelf = shelf.includes(p.id);
  // 루틴에 넣는 종류만 같이 쓰기를 본다
  const inRoutine = !!ORD[p.cat] && p.cat !== "연고";
  const combos = inRoutine ? combosFor([...others, p], p.id) : [];
  // 걸린 성분은 왜 걸렸는지부터, 그 밖의 성분은 성분 설명을 연다
  const open = (name: string) => (hitsOf(j, name).length ? setWhy(name) : setIng(name));

  const add = async () => {
    try {
      await data.addToShelf(p.id);
    } catch {
      setToast({ msg: "담지 못했어요. 다시 눌러 주세요" });
      return;
    }
    const k = combos.filter((c) => c.act !== SAFE).length;
    setToast({
      msg: k ? `내 루틴에 담았어요. 같이 쓸 때 지킬 것이 ${k}개 있어요` : "내 루틴에 담았어요",
      undo: () => void data.removeFromShelf(p.id).catch(() => {}),
    });
  };

  const share = async () => {
    const url = `${location.origin}/product/${p.id}`;
    try {
      if (navigator.share) await navigator.share({ title: p.displayName, url });
      else {
        await navigator.clipboard.writeText(url);
        setToast({ msg: "링크를 복사했어요" });
      }
    } catch {
      // 공유 창을 닫았거나 복사가 막힌 경우는 아무것도 하지 않는다
    }
  };

  return (
    <>
      <TopBar title={p.cat} />
      <main className="screen">
        <ProductHead
          art={<Art p={p} />}
          name={p.displayName}
          brand={p.brand}
          onBrand={() => navigate(`/search?q=${encodeURIComponent(p.brand)}`)}
          meta={[p.ml ? `${p.ml}ml` : null]}
          price={p.price}
          perMl={p.ml ? perMlText(Math.round(p.price / p.ml)) : null}
          // 「화장품」은 모든 제품에 붙는 말이라 뜻이 없다. 기능성화장품·의약외품만 알린다
          kind={!p.kind || p.kind === "화장품" ? null : p.kind}
        />

        <FitCard fit={fit} onIngredient={open} onHow={() => setHow(true)} />
        {/* 내 피부를 다 읽기 전에는 기준도 고민도 없는 사람으로 보지 않는다 */}
        {data.profileReady === false ? null : <QuickProfile />}

        <AltList p={p} products={products} rules={rules} />
        {inRoutine ? <RoutineFit p={p} others={others} combos={combos} names={byId} inShelf={inShelf} /> : null}
        <ClaimList claims={claimsOf(p)} />
        <InciPanel inci={p.inci} rules={rules} mine={mine} onPick={open} />

        <div className="pfoot">
          <button type="button" className="textbtn" onClick={share}>이 결과 공유하기</button>
          {p.asOf ? <p className="note">가격·전성분은 올리브영 {p.asOf} 기준이에요</p> : null}
        </div>
      </main>
      <BuyBar url={p.url} inShelf={inShelf} onAdd={add} onShelf={() => navigate("/shelf")} />
      {why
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
      {how ? <HowSheet topic="prod" judgement={j} onClose={() => setHow(false)} /> : null}
      {toast ? <Toast msg={toast.msg} undo={toast.undo} onDone={clearToast} /> : null}
    </>
  );
}
