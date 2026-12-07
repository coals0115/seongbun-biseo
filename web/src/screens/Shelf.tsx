// 내 루틴 `/shelf`(설계서 4.6): 오늘 루틴(아침·저녁, 요일표) → 같이 쓸 때 지킬 것 → 걱정 안 해도 되는 것 → 겹치는 성분
// → 내 고민에 더 채울 수 있는 성분 → 담은 제품. 담은 제품이 없으면 담기 버튼 하나와 최근 본 제품만 보인다
import { useCallback, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { actsOf, ACTN, commonNameOf, CONCERN, combosFor, DAYS, ING, isSun, routine, weekPlan, type ConcernId, type Product } from "@core/mod.ts";
import { useAppData, useProductMap } from "../state";
import { AddSheet } from "../components/AddSheet";
import { Art } from "../components/Art";
import { ComboCard, SAFE } from "../components/ComboCard";
import { HowLink, HowSheet } from "../components/HowSheet";
import { focusScreen, Sec, Toast, TopBar } from "../components/layout";
import { PrivacyLink } from "../components/SaveAccount";
import { CONCERN_IDS, concernName } from "../components/pickers";
import { ProductList, ProductRow } from "../components/ProductRow";
import { FitMark } from "../components/verdict";
import { concernEvidence } from "../lib/concernEvidence";
import { findIng } from "../lib/fit";
import { ingLabel } from "../lib/words";

export const PLUS = (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true">
    <path d="M12 5v14M5 12h14" />
  </svg>
);
/** 안내에 제품 이름은 3개까지만 쓰고 나머지는 「외 N개」 */
const someNames = (ps: Product[]) =>
  ps.slice(0, 3).map((p) => p.displayName).join(", ") + (ps.length > 3 ? ` 외 ${ps.length - 3}개` : "");

/**
 * 내 루틴의 「채울 수 있는 성분」으로 권해도 되나. 고민 화면이 그 성분 줄에 적는 것과 맞춘다:
 * 이 고민으로 본 근거 줄이 있으면 2칸(근거 약함) 이상일 때만, 근거 줄이 없으면 성분 설명(ING)이 있을 때만 권한다.
 * 고민 화면이 「근거 정리는 아직 없어요」라고 말할 성분(여드름의 레티놀)을 「+」로 권하지 않는다
 */
export function fillable(c: ConcernId, inci: string): boolean {
  const ev = concernEvidence(c, inci);
  return ev ? ev.grade >= 2 : !!ING[inci];
}

/** 처음 열 때의 시간대: 기기 시각이 04-15시면 아침, 그 밖은 저녁(홈과 같은 규칙) */
export const slotNow = (d: Date = new Date()): "am" | "pm" => (d.getHours() >= 4 && d.getHours() < 15 ? "am" : "pm");

/** 빈 화면에서 권하는 최근 본 제품 수 */
const RECENT_TOP = 3;

export default function Shelf() {
  const navigate = useNavigate();
  const { products, shelf: ids, shelfReady, shelfError, concerns, refs, recent, loading, removeFromShelf, addToShelf } = useAppData();
  const byId = useProductMap();
  const [rt, setRt] = useState<"am" | "pm">(slotNow);
  const [edit, setEdit] = useState(false);
  const [adding, setAdding] = useState(false);
  const [how, setHow] = useState(false);
  const [newc, setNewc] = useState<Set<string>>(new Set());
  const [toast, setToast] = useState<{ msg: string; undo?: () => void } | null>(null);
  const clearToast = useCallback(() => setToast(null), []);
  const listRef = useRef<HTMLDivElement>(null);

  const shelf: Product[] = ids.map((id) => byId.get(id)).filter((p): p is Product => !!p);
  const sheet = adding
    ? (
      <AddSheet
        onDone={(nc) => {
          setAdding(false);
          setEdit(false);
          setNewc(nc);
          if (nc.size) setToast({ msg: `같이 쓸 때 볼 것이 ${nc.size}개 새로 생겼어요` });
        }}
      />
    )
    : null;
  const toastEl = toast ? <Toast msg={toast.msg} undo={toast.undo} onDone={clearToast} /> : null;

  if (shelfError) {
    // 못 읽은 채로 빈 화면 안내를 보이면 담아 둔 제품이 사라진 것처럼 보인다
    return (
      <>
        <TopBar />
        <main className="screen">
          <h1 className="hello">내 루틴</h1>
          <p className="note">내 루틴을 불러오지 못했어요. 위의 다시 시도를 눌러 주세요.</p>
        </main>
      </>
    );
  }

  if (!shelfReady || (ids.length && loading)) {
    return (
      <>
        <TopBar />
        <main className="screen">
          <h1 className="hello">내 루틴</h1>
          <p className="note">내 루틴을 불러오는 중이에요.</p>
        </main>
      </>
    );
  }

  if (!shelf.length) {
    const recentPs = recent.map((id) => byId.get(id)).filter((p): p is Product => !!p).slice(0, RECENT_TOP);
    const addRecent = async (p: Product) => {
      try {
        await addToShelf(p.id);
      } catch {
        setToast({ msg: "담지 못했어요. 다시 눌러 주세요." });
        return;
      }
      // 담는 순간 화면이 루틴으로 바뀌어 누른 버튼이 사라진다
      setTimeout(focusScreen, 0);
      setToast({ msg: `내 루틴에 담았어요 · ${p.displayName}`, undo: () => void removeFromShelf(p.id).catch(() => {}) });
    };
    return (
      <>
        <TopBar />
        <main className="screen">
          <h1 className="hello">내 루틴</h1>
          <p className="note">쓰는 제품을 담으면 아침·저녁 순서와 같이 쓸 때 지킬 것을 알려 줘요</p>
          <button type="button" className="btn-line" onClick={() => setAdding(true)}>쓰는 제품 담기</button>
          {recentPs.length
            ? (
              <div>
                <Sec label="최근 본 제품에서 담기" />
                <ProductList
                  products={recentPs}
                  label="최근 본 제품"
                  action={(p) => (
                    <button type="button" className="addone" aria-label={"담기: " + p.displayName} onClick={() => void addRecent(p)}>
                      담기
                    </button>
                  )}
                />
              </div>
            )
            : null}
        </main>
        {sheet}
        {toastEl}
      </>
    );
  }

  // 오늘 루틴
  const steps = routine(shelf, rt);
  const w = weekPlan(shelf);
  // 얼굴 루틴에 안 맞는 종류(바디·헤어·메이크업)는 아침·저녁 어느 쪽에도 없다
  const inAny = new Set([...routine(shelf, "am"), ...routine(shelf, "pm")].map((x) => x.product.id));
  const skipped = shelf.filter((p) => !inAny.has(p.id)).length;
  const hasRet = !!w?.includes("ret");
  const hasAha = !!w?.includes("aha");
  // 지킬 것 / 걱정 안 해도 되는 것
  const cs = combosFor(shelf);
  const need = cs.filter((c) => c.act !== SAFE);
  const ok = cs.filter((c) => c.act === SAFE);
  // 전성분에 이름만 있는 제품이 아니라, 그 성분을 주로 쓰는 제품끼리만 겹침을 알린다
  const nia = shelf.filter((p) => actsOf(p).includes("nia"));
  const rets = shelf.filter((p) => actsOf(p).includes("ret"));

  // 내 고민에 더 채울 수 있는 성분: 고민마다 담은 제품에 없는 성분을 3개까지. 누르면 그 고민 화면이 그 성분으로 좁혀져 열린다
  const mc = CONCERN_IDS.filter((c) => concerns.includes(c));
  const sun = shelf.some(isSun);
  const cover = mc.map((c) => {
    const C = CONCERN[c];
    const have = C.ings.filter((i) => shelf.some((p) => findIng(p.inci, i)));
    const lack = C.ings
      .filter((i) => !have.includes(i) && fillable(c, i) && products.some((p) => findIng(p.inci, i)))
      .sort((a, b) => (concernEvidence(c, b)?.grade ?? 0) - (concernEvidence(c, a)?.grade ?? 0))
      .slice(0, 3);
    return { c, have, lack, needSun: !!C.sun && !sun };
  });

  const remove = async (p: Product) => {
    const left = ids.length - 1;
    const at = shelf.findIndex((x) => x.id === p.id);
    setNewc(new Set());
    if (!left) setEdit(false);
    try {
      await removeFromShelf(p.id);
    } catch {
      setToast({ msg: "빼지 못했어요. 다시 눌러 주세요." });
      return;
    }
    // 누른 버튼이 줄과 함께 사라진다. 초점이 body 로 떨어지지 않게 다음 줄의 빼기 버튼(없으면 화면 본문)으로 옮긴다
    setTimeout(() => {
      const btns = listRef.current?.querySelectorAll<HTMLElement>(".rm");
      if (btns?.length) btns[Math.min(at, btns.length - 1)].focus();
      else focusScreen();
    }, 0);
    setToast({ msg: `내 루틴에서 뺐어요 · ${p.displayName}`, undo: () => void addToShelf(p.id).catch(() => {}) });
  };

  return (
    <>
      <TopBar />
      <main className="screen">
        <h1 className="hello">내 루틴</h1>
        <button type="button" className="addbtn" onClick={() => setAdding(true)}>
          {PLUS}제품 담기 (지금 {shelf.length}개)
        </button>

        <div data-sec="routine">
          <Sec label="오늘 루틴" />
          <div className="seg slot" role="group" aria-label="시간대">
            {([["am", "아침"], ["pm", "저녁"]] as const).map(([v, t]) => (
              <button key={v} type="button" aria-pressed={rt === v} onClick={() => setRt(v)}>{t}</button>
            ))}
          </div>
          {steps.length
            ? (
              <ol className="rt">
                {steps.map((s, i) => (
                  <li key={s.product.id}>
                    <button type="button" onClick={() => navigate(`/product/${s.product.id}`)}>
                      <span className="n">{i + 1}</span>
                      <Art p={s.product} />
                      <span className="tx">
                        <b>{s.product.displayName}</b>
                        <small>{s.why}</small>
                      </span>
                      {s.days ? <span className="fq">{s.days}</span> : <span></span>}
                    </button>
                  </li>
                ))}
              </ol>
            )
            : <p className="note flat">이 시간대에 쓸 제품이 없어요.</p>}
          {skipped
            ? <p className="note flat after">루틴에 넣지 않은 제품 {skipped}개(바디·헤어·메이크업)</p>
            : null}
          {rt === "pm" && w
            ? (
              <>
                <div className="wk" aria-label="이번 주 저녁">
                  {DAYS.map((d, i) => (
                    <div key={d} className={w[i] ? "" : "rest"}>
                      <span>{d}</span>
                      <b>{w[i] ? ACTN[w[i] as keyof typeof ACTN] : "쉼"}</b>
                    </div>
                  ))}
                </div>
                <p className="note">
                  {hasRet && hasAha
                    ? "레티놀과 AHA는 다른 날 저녁에 나눠요."
                    : hasRet
                    ? "레티놀은 이틀에 한 번으로 시작해요."
                    : "AHA는 일주일에 두 번으로 시작해요."}
                  {" "}예시 일정이라 피부 상태에 맞춰 조절해요.
                </p>
              </>
            )
            : null}
        </div>

        <div data-sec="need">
          <Sec label={`같이 쓸 때 지킬 것 ${need.length}`} />
          {need.length
            ? (
              <div className="combos">
                {need.map((c) => <ComboCard key={c.id} c={c} keys={shelf} names={byId} isNew={newc.has(c.id)} />)}
              </div>
            )
            : <p className="note flat">지킬 것이 없어요.</p>}
        </div>
        {ok.length
          ? (
            <div data-sec="ok">
              <Sec label={`걱정 안 해도 되는 것 ${ok.length}`} />
              <div className="combos">
                {ok.map((c) => <ComboCard key={c.id} c={c} keys={shelf} names={byId} isNew={newc.has(c.id)} />)}
              </div>
            </div>
          )
          : null}
        <p className="note">‘같이 쓰면 안 된다’는 말마다 연구를 찾아 근거가 있는지 표시했어요. 한 제품 안에 함께 든 성분은 따지지 않아요.</p>

        {nia.length > 1 || rets.length > 1
          ? (
            <div data-sec="overlap">
              <Sec label="겹치는 성분" />
              <div className="overlaps">
                {nia.length > 1
                  ? (
                    <p>
                      <b>나이아신아마이드가 {nia.length}개 제품에 겹쳐요.</b>{" "}
                      {someNames(nia)}. 한 단계로 충분하면 하나는 빼도 돼요.
                    </p>
                  )
                  : null}
                {rets.length > 1
                  ? (
                    <p>
                      <b>레티놀 제품이 {rets.length}개예요.</b>{" "}
                      {someNames(rets)}. 같은 날에는 하나만 쓰세요.
                    </p>
                  )
                  : null}
              </div>
            </div>
          )
          : null}

        <div data-sec="fill">
          <Sec label="내 고민에 더 채울 수 있는 성분" />
          {cover.length
            ? (
              <div className="cov">
                {cover.map(({ c, have, lack, needSun }) => (
                  <div key={c}>
                    <b>{concernName(c, refs)}</b>
                    {have.length
                      ? (
                        <p className="cov-have">
                          <FitMark kind="good" />
                          <span>담은 제품에 있어요: {have.map((i) => ingLabel(i, commonNameOf(i))).join(", ")}</span>
                        </p>
                      )
                      : <p className="miss">이 고민에 쓰는 성분이 담은 제품에 아직 없어요.</p>}
                    {needSun ? <p className="miss">선크림이 없어요. 이 고민은 선크림이 먼저예요.</p> : null}
                    {lack.length || needSun
                      ? (
                        <div className="fill">
                          {needSun
                            ? <button type="button" aria-label="선크림 찾기" onClick={() => navigate(`/search?q=${encodeURIComponent("선크림")}`)}>{PLUS}선크림</button>
                            : null}
                          {lack.map((i) => (
                            <button
                              key={i}
                              type="button"
                              aria-label={i + " 든 제품 보기"}
                              onClick={() => navigate(`/concern/${c}?ing=${encodeURIComponent(i)}`)}
                            >
                              {PLUS}
                              {ingLabel(i, commonNameOf(i))}
                            </button>
                          ))}
                        </div>
                      )
                      : null}
                  </div>
                ))}
              </div>
            )
            : (
              <p className="note flat">
                고민을 고르면 빠진 성분을 알려 줘요{" "}
                <button type="button" className="linkbtn" onClick={() => navigate("/me")}>고민 고르기</button>
              </p>
            )}
        </div>

        <div data-sec="items">
          <Sec label={`담은 제품 ${shelf.length}`} btn={[edit ? "빼기 끝내기" : "빼기", () => setEdit(!edit)]} />
          <div className="list" aria-label="담은 제품" ref={listRef}>
            {shelf.map((p) =>
              edit
                ? (
                  <div className="erow" key={p.id}>
                    <ProductRow p={p} />
                    <button type="button" className="rm" aria-label={"내 루틴에서 빼기: " + p.displayName} onClick={() => void remove(p)}>
                      빼기
                    </button>
                  </div>
                )
                : <ProductRow key={p.id} p={p} />
            )}
          </div>
        </div>
        <HowLink onClick={() => setHow(true)} />
        <PrivacyLink />
      </main>
      {sheet}
      {how ? <HowSheet topic="routine" onClose={() => setHow(false)} /> : null}
      {toastEl}
    </>
  );
}
