// 내 화장대 (프로토타입 vShelf): 고민 → 맞는 성분, 아침·저녁 루틴, 요일표, 같이 쓸 때 지킬 것, 담아 둔 제품
import { useCallback, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { actsOf, ACTN, commonNameOf, CONCERN, combosFor, DAYS, isSun, routine, weekPlan, type Product } from "@core/mod.ts";
import { useAppData, useProductMap } from "../state";
import { AddSheet } from "../components/AddSheet";
import { Art } from "../components/Art";
import { ComboCard, SAFE } from "../components/ComboCard";
import { HowLink, HowSheet } from "../components/HowSheet";
import { focusScreen, Sec, Toast, TopBar } from "../components/layout";
import { SaveAccount } from "../components/SaveAccount";
import { AvoidPicker, CONCERN_IDS, ConcernPicker, concernName } from "../components/pickers";
import { ProductRow } from "../components/ProductRow";
import { ingLabel } from "../lib/words";

export const PLUS = (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true">
    <path d="M12 5v14M5 12h14" />
  </svg>
);
/** 안내에 제품 이름은 3개까지만 쓰고 나머지는 「외 N개」 */
const someNames = (ps: Product[]) =>
  ps.slice(0, 3).map((p) => p.displayName).join(", ") + (ps.length > 3 ? ` 외 ${ps.length - 3}개` : "");

const CHECK = (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="m5 12.5 4.5 4.5L19 7.5" />
  </svg>
);

export default function Shelf() {
  const navigate = useNavigate();
  const { products, shelf: ids, shelfReady, shelfError, concerns, refs, loading, removeFromShelf, addToShelf } = useAppData();
  const byId = useProductMap();
  const [rt, setRt] = useState<"am" | "pm">("am");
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
    // 못 읽은 채로 빈 화장대 안내를 보이면 담아 둔 제품이 사라진 것처럼 보인다
    return (
      <>
        <TopBar />
        <main className="screen">
          <h1 className="hello">내 화장대</h1>
          <p className="note">내 화장대를 불러오지 못했어요. 위의 「다시 시도」를 눌러 주세요.</p>
        </main>
      </>
    );
  }

  if (!shelfReady || (ids.length && loading)) {
    return (
      <>
        <TopBar />
        <main className="screen">
          <h1 className="hello">내 화장대</h1>
          <p className="note">내 화장대를 불러오는 중이에요.</p>
        </main>
      </>
    );
  }

  // 1. 내 고민 → 맞는 성분이 화장대에 있나. 담은 제품이 없어도 채울 수 있는 성분은 보여 준다
  const mc = CONCERN_IDS.filter((c) => concerns.includes(c));
  const sun = shelf.some(isSun);
  const cover = !mc.length ? null : (
    <div className="cov">
      {mc.map((c) => {
        const C = CONCERN[c];
        const have = C.ings.filter((i) => shelf.some((p) => p.inci.includes(i)));
        const lack = C.ings.filter((i) => !have.includes(i) && products.some((p) => p.inci.includes(i))).slice(0, 3);
        const fills = [
          ...(C.sun && !sun
            ? [<button key="sun" type="button" onClick={() => navigate(`/search?q=${encodeURIComponent("선크림")}`)}>{PLUS}선크림</button>]
            : []),
          ...lack.map((i) => (
            <button key={i} type="button" aria-label={i + " 든 제품 찾기"} onClick={() => navigate(`/search?q=${encodeURIComponent(i)}`)}>
              {PLUS}
              {ingLabel(i, commonNameOf(i))}
            </button>
          )),
        ];
        return (
          <div key={c}>
            <b>{concernName(c, refs)}</b>
            {have.length
              ? <div className="good-list">{have.map((i) => <span key={i}>{CHECK}{ingLabel(i, commonNameOf(i))}</span>)}</div>
              : <p className="miss">맞는 성분이 화장대에 아직 없어요.</p>}
            {C.sun && !sun ? <p className="miss">선크림이 없어요. 이 고민은 선크림이 먼저예요.</p> : null}
            {fills.length
              ? (
                <div className="fill">
                  <span>{have.length ? "더 채울 수 있는 성분" : "채울 수 있는 성분"}</span>
                  {fills}
                </div>
              )
              : null}
          </div>
        );
      })}
    </div>
  );

  if (!shelf.length) {
    return (
      <>
        <TopBar />
        <main className="screen">
          <h1 className="hello">내 화장대</h1>
          {/* 탭 이름만 보면 담아 둔 제품 목록을 기대한다. 무엇을 하는 곳이고 왜 비었는지 먼저 말한다 */}
          <p className="note">담아 둔 제품을 모아 보고 아침·저녁 루틴을 짜는 곳이에요. 아직 담은 제품이 없어서, 고민과 쓰는 제품부터 물어봐요.</p>
          <div className="empty">
            <b>내 루틴 짜 보기</b>
            <p>고민과 지금 쓰는 제품을 알려 주면 아침·저녁 루틴을 짜 드려요.</p>
            <div className="stepn"><span>1</span>고민 (여러 개 골라도 돼요)</div>
            <ConcernPicker />
            {cover}
            <div className="stepn"><span>2</span>피할 성분 묶음 (여러 개 골라도 돼요)</div>
            <AvoidPicker />
            <div className="stepn"><span>3</span>지금 쓰는 제품 담기</div>
            <button type="button" className="addbtn" onClick={() => setAdding(true)}>{PLUS}제품 담기</button>
          </div>
          <p className="note">제품 화면에서도 바로 담을 수 있어요.</p>
        </main>
        {sheet}
        {toastEl}
      </>
    );
  }

  // 2. 루틴
  const steps = routine(shelf, rt);
  const w = weekPlan(shelf);
  // 얼굴 루틴에 안 맞는 종류(바디·헤어·메이크업)는 아침·저녁 어느 쪽에도 없다
  const inAny = new Set([...routine(shelf, "am"), ...routine(shelf, "pm")].map((x) => x.product.id));
  const skipped = shelf.filter((p) => !inAny.has(p.id)).length;
  const hasRet = !!w?.includes("ret");
  const hasAha = !!w?.includes("aha");
  // 3. 지킬 것 / 걱정 안 해도 되는 것
  const cs = combosFor(shelf);
  const need = cs.filter((c) => c.act !== SAFE);
  const ok = cs.filter((c) => c.act === SAFE);
  // 전성분에 이름만 있는 제품이 아니라, 그 성분을 주로 쓰는 제품끼리만 겹침을 알린다
  const nia = shelf.filter((p) => actsOf(p).includes("nia"));
  const rets = shelf.filter((p) => actsOf(p).includes("ret"));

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
    setToast({ msg: `내 화장대에서 뺐어요 · ${p.displayName}`, undo: () => void addToShelf(p.id).catch(() => {}) });
  };

  return (
    <>
      <TopBar />
      <main className="screen">
        <h1 className="hello">내 화장대</h1>
        <p className="note">담은 제품으로 아침·저녁 루틴을 짜고, 고민에 맞는 성분이 있는지 봐요.</p>
        <button type="button" className="addbtn" onClick={() => setAdding(true)}>
          {PLUS}제품 담기 (지금 {shelf.length}개)
        </button>

        <div>
          <Sec label="내 고민에 맞는 성분" />
          <ConcernPicker style={{ marginBottom: 10 }} />
          {cover ?? <p className="note">고민을 고르면 화장대에 맞는 성분이 있는지 알려 드려요.</p>}
        </div>

        <div>
          <Sec label="내 루틴" />
          <div className="seg" style={{ marginBottom: 7 }}>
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
            : <p className="note">이 시간대에 쓸 제품이 없어요.</p>}
          {skipped
            ? <p className="note" style={{ marginTop: 8 }}>루틴에 넣지 않은 제품 {skipped}개(바디·헤어·메이크업)</p>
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
                <p className="note" style={{ marginTop: 8 }}>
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

        <div>
          <Sec label={`같이 쓸 때 지킬 것 ${need.length}`} />
          {need.length
            ? (
              <div className="combos">
                {need.map((c) => <ComboCard key={c.id} c={c} keys={shelf} names={byId} isNew={newc.has(c.id)} />)}
              </div>
            )
            : <p className="note">지킬 것이 없어요.</p>}
        </div>
        {ok.length
          ? (
            <div>
              <Sec label={`걱정 안 해도 되는 것 ${ok.length}`} />
              <div className="combos">
                {ok.map((c) => <ComboCard key={c.id} c={c} keys={shelf} names={byId} isNew={newc.has(c.id)} />)}
              </div>
            </div>
          )
          : null}
        <p className="note">‘같이 쓰면 안 된다’는 말마다 연구를 찾아 근거가 있는지 표시했어요. 한 제품 안에 함께 든 성분은 따지지 않아요.</p>
        {nia.length > 1
          ? (
            <div className="callout">
              <b>나이아신아마이드가 {nia.length}개 제품에 겹쳐요.</b>{" "}
              {someNames(nia)}. 한 단계로 충분하면 하나는 빼도 돼요.
            </div>
          )
          : null}
        {rets.length > 1
          ? (
            <div className="callout">
              <b>레티놀 제품이 {rets.length}개예요.</b>{" "}
              {someNames(rets)}. 같은 날에는 하나만 쓰세요.
            </div>
          )
          : null}

        <div>
          <Sec label={`담은 제품 ${shelf.length}`} btn={[edit ? "빼기 끝내기" : "빼기", () => setEdit(!edit)]} />
          <div className="list" aria-label="담은 제품" ref={listRef}>
            {shelf.map((p) =>
              edit
                ? (
                  <div className="erow" key={p.id}>
                    <ProductRow p={p} />
                    <button type="button" className="rm" aria-label={"내 화장대에서 빼기: " + p.displayName} onClick={() => void remove(p)}>
                      빼기
                    </button>
                  </div>
                )
                : <ProductRow key={p.id} p={p} />
            )}
          </div>
        </div>
        <SaveAccount />
        <HowLink onClick={() => setHow(true)} />
      </main>
      {sheet}
      {how ? <HowSheet topic="routine" onClose={() => setHow(false)} /> : null}
      {toastEl}
    </>
  );
}
