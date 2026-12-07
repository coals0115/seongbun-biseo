// 고민 화면 `/concern/:id`(설계서 4.5). 이 고민에 쓰는 성분과 그 성분이 든 제품을 한 화면에서 본다.
// 성분 줄의 근거·함량 글은 근거 정리(TOPIC)와 성분 설명(ING)에 있는 것만 쓴다
import { useMemo, useRef, useState } from "react";
import { useNavigate, useParams, useSearchParams } from "react-router-dom";
import { commonNameOf, CONCERN, ING, TOPIC, type ConcernId } from "@core/mod.ts";
import { openAsk } from "../ask/open";
import { ProductResults } from "../components/ProductResults";
import { StateList } from "../components/StateList";
import { Sec, Toast, TopBar } from "../components/layout";
import { ruleAddedText, SAVE_FAIL, useConcernToggle } from "../components/pickers";
import { Grade, GR } from "../components/verdict";
import { concernEvidence } from "../lib/concernEvidence";
import { concernProducts, findIng } from "../lib/fit";
import { ingLabel, withIGa } from "../lib/words";
import { useAppData } from "../state";

/**
 * 검색에서 넘어온 말이 지금 올라온 트러블을 말하면(「턱에 뾰루지 났어」) 상태 고르기를 펼쳐 둔다.
 * 「여드름」, 「트러블」처럼 고민 이름만 적은 말은 접어 둔다(제품 목록이 멀어진다)
 */
const TROUBLE = /뾰루지|짰|고름|좁쌀|올라왔|났어/;

/**
 * 화장품에 넣지 못해 제품이 0개인 성분. 트러블 안내(CARE)가 약국 약으로 권하는 것만 적는다.
 * 그 밖의 0개 성분에는 「약국 약」이라고 말하지 않는다
 */
const DRUG_ONLY = new Set(["벤조일퍼옥사이드"]);

const CHECK = (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="m5 12.5 4.5 4.5L19 7.5" />
  </svg>
);
const GO = (
  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="m9 5 7 7-7 7" />
  </svg>
);

const rangeText = (r: { min: number; max: number; unit: string }) => `${r.min === r.max ? r.min : `${r.min}-${r.max}`}${r.unit}`;

export default function Concern() {
  const { id = "" } = useParams();
  const navigate = useNavigate();
  const [qs, setQs] = useSearchParams();
  const { products, loading, error, concerns } = useAppData();
  const toggle = useConcernToggle();
  const [toast, setToast] = useState<{ msg: string; undo?: () => void } | null>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const cid = Object.hasOwn(CONCERN, id) ? id as ConcernId : null;
  const c = cid ? CONCERN[cid] : null;

  /**
   * 성분 줄: 이 고민으로 본 근거 세기가 높은 것 → 든 제품이 많은 것.
   * 든 제품이 없어 누를 수 없는 줄은 그 뒤로 보낸다(누를 수 있는 줄 사이에 끼면 고를 것이 끊긴다)
   */
  const rows = useMemo(() => {
    if (!c || !cid) return [];
    const ready = products.length > 0;
    return c.ings
      .map((name) => ({ name, ev: concernEvidence(cid, name), n: products.filter((p) => findIng(p.inci, name)).length }))
      .sort((a, b) =>
        (ready ? Number(b.n > 0) - Number(a.n > 0) : 0) || (b.ev?.grade ?? 0) - (a.ev?.grade ?? 0) || b.n - a.n
      );
  }, [c, cid, products]);

  // `?ing=` 은 이 고민의 성분이고 든 제품이 있을 때만 받는다
  const asked = qs.get("ing");
  const ing = asked && rows.some((r) => r.name === asked && r.n > 0) ? asked : null;
  const hits = useMemo(() => {
    if (!c) return [];
    // 성분 전체는 홈·검색과 같은 함수로 센다(화면마다 제품 수가 달라지지 않게)
    const ps = ing ? products.filter((p) => findIng(p.inci, ing)) : concernProducts(products, [cid!]);
    return ps.map((p) => ({ p, byName: false }));
  }, [products, c, cid, ing]);

  if (!c || !cid) {
    return (
      <>
        <TopBar title="고민" />
        <main className="screen">
          <p className="note">없는 고민이에요.</p>
          <button type="button" className="btn-line" onClick={() => navigate("/")}>홈으로 가기</button>
        </main>
      </>
    );
  }

  const mine = concerns.includes(cid);
  const flip = (on: boolean, undoable = true) => {
    toggle(cid, on).then((rule) => {
      if (on) setToast(rule ? { msg: ruleAddedText(rule) } : null);
      else setToast({ msg: "내 고민에서 뺐어요", undo: undoable ? () => flip(true, false) : undefined });
    }, () => setToast({ msg: SAVE_FAIL }));
  };

  const narrow = (name: string | null, scroll: boolean) => {
    const next = new URLSearchParams(qs);
    if (name) next.set("ing", name);
    else next.delete("ing");
    setQs(next, { replace: true });
    if (scroll) {
      const calm = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
      listRef.current?.scrollIntoView?.({ block: "start", behavior: calm ? "auto" : "smooth" });
    }
  };

  const short = (name: string) => commonNameOf(name) ?? name;
  const withProducts = rows.filter((r) => r.n > 0);
  const best = rows.find((r) => r.ev);
  const questions = [
    `${c.t}인데 무엇부터 바꿔야 하나요?`,
    ...(best ? [`${c.t}에 ${withIGa(short(best.name))} 정말 듣나요?`] : []),
  ];

  return (
    <>
      <TopBar title="고민" />
      <main className="screen">
        <div className="chead">
          <h1>{c.t}</h1>
          <button type="button" className="cmine" aria-pressed={mine} onClick={() => flip(!mine)}>
            {mine ? <>내 고민이에요{CHECK}</> : "내 고민에 넣기"}
          </button>
        </div>

        {cid === "acne"
          ? (
            <div>
              <Sec label="지금 올라온 트러블이 있나요" />
              <p className="note listhint">상태를 고르면 지금 할 일을 알려 줘요</p>
              <StateList fold={TROUBLE.test(qs.get("q") ?? "") ? undefined : 2} />
            </div>
          )
          : null}

        {c.sun
          ? (
            <div className="csun">
              <p>이 고민은 선크림이 먼저예요.</p>
              <button type="button" onClick={() => navigate(`/search?q=${encodeURIComponent("선크림")}`)}>선크림 보기</button>
            </div>
          )
          : null}

        <div>
          <Sec label="이 고민에 쓰는 성분" />
          <p className="note listhint">성분을 누르면 그 성분이 든 제품만 볼 수 있어요</p>
          <div className="cings">
            {rows.filter((r) => loading || error || r.n > 0 || DRUG_ONLY.has(r.name)).map((r) => {
              const label = ingLabel(r.name, commonNameOf(r.name));
              const none = !loading && !error && r.n === 0;
              const range = r.ev ? TOPIC[r.ev.topicId].range : null;
              return (
                <div className={"cing" + (none ? " dim" : "")} key={r.name}>
                  <button
                    type="button"
                    className="cing-pick"
                    aria-pressed={ing === r.name}
                    disabled={none}
                    onClick={() => narrow(ing === r.name ? null : r.name, ing !== r.name)}
                  >
                    <b>{label}</b>
                    {none
                      ? <span className="cing-tx">{DRUG_ONLY.has(r.name) ? "화장품에는 없어요. 약국 약에 쓰는 성분이에요." : "이 성분이 든 제품이 아직 없어요."}</span>
                      : r.ev
                      ? (
                        <span className="cing-ev">
                          <Grade n={r.ev.grade} text={GR[r.ev.grade]} />
                          {range ? <span>연구로 확인된 함량 {rangeText(range)}</span> : null}
                        </span>
                      )
                      : <span className="cing-tx">{ING[r.name]?.text ?? "이 고민에 흔히 쓰는 성분이에요. 근거 정리는 아직 없어요."}</span>}
                  </button>
                  <button
                    type="button"
                    className="cing-go"
                    aria-label={`${label} 설명 보기`}
                    onClick={() => navigate(`/ing/${encodeURIComponent(r.name)}`)}
                  >
                    {loading || error || none ? null : <span>{r.n}개</span>}
                    {GO}
                  </button>
                </div>
              );
            })}
          </div>
        </div>

        {error ? <p className="note">제품을 불러오지 못했어요. 새로고침해 주세요.</p> : null}
        {loading
          ? <p className="note">제품을 불러오는 중이에요.</p>
          : error
          ? null
          : (
            <div ref={listRef} className="cprods">
              <ProductResults
                hits={hits}
                concerns={[cid]}
                ings={ing ? [ing] : undefined}
                label="이 성분이 든 제품"
                head={withProducts.length > 1
                  ? (
                    <div className="seg scroll" style={{ marginBottom: 8 }} role="group" aria-label="성분으로 좁히기">
                      <button type="button" aria-pressed={!ing} onClick={() => narrow(null, false)}>성분 전체</button>
                      {withProducts.map((r) => (
                        <button key={r.name} type="button" aria-pressed={ing === r.name} onClick={() => narrow(ing === r.name ? null : r.name, false)}>
                          {short(r.name)}
                        </button>
                      ))}
                    </div>
                  )
                  : null}
                empty={<p className="note">이 고민에 쓰는 성분이 든 제품이 아직 없어요.</p>}
              />
            </div>
          )}

        <div>
          <Sec label="물어보기" />
          <div className="sugg">
            {questions.map((q) => <button key={q} type="button" onClick={() => openAsk(q)}>{q}</button>)}
          </div>
          <button type="button" className="textbtn cask" onClick={() => openAsk()}>
            직접 물어보기{GO}
          </button>
        </div>
      </main>
      {toast ? <Toast msg={toast.msg} undo={toast.undo} onDone={() => setToast(null)} /> : null}
    </>
  );
}
