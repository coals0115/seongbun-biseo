// 내 화장대 (프로토타입 vShelf): 고민 → 맞는 성분, 아침·저녁 루틴, 요일표, 같이 쓸 때 지킬 것, 담아 둔 제품
import { useCallback, useState } from "react";
import { useNavigate } from "react-router-dom";
import { ACTN, CONCERN, combosFor, DAYS, routine, weekPlan, type Product } from "@core/mod.ts";
import { useAppData, useProductMap } from "../state";
import { AddSheet } from "../components/AddSheet";
import { Art } from "../components/Art";
import { ComboCard, SAFE } from "../components/ComboCard";
import { HowLink, HowSheet } from "../components/HowSheet";
import { Sec, Toast, TopBar } from "../components/layout";
import { SaveAccount } from "../components/SaveAccount";
import { AvoidPicker, CONCERN_IDS, ConcernPicker, concernName } from "../components/pickers";
import { ProductRow } from "../components/ProductRow";

export const PLUS = (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true">
    <path d="M12 5v14M5 12h14" />
  </svg>
);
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

  const shelf: Product[] = ids.map((id) => byId.get(id)).filter((p): p is Product => !!p);
  const sheet = adding
    ? (
      <AddSheet
        onDone={(nc) => {
          setAdding(false);
          setEdit(false);
          setNewc(nc);
          if (nc.size) setToast({ msg: `새로 생긴 조합 ${nc.size}개에 표시했어요` });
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
          <p className="note">화장대를 불러오지 못했어요. 위의 「다시 시도」를 눌러 주세요.</p>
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
          <p className="note">화장대를 불러오는 중이에요.</p>
        </main>
      </>
    );
  }

  if (!shelf.length) {
    return (
      <>
        <TopBar />
        <main className="screen">
          <h1 className="hello">내 화장대</h1>
          <div className="empty">
            <b>내 루틴 점검하기</b>
            <p>고민과 피하고 싶은 것, 지금 쓰는 제품을 알려 주면 내 기준으로 판정하고, 아침·저녁 루틴과 같이 쓸 때 지킬 것을 맞춰 봐요.</p>
            <div className="stepn"><span>1</span>고민 고르기 · 여러 개 골라도 돼요</div>
            <ConcernPicker />
            <div className="stepn"><span>2</span>피하고 싶은 것 · 여러 개 골라도 돼요</div>
            <AvoidPicker />
            <div className="stepn"><span>3</span>지금 쓰는 제품 담기</div>
            <button type="button" className="addbtn" onClick={() => setAdding(true)}>{PLUS}제품 담기</button>
          </div>
          <p className="note">제품 화면의 「내 화장대에 담기」로도 담을 수 있어요.</p>
        </main>
        {sheet}
        {toastEl}
      </>
    );
  }

  // 1. 내 고민 → 맞는 성분이 화장대에 있나
  const mc = CONCERN_IDS.filter((c) => concerns.includes(c));
  const sun = shelf.some((p) => p.cat === "선크림");
  // 2. 루틴
  const steps = routine(shelf, rt);
  const w = weekPlan(shelf);
  // 3. 지킬 것 / 걱정 안 해도 되는 것
  const cs = combosFor(shelf);
  const need = cs.filter((c) => c.act !== SAFE);
  const ok = cs.filter((c) => c.act === SAFE);
  const nia = shelf.filter((p) => p.inci.includes("나이아신아마이드"));

  const remove = async (p: Product) => {
    const left = ids.length - 1;
    setNewc(new Set());
    if (!left) setEdit(false);
    try {
      await removeFromShelf(p.id);
    } catch {
      setToast({ msg: "빼지 못했어요. 다시 해 주세요" });
      return;
    }
    setToast({ msg: `화장대에서 뺐어요 · ${p.displayName}`, undo: () => void addToShelf(p.id).catch(() => {}) });
  };

  return (
    <>
      <TopBar />
      <main className="screen">
        <h1 className="hello">내 화장대</h1>
        <p className="note">담아 둔 제품으로 내 고민에 맞는 성분이 있는지 보고, 아침·저녁 루틴을 짜요.</p>
        <button type="button" className="addbtn" onClick={() => setAdding(true)}>
          {PLUS}제품 담기 · 지금 {shelf.length}개
        </button>

        <div>
          <Sec label="내 고민에 맞는 성분" />
          <ConcernPicker style={{ marginBottom: 10 }} />
          {!mc.length ? <p className="note">고민을 고르면 화장대에 맞는 성분이 있는지 맞춰 봐요.</p> : (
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
                      {i}
                    </button>
                  )),
                ];
                return (
                  <div key={c}>
                    <b>{concernName(c, refs)}</b>
                    {have.length
                      ? <div className="good-list">{have.map((i) => <span key={i}>{CHECK}{i}</span>)}</div>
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
          )}
        </div>

        <div>
          <Sec label="내 루틴" />
          <div className="seg" style={{ marginBottom: 10 }}>
            {([["am", "아침"], ["pm", "저녁"]] as const).map(([v, t]) => (
              <button key={v} type="button" aria-pressed={rt === v} onClick={() => setRt(v)}>{t}</button>
            ))}
          </div>
          {steps.length
            ? (
              <ol className="rt">
                {steps.map((s, i) => (
                  <li key={s.product.id}>
                    <span className="n">{i + 1}</span>
                    <Art p={s.product} />
                    <span className="tx">
                      <b>{s.product.displayName}</b>
                      <small>{s.why}</small>
                    </span>
                    {s.days ? <span className="fq">{s.days}</span> : <span></span>}
                  </li>
                ))}
              </ol>
            )
            : <p className="note">이 시간대에 쓸 제품이 없어요.</p>}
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
                  레티놀과 AHA는 다른 날 저녁에 나눠요. 처음 2주는 이틀에 한 번으로 시작해요.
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
            : <p className="note">지킬 조합이 없어요.</p>}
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
        <p className="note">「같이 쓰면 안 된다」는 말마다 연구를 찾아 근거가 있는지 표시해요. 한 제품 안에 같이 든 성분은 보지 않아요.</p>
        {nia.length > 1
          ? (
            <div className="callout">
              <b>나이아신아마이드가 {nia.length}개 제품에 겹쳐요.</b>{" "}
              {nia.map((p) => p.displayName).join(", ")}. 한 단계로 충분하면 하나는 빼도 돼요.
            </div>
          )
          : null}

        <div>
          <Sec label={`담아 둔 제품 ${shelf.length}`} btn={[edit ? "완료" : "빼기", () => setEdit(!edit)]} />
          <div className="list" aria-label="담아 둔 제품">
            {shelf.map((p) =>
              edit
                ? (
                  <div className="erow" key={p.id}>
                    <ProductRow p={p} />
                    <button type="button" className="rm" aria-label={"화장대에서 빼기: " + p.displayName} onClick={() => void remove(p)}>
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
