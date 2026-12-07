// 제품 화면 (프로토타입 vProd)
import { Fragment, useCallback, useState, type ReactNode } from "react";
import { useNavigate, useParams } from "react-router-dom";
import {
  amountText,
  claimsOf,
  combosFor,
  commonNameOf,
  compareValue,
  CONCERN,
  formOf,
  ING,
  isKnown,
  judge,
  ORD,
  primaryAct,
  rangeOf,
  slotOf,
  whyOf,
  type Product as P,
} from "@core/mod.ts";
import { useAppData, useProductMap } from "../state";
import { HowLink, HowSheet } from "../components/HowSheet";
import { IngredientSheet } from "../components/IngredientSheet";
import { PurposeSummary } from "../components/PurposeSummary";
import { Sec, Toast, TopBar } from "../components/layout";
import { Art } from "../components/Art";
import { PendingArt } from "../components/PendingResults";
import { usePending } from "../data/pending";
import { ComboCard, SAFE } from "../components/ComboCard";
import { ProductList } from "../components/ProductRow";
import { CONCERN_IDS } from "../components/pickers";
import { GR, Grade, ingKind, LV, perMlText, Stamp, won } from "../components/verdict";
import { ingLabel } from "../lib/words";

const CEV = { yes: "근거 있음", none: "근거 없음·약함", law: "화장품에 쓸 수 없는 표현" } as const;
const SLOT = { am: "아침", pm: "저녁", both: "아침·저녁" } as const;

const CHECK = (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="m5 12.5 4.5 4.5L19 7.5" />
  </svg>
);

export default function Product() {
  const { id = "" } = useParams();
  const navigate = useNavigate();
  const data = useAppData();
  const { products, rules, shelf, concerns, loading, error } = data;
  const byId = useProductMap();
  const [ing, setIng] = useState<string | null>(null);
  const [how, setHow] = useState(false);
  const [toast, setToast] = useState<{ msg: string; undo?: () => void } | null>(null);
  const clearToast = useCallback(() => setToast(null), []);

  const p = byId.get(id);
  // 전성분을 아직 못 받은 제품(목록에만 있는 제품)인지 본다
  const pendingList = usePending(!p && !loading);
  const pend = p ? null : pendingList.find((x) => x.id === id) ?? null;
  if (pend) {
    return (
      <>
        <TopBar title="제품" />
        <main className="screen">
          <div className="list">
            <div className="row" style={{ cursor: "default" }}>
              <PendingArt p={pend} />
              <span className="tx">
                <span className="nm">{pend.name}</span>
                <span className="meta"><span>{pend.brand ? `${pend.brand} · ` : ""}{pend.cat}</span></span>
              </span>
              <span className="pr">{won(pend.price)}</span>
            </div>
          </div>
          <p className="note">
            이 제품은 전성분을 아직 받지 못해서 내 기준으로 확인하지 못했어요. 제품 상자의 전성분을 사진으로 찍거나, 올리브영 상세페이지의 전성분을 복사해 붙여 넣으면 바로 확인할 수 있어요.
          </p>
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
            <button type="button" className="btn-line" style={{ background: "var(--accent)", color: "var(--on-accent)" }} onClick={() => navigate(`/check?for=${encodeURIComponent(pend.id)}`)}>
              전성분으로 확인하기
            </button>
            <a className="btn-line" href={pend.url} target="_blank" rel="noreferrer">올리브영에서 전성분 보기</a>
          </div>
        </main>
      </>
    );
  }
  if (!p) {
    return (
      <>
        <TopBar title="제품" />
        <main className="screen">
          <p className="note">
            {loading
              ? "제품을 불러오는 중이에요."
              : error
              ? "제품을 불러오지 못했어요. 새로고침해 주세요."
              : "아직 성분 비서에 없는 제품이에요. 전성분을 붙여 넣으면 바로 확인할 수 있어요."}
          </p>
          {loading || error ? null : (
            <button type="button" className="btn-line" style={{ background: "var(--accent)", color: "var(--on-accent)" }} onClick={() => navigate("/check")}>
              전성분으로 확인하기
            </button>
          )}
        </main>
      </>
    );
  }

  const j = judge(p, rules);
  // 기준을 하나도 안 정했고 안전 규칙에도 안 걸렸으면 「통과」라고 하지 않는다(향료가 든 제품도 통과로 보인다)
  const noRules = rules.size === 0 && j.level === "pass";
  const n = j.found.reduce((a, f) => a + f.items.length, 0);
  const cl = claimsOf(p);
  const inShelf = shelf.includes(p.id);

  // 내 루틴에 넣으면
  const others = shelf.filter((x) => x !== p.id).map((x) => byId.get(x)).filter((x): x is P => !!x);
  const keys = [...others, p];
  const cs = ORD[p.cat] && p.cat !== "연고" ? combosFor(keys, p.id) : [];
  const keep = cs.filter((c) => c.act !== SAFE).length;
  const fine = cs.filter((c) => c.act === SAFE).length;

  // 눈여겨볼 성분: 내 고민에 쓰는 성분이 이 제품에 있으면 고민별로 묶어 맨 앞에, 그 밖의 것(GOOD)은 뒤에.
  // 전에는 GOOD 9개만 봐서 글리세린·소듐하이알루로네이트·살리실릭애씨드처럼 고민에 쓰는 성분이 있어도 구역이 비었다
  const inInci = new Set(p.inci);
  const byConcern = CONCERN_IDS.filter((c) => concerns.includes(c))
    .map((c) => ({ c, have: CONCERN[c].ings.filter((i) => inInci.has(i)) }))
    .filter((x) => x.have.length);
  const mineIngs = new Set(byConcern.flatMap((x) => x.have));
  const otherGood = [...new Set(j.good)].filter((i) => !mineIngs.has(i));

  // 같은 성분 더 싼 것: 같은 종류·형태, 함량 확인, 내 기준 통과, ml당 가격순 상위 3.
  // 제품 이름이 내세운 성분(p.pa)일 때만 한다. 전성분 어딘가에 비타민C 유도체가 든 토너까지 비타민C 가성비로 보내면 엉뚱한 화면이 된다
  const pa = p.pa && formOf(p, p.pa) ? primaryAct(p) : null;
  let alt: ReactNode;
  if (pa && p.ml) {
    const f = formOf(p, pa)!;
    const me = isKnown(p, f.ing);
    const myPerMl = Math.round(p.price / p.ml);
    const cmp = compareValue(products, pa, { cat: p.cat, form: f.form, on: rules, passOnly: true, inRangeOnly: false });
    const alts = cmp.known.filter((x) => x.product.id !== p.id && (!me || x.perMl! < myPerMl)).slice(0, 3);
    const why: Record<string, string> = {};
    for (const x of alts) {
      const rr = rangeOf(x.product, x.ing);
      why[x.product.id] = `${x.amount} · ${perMlText(x.perMl!)}${rr ? " · " + rr.label : ""}`;
    }
    const r = rangeOf(p, f.ing);
    alt = (
      <div>
        <Sec
          label={me ? `같은 성분, 더 싼 ${p.cat}` : `같은 성분, 함량이 확인된 ${p.cat}`}
          // 가 봐야 비교할 제품이 하나도 없으면(「맞는 제품이 없어요」) 길을 내지 않는다
          btn={cmp.known.length + cmp.unknown.length
            ? ["가성비 전체 보기", () => navigate(`/topic/${pa}?cat=${encodeURIComponent(p.cat)}&form=${encodeURIComponent(f.form)}`)]
            : undefined}
        />
        <p className="fitline">
          {me
            ? (
              <>
                이 제품 <b>{amountText(p, f.ing)} · {perMlText(myPerMl)}</b>
                {r ? " · " + r.label : ""}
              </>
            )
            : `이 제품은 함량을 적지 않아서 가성비를 계산할 수 없어요. 아래는 같은 형태(${f.form}) 중 함량이 확인된 제품이에요.`}
        </p>
        {alts.length ? <ProductList products={alts.map((x) => x.product)} why={why} /> : (
          <p className="note">
            {me ? "내 기준을 통과한 같은 형태 중에서는 이 제품이 ml당 가장 싸요." : "함량이 확인된 같은 형태 제품이 아직 없어요."}
          </p>
        )}
      </div>
    );
  } else {
    // 같은 종류에서 ml당 더 싼 것. 절대 가격순이면 용량이 작은 것이 위로 와서 ml당으로는 더 비싼 것을 권하게 된다
    const per = (x: P) => x.price / x.ml!;
    const mine = p.ml ? per(p) : null;
    const alts = products
      .filter((x) => x.id !== p.id && x.cat === p.cat && x.ml && (mine == null || per(x) < mine) && judge(x, rules).level === "pass")
      .sort((a, b) => per(a) - per(b) || (a.rank ?? 1e9) - (b.rank ?? 1e9))
      .slice(0, 3);
    const pool = rules.size ? `내 기준을 통과한 ${p.cat}` : p.cat;
    alt = (
      <div>
        <Sec
          label={mine == null ? `ml당 싼 ${p.cat}` : `ml당 더 싼 ${p.cat}`}
          btn={["더 보기", () => navigate(`/search?cat=${encodeURIComponent(p.cat)}&sort=perMl`)]}
        />
        {mine == null ? null : (
          <p className="fitline">
            이 제품 <b>{perMlText(Math.round(mine))}</b> · {pool} 중 ml당 싼 순서예요.
          </p>
        )}
        {alts.length
          ? <ProductList products={alts} />
          : <p className="note">{mine == null ? `${pool} 중 용량을 아는 제품이 아직 없어요.` : `${pool} 중에서는 이 제품이 ml당 가장 싸요.`}</p>}
      </div>
    );
  }

  const add = async () => {
    if (inShelf) {
      navigate("/shelf");
      return;
    }
    try {
      await data.addToShelf(p.id);
    } catch {
      setToast({ msg: "담지 못했어요. 다시 눌러 주세요." });
      return;
    }
    const k = combosFor([...others, p], p.id).filter((c) => c.act !== SAFE).length;
    setToast({
      msg: k ? `내 화장대에 담았어요. 같이 쓸 때 지킬 것이 ${k}개 있어요.` : "내 화장대에 담았어요",
      undo: () => void data.removeFromShelf(p.id).catch(() => {}),
    });
  };

  return (
    <>
      <TopBar title={p.cat} />
      <main className="screen">
        <div className="phero">
          <Art p={p} />
          <div>
            <p className="pname">{p.displayName}</p>
            <p className="psub">
              <button type="button" className="linkbtn" aria-label={`${p.brand} 제품 모두 보기`} onClick={() => navigate(`/search?q=${encodeURIComponent(p.brand)}`)}>
                {p.brand}
              </button>
              {p.ml ? ` · ${p.ml}ml · ${perMlText(Math.round(p.price / p.ml))}` : ""} {/* 「화장품」은 모든 제품에 붙는 말이라 뜻이 없다. 기능성화장품·의약외품만 알린다 */}
              {p.kind === "화장품" ? null : <span className="ktag">{p.kind}</span>}
            </p>
            <div className="pprice">
              {won(p.price)}{" "}
              {p.url.startsWith("https://")
                ? <a className="olink" href={p.url} target="_blank" rel="noreferrer noopener">올리브영에서 보기</a>
                : null}
            </div>
            {p.asOf ? <p className="asof">가격·전성분은 올리브영 {p.asOf} 기준이에요</p> : null}
            <button
              type="button"
              aria-pressed={inShelf}
              onClick={add}
              style={{
                marginTop: 10,
                border: 0,
                borderRadius: 999,
                minHeight: 44,
                padding: "0 16px",
                fontSize: 14,
                fontWeight: 600,
                background: inShelf ? "var(--fill)" : "var(--accent)",
                color: inShelf ? "var(--t1)" : "var(--on-accent)",
              }}
            >
              {inShelf ? "내 화장대에서 보기" : "내 화장대에 담기"}
            </button>
          </div>
        </div>

        <div className="verdict">
          <div className="vtop">
            {noRules
              ? <span className="vbig">아직 내 기준이 없어요</span>
              : (
                <>
                  <span className={`vbig ${j.level}`}>{LV[j.level][1]}</span>
                  <Stamp level={j.level} />
                </>
              )}
          </div>
          {noRules
            ? (
              <p className="note" style={{ margin: 0 }}>
                피할 성분을 정하면 이 제품이 나한테 맞는지 바로 확인할 수 있어요. 지금은 안전 규칙만 확인했고, 걸리는 것은 없어요.{" "}
                <button type="button" className="linkbtn" onClick={() => navigate("/criteria")}>내 기준 정하기</button>
              </p>
            )
            : j.found.length ? null : <p className="note" style={{ margin: 0 }}>내 기준에 걸리는 성분이 없어요.</p>}
          {j.found.flatMap((f) =>
            f.items.map((i) => {
              const d = ING[i] ?? { text: f.rule.sub, source: "" };
              return (
                <div className="reason" key={`${f.rule.id}-${i}`}>
                  <span className="who" style={{ color: `var(--${f.rule.kind})` }}>{i}</span>
                  <span className="rule">{f.rule.label}</span>
                  <p>
                    {d.text} <span className="cite">{d.source}</span>
                    {d.grade ? <>{" "}<Grade n={d.grade} text={GR[d.grade]} /></> : null}
                  </p>
                </div>
              );
            })
          )}
          {j.found.some((f) => f.rule.id === "frag")
            ? (
              <p className="note" style={{ margin: 0 }}>
                향료 표시가 없어도 착향제만 든 제품이 5.9% 있어서, 착향제 이름까지 따로 봐요 <span className="cite">Bennike 2018</span>
              </p>
            )
            : null}
          {n ? <HowLink onClick={() => setHow(true)} /> : null}
        </div>

        {cl.length
          ? (
            <div>
              <Sec label="제품이 내세우는 말" />
              <div className="combos">
                {cl.map((o) => (
                  <div className="cb" key={o.tag}>
                    <div className="cbh">
                      <span className="cbn">{o.tag}</span>
                      <span className={`evi ${o.verdict === "yes" ? "yes" : ""}`}>{CEV[o.verdict]}</span>
                    </div>
                    <span className="cba">{o.title}</span>
                    <p>
                      {o.body} <span className="cite">{o.source}</span>
                    </p>
                  </div>
                ))}
              </div>
              <p className="note" style={{ marginTop: 8 }}>
                제품명에 붙은 홍보 문구를 확인했어요. 상세페이지 문구는 물어보기에 붙여 넣으면 확인해 드려요.
              </p>
            </div>
          )
          : null}

        {byConcern.length || otherGood.length
          ? (
            <div>
              <Sec label="눈여겨볼 성분" />
              {byConcern.length
                ? (
                  <div className="cov" style={{ marginTop: -14 }}>
                    {byConcern.map(({ c, have }) => (
                      <div key={c}>
                        <b>내 고민 {CONCERN[c].t}에 쓰는 성분</b>
                        <div className="good-list">{have.map((i) => <span key={i}>{CHECK}{ingLabel(i, commonNameOf(i))}</span>)}</div>
                      </div>
                    ))}
                    {otherGood.length
                      ? (
                        <div>
                          <b>그 밖에</b>
                          <div className="good-list">{otherGood.map((i) => <span key={i}>{CHECK}{i}</span>)}</div>
                        </div>
                      )
                      : null}
                  </div>
                )
                : <div className="good-list">{otherGood.map((i) => <span key={i}>{CHECK}{i}</span>)}</div>}
            </div>
          )
          : null}

        <div className="label">
          <div className="lh">
            <b>전성분 {p.inci.length}개</b>
            <span>성분을 누르면 설명을 볼 수 있어요</span>
          </div>
          <div className="inci">
            {p.inci.map((i, ix) => {
              const k = ingKind(i, rules) || (mineIngs.has(i) ? "good" : "");
              const suffix = { out: ", 제외 기준", cut: ", 감점 기준", good: ", 눈여겨볼 성분", "": "" }[k];
              return (
                <Fragment key={`${i}-${ix}`}>
                  <button type="button" className={k} aria-label={i + suffix} onClick={() => setIng(i)}>{i}</button>{" "}
                </Fragment>
              );
            })}
          </div>
          <div className="legend">
            <span><i style={{ color: "var(--out)" }}>빨강</i> 제외 기준</span>
            <span><i style={{ color: "var(--cut)" }}>주황</i> 감점 기준</span>
            <span><i style={{ color: "var(--t1)" }}>굵게</i> 눈여겨볼 성분</span>
          </div>
        </div>

        <PurposeSummary inci={p.inci} onPick={setIng} />

        {ORD[p.cat] && p.cat !== "연고"
          ? (
            <div>
              <Sec label={inShelf ? "내 루틴에서" : "내 루틴에 넣으면"} btn={["루틴 보기", () => navigate("/shelf")]} />
              <p className="fitline">
                <b>{SLOT[slotOf(p)]}</b> · {whyOf(p)}
                {[keep && `지킬 것 ${keep}개`, fine && `걱정 안 해도 되는 것 ${fine}개`].filter(Boolean).map((t) => " · " + t)
                  .join("")}
              </p>
              {cs.length
                ? (
                  <div className="combos">
                    {cs.map((c) => <ComboCard key={c.id} c={c} keys={keys} names={byId} />)}
                  </div>
                )
                : null}
              {!others.length
                ? (
                  <>
                    <p className="note">지금 쓰는 제품을 담으면 이 제품과 같이 써도 되는지 알려 드려요.</p>
                    <button type="button" className="btn-line" style={{ width: "100%", marginTop: 8 }} onClick={() => navigate("/shelf")}>
                      지금 쓰는 제품 담기
                    </button>
                  </>
                )
                : !cs.length
                ? <p className="note">내 화장대 제품과 같이 써도 괜찮아요.</p>
                : null}
            </div>
          )
          : null}

        {alt}

        <button type="button" className="btn-line" onClick={add}>
          {inShelf ? "내 화장대에서 보기" : "내 화장대에 담기"}
        </button>
        <button
          type="button"
          className="btn-line"
          style={{ background: "var(--card)", color: "var(--t1)" }}
          onClick={async () => {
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
          }}
        >
          이 결과 공유하기
        </button>
      </main>
      {ing ? <IngredientSheet name={ing} onClose={() => setIng(null)} /> : null}
      {how ? <HowSheet topic="prod" judgement={j} onClose={() => setHow(false)} /> : null}
      {toast ? <Toast msg={toast.msg} undo={toast.undo} onDone={clearToast} /> : null}
    </>
  );
}
