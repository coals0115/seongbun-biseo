// 제품 화면 (프로토타입 vProd)
import { Fragment, useCallback, useState, type ReactNode } from "react";
import { useNavigate, useParams } from "react-router-dom";
import {
  ACTN,
  amountText,
  claimsOf,
  combosFor,
  compareValue,
  EV,
  formOf,
  ING,
  isKnown,
  judge,
  ORD,
  primaryAct,
  rangeOf,
  slotOf,
  whyOf,
  type Combo,
  type Product as P,
} from "@core/mod.ts";
import { useAppData, useProductMap } from "../state";
import { HowLink, HowSheet } from "../components/HowSheet";
import { IngredientSheet } from "../components/IngredientSheet";
import { Sec, Toast, TopBar } from "../components/layout";
import { Art } from "../components/Art";
import { ProductList } from "../components/ProductRow";
import { GR, Grade, ingKind, LV, perMlText, Stamp, won } from "../components/verdict";
import { sortedByVerdict } from "./sorted";

const CEV = { yes: "근거 있음", none: "근거 없음·약함", law: "쓸 수 없는 표현" } as const;
const SAFE = "같이 써도 돼요";
const SLOT = { am: "아침", pm: "저녁", both: "아침·저녁" } as const;

const CHECK = (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="m5 12.5 4.5 4.5L19 7.5" />
  </svg>
);

function ComboCard({ c, keys, names }: { c: Combo & { productIds: string[] }; keys: P[]; names: Map<string, P> }) {
  const sun = keys.some((p) => p.cat === "선크림");
  const act = c.id === "aha-sun" && !sun ? "저녁에 바르고, 선크림부터 갖추세요" : c.act;
  return (
    <div className="cb">
      <div className="cbh">
        <span className="cbn">{c.b ? `${ACTN[c.a]} + ${ACTN[c.b]}` : ACTN[c.a]}</span>
        <span className={`evi ${c.ev}`}>{EV[c.ev]}</span>
      </div>
      <span className="cba">{act}</span>
      <p className="cbc">「{c.claim}」는 말</p>
      <p>
        {c.say} <span className="cite">{c.src}</span>
      </p>
      <div className="cbm">
        <span className="ktag">{c.type}</span>
        <span>{c.productIds.map((id) => names.get(id)?.displayName ?? id).join(" · ")}</span>
      </div>
    </div>
  );
}

export default function Product() {
  const { id = "" } = useParams();
  const navigate = useNavigate();
  const data = useAppData();
  const { products, rules, shelf, loading, error } = data;
  const byId = useProductMap();
  const [ing, setIng] = useState<string | null>(null);
  const [how, setHow] = useState(false);
  const [toast, setToast] = useState<{ msg: string; undo?: () => void } | null>(null);
  const clearToast = useCallback(() => setToast(null), []);

  const p = byId.get(id);
  if (!p) {
    return (
      <>
        <TopBar title="제품" />
        <main className="screen">
          <p className="note">
            {loading ? "제품을 불러오는 중이에요." : error ? `제품을 불러오지 못했어요. ${error}` : "아직 모아 두지 않은 제품이에요."}
          </p>
        </main>
      </>
    );
  }

  const j = judge(p, rules);
  const n = j.found.reduce((a, f) => a + f.items.length, 0);
  const cl = claimsOf(p);
  const inShelf = shelf.includes(p.id);

  // 내 루틴에 넣으면
  const others = shelf.filter((x) => x !== p.id).map((x) => byId.get(x)).filter((x): x is P => !!x);
  const keys = [...others, p];
  const cs = ORD[p.cat] && p.cat !== "연고" ? combosFor(keys, p.id) : [];
  const keep = cs.filter((c) => c.act !== SAFE).length;
  const fine = cs.filter((c) => c.act === SAFE).length;

  // 같은 성분 더 싼 것: 같은 종류·형태, 함량 확인, 내 기준 통과, ml당 가격순 상위 3
  const pa = primaryAct(p);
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
          label={me ? `같은 성분 · 용량 대비 더 싼 ${p.cat}` : `같은 성분 · 함량이 확인된 ${p.cat}`}
          btn={["가성비 비교 전체", () =>
            navigate(`/topic/${pa}?cat=${encodeURIComponent(p.cat)}&form=${encodeURIComponent(f.form)}`)]}
        />
        <p className="fitline">
          {me
            ? (
              <>
                이 제품 <b>{amountText(p, f.ing)} · {perMlText(myPerMl)}</b>
                {r ? " · " + r.label : ""}
              </>
            )
            : `이 제품은 함량을 알 수 없어 가성비를 계산하지 않아요. 같은 형태(${f.form}) 중 함량이 확인된 제품이에요.`}
        </p>
        {alts.length ? <ProductList products={alts.map((x) => x.product)} why={why} /> : (
          <p className="note">
            {me ? "내 기준을 통과한 것 중 ml당 더 싼 같은 형태 제품이 없어요." : "함량이 확인된 같은 형태 제품이 아직 없어요."}
          </p>
        )}
      </div>
    );
  } else {
    const alts = sortedByVerdict(products.filter((x) => x.id !== p.id && x.cat === p.cat), rules)
      .filter((r) => r.j.level === "pass").slice(0, 3);
    alt = (
      <div>
        <Sec label={`내 기준을 통과한 다른 ${p.cat}`} />
        {alts.length
          ? <ProductList products={alts.map((r) => r.p)} />
          : <p className="note">통과한 같은 종류 제품이 아직 없어요.</p>}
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
      setToast({ msg: "담지 못했어요. 다시 해 주세요" });
      return;
    }
    const k = combosFor([...others, p], p.id).filter((c) => c.act !== SAFE).length;
    setToast({
      msg: k ? `내 화장대에 담았어요 · 같이 쓸 때 지킬 것 ${k}개` : "내 화장대에 담았어요",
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
              {p.brand}
              {p.ml ? ` · ${p.ml}ml` : ""} <span className="ktag">{p.kind}</span>
            </p>
            <div className="pprice">
              {won(p.price)}{" "}
              {p.url ? <a className="olink" href={p.url} target="_blank" rel="noopener">올리브영에서 보기</a> : null}
            </div>
          </div>
        </div>

        <div className="verdict">
          <div className="vtop">
            <span className={`vbig ${j.level}`}>{LV[j.level][1]}</span>
            <Stamp level={j.level} />
          </div>
          {j.found.length ? null : <p className="note" style={{ margin: 0 }}>켜 둔 기준에 걸리는 성분이 없어요.</p>}
          {j.found.flatMap((f) =>
            f.items.map((i) => {
              const d = ING[i] ?? { text: "설명 없음", source: "-" };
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
                      <span className="cbn">「{o.tag}」</span>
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
                제품명에 붙은 홍보 문구예요. 상세페이지 문구는 물어보기에 붙여 넣으면 확인해요.
              </p>
            </div>
          )
          : null}

        {j.good.length
          ? (
            <div>
              <Sec label="눈여겨볼 성분" />
              <div className="good-list">
                {[...new Set(j.good)].map((i) => <span key={i}>{CHECK}{i}</span>)}
              </div>
            </div>
          )
          : null}

        <div className="label">
          <div className="lh">
            <b>전성분 {p.inci.length}개</b>
            <span>누르면 설명이 나와요</span>
          </div>
          <div className="inci">
            {p.inci.map((i, ix) => {
              const k = ingKind(i, rules);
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
                    <p className="note">지금 쓰는 제품을 담으면, 이 제품과 같이 써도 되는지 맞춰 봐요.</p>
                    <button type="button" className="btn-line" style={{ width: "100%", marginTop: 8 }} onClick={() => navigate("/shelf")}>
                      지금 쓰는 제품 담기
                    </button>
                  </>
                )
                : !cs.length
                ? <p className="note">지금 화장대 제품과 같이 써도 걸리는 조합이 없어요.</p>
                : null}
            </div>
          )
          : null}

        {alt}

        <button type="button" className="btn-line" onClick={add}>
          {inShelf ? "내 화장대에 있음 · 보러 가기" : "내 화장대에 담기"}
        </button>
      </main>
      {ing ? <IngredientSheet name={ing} onClose={() => setIng(null)} /> : null}
      {how ? <HowSheet topic="prod" judgement={j} onClose={() => setHow(false)} /> : null}
      {toast ? <Toast msg={toast.msg} undo={toast.undo} onDone={clearToast} /> : null}
    </>
  );
}
