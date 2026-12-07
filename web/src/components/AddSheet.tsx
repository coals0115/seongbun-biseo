// 내 루틴에 담기 시트 (프로토타입 openAdd). 여러 개를 연달아 담고, 담을 때마다 지킬 것을 바로 알려 준다
import { useCallback, useRef, useState, type ReactNode } from "react";
import { combosFor, judge } from "@core/mod.ts";
import { goodsNoOf } from "../data/products";
import { searchProducts } from "../data/search";
import { useAppData, useProductMap } from "../state";
import { Art } from "./Art";
import { SAFE } from "./ComboCard";
import { Sheet } from "./layout";
import { LV, Stamp } from "./verdict";

const MAX = 40;

export function AddSheet({ onDone }: { onDone: (newCombos: Set<string>) => void }) {
  const { products, shelf, rules, addToShelf, removeFromShelf } = useAppData();
  const byId = useProductMap();
  const shelfPs = () => shelf.map((id) => byId.get(id)).filter((p) => !!p);
  const [before] = useState(() => new Set(combosFor(shelfPs()).map((c) => c.id)));
  // 시트를 연 시점에 담겨 있던 제품. 목록 순서를 이것으로 고정해, 담거나 빼도 그 줄이 자리를 지킨다
  const [first] = useState(() => new Set(shelf));
  const [q, setQ] = useState("");
  const [live, setLive] = useState<ReactNode>("지금 쓰는 제품을 찾아 담아 주세요. 여러 개를 이어서 담을 수 있어요.");

  const finish = () => {
    const now = combosFor(shelfPs()).map((c) => c.id).filter((id) => !before.has(id));
    onDone(new Set(now));
  };
  // 시트는 onClose 가 바뀌면 닫기 버튼으로 포커스를 옮긴다. 입력 중에 포커스를 뺏지 않게 고정한다
  const finishRef = useRef(finish);
  finishRef.current = finish;
  const close = useCallback(() => finishRef.current(), []);

  const ql = q.trim().toLowerCase();
  const isLink = /https?:|\.co|\.kr/.test(ql);
  const no = isLink ? goodsNoOf(q) : null;
  const linked = no ? products.find((p) => p.id.toUpperCase() === no.toUpperCase()) : undefined;
  let body: ReactNode;
  if (isLink && !no) {
    // 쿠팡 같은 다른 쇼핑몰 주소, 올리브영 단축 주소(상품 번호가 없는 주소)
    body = <p className="note">올리브영 상품 페이지 주소만 찾을 수 있어요. 제품 이름으로 찾아보세요.</p>;
  } else if (isLink && !linked) {
    body = <p className="note">아직 성분 비서에 없는 제품이라 담을 수 없어요. 성분은 전성분 확인에서 바로 볼 수 있어요.</p>;
  } else {
    // 검색 화면과 같은 방식으로 찾는다(여러 낱말·성분·종류). 담아 둔 제품을 먼저, 그다음 인기순
    const rank = (p: { rank?: number | null }) => p.rank ?? 1e9;
    const pool = ql ? searchProducts(products, q).hits.map((h) => h.p) : products;
    // 링크로 담을 수 있는 제품은 이름으로도 담을 수 있어야 해서 종류로 거르지 않는다(전에는 패치만 빠져 있었다)
    const ks = linked ? [linked] : [...pool]
      .sort((a, b) => Number(first.has(b.id)) - Number(first.has(a.id)) || rank(a) - rank(b)).slice(0, MAX);
    body = (
      <div>
        {linked ? <p className="note" style={{ margin: "4px 0 0" }}>링크에서 찾은 제품</p> : null}
        {ks.map((p) => {
          const inS = shelf.includes(p.id);
          const level = judge(p, rules).level;
          return (
            <div className="pickrow" key={p.id}>
              <Art p={p} />
              <span className="tx">
                <b>{p.displayName}</b>
                <small>
                  {/* 목록 줄과 같이, 걸리는 것이 있을 때만 배지를 그린다 */}
                  {level === "pass" ? null : <Stamp level={level} />}
                  <span>{p.brand}</span>
                </small>
              </span>
              <button
                type="button"
                className="addone"
                aria-pressed={inS}
                aria-label={(inS ? "빼기: " : "담기: ") + p.displayName}
                onClick={async () => {
                  try {
                    if (inS) {
                      await removeFromShelf(p.id);
                      setLive(`뺐어요 · ${p.displayName}`);
                      return;
                    }
                    const n = combosFor([...shelfPs(), p], p.id).filter((c) => c.act !== SAFE);
                    const j = judge(p, rules);
                    await addToShelf(p.id);
                    setLive(
                      <>
                        <b>담았어요 · {p.displayName}</b>
                        {j.level === "pass" ? null : (
                          <>
                            <br />{LV[j.level][0]} · 걸리는 성분 {j.found.flatMap((f) => f.items).join(", ")}
                          </>
                        )}
                        <br />
                        {n.length ? `같이 쓸 때 지킬 것: ${n.map((c) => c.act).join(" / ")}` : "내 루틴 제품과 같이 써도 괜찮아요."}
                      </>,
                    );
                  } catch {
                    setLive(inS ? "빼지 못했어요. 다시 눌러 주세요." : "담지 못했어요. 다시 눌러 주세요.");
                  }
                }}
              >
                {inS ? "빼기" : "담기"}
              </button>
            </div>
          );
        })}
        {!ks.length ? <p className="note">검색 결과가 없어요. 브랜드와 제품 이름을 띄어 써 보세요. 예: 라운드랩 독도 토너</p> : null}
      </div>
    );
  }

  return (
    <Sheet
      title="내 루틴에 담기"
      onClose={close}
      footer={
        <div className="sfoot">
          <button type="button" className={"save" + (shelf.length ? "" : " ghost")} style={{ width: "100%" }} onClick={close}>
            {shelf.length ? `다 담았어요 (${shelf.length}개)` : "닫기"}
          </button>
        </div>
      }
    >
      <form className="search" onSubmit={(e) => e.preventDefault()}>
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
          <circle cx="11" cy="11" r="6.5" />
          <path d="m16 16 4 4" />
        </svg>
        <input
          placeholder="제품 이름, 성분, 올리브영 링크"
          aria-label="담을 제품 찾기"
          autoComplete="off"
          value={q}
          onChange={(e) => setQ(e.target.value)}
        />
      </form>
      <div className="fill">
        <span>예:</span>
        {["레티놀", "선크림"].map((t) => <button key={t} type="button" onClick={() => setQ(t)}>{t}</button>)}
      </div>
      <p className="live" aria-live="polite">{live}</p>
      {body}
    </Sheet>
  );
}
