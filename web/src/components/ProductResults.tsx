// 제품 목록 한 묶음: 종류 고르기, 통과만 보기, 정렬, 더 보기. 검색·성분 화면이 같이 쓴다
import { useEffect, useMemo, useState, type ReactNode } from "react";
import { judge } from "@core/mod.ts";
import { sortHits, type Hit, type SortKey } from "../data/search";
import { useAppData } from "../state";
import { Sec } from "./layout";
import { ProductList } from "./ProductRow";

const PAGE = 30;
const SORTS: [SortKey, string][] = [["best", "추천순"], ["price", "낮은 가격순"], ["perMl", "ml당 가격순"]];

export function ProductResults(
  { hits, label = "제품", cat: catProp, onCat, empty }: {
    hits: Hit[];
    /** 구역 제목. 종류를 고르면 그 종류 이름으로 바뀐다 */
    label?: string;
    /** 종류를 주소에 두는 화면(검색)은 값과 바꾸기를 넘긴다. 안 넘기면 안에서 기억한다 */
    cat?: string;
    onCat?: (c: string) => void;
    /** 하나도 없을 때 보여 줄 것 */
    empty: ReactNode;
  },
) {
  const { rules } = useAppData();
  const [catState, setCatState] = useState("");
  const cat = onCat ? catProp ?? "" : catState;
  const setCat = onCat ?? setCatState;
  const [passOnly, setPassOnly] = useState(false);
  const [sort, setSort] = useState<SortKey>("best");
  const [shown, setShown] = useState(PAGE);
  useEffect(() => setShown(PAGE), [hits, cat, passOnly, sort]);

  const rulesKey = [...rules].sort().join("|");
  const { judged, cats } = useMemo(() => {
    const judged = hits.map((h) => ({ ...h, level: judge(h.p, rules).level }));
    const m = new Map<string, number>();
    for (const h of judged) m.set(h.p.cat, (m.get(h.p.cat) ?? 0) + 1);
    return { judged, cats: [...m].sort((a, b) => b[1] - a[1]) };
    // rules 는 그릴 때마다 새 Set 이라 내용(글자)으로 비교한다
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hits, rulesKey]);

  const inCat = judged.filter((h) => !cat || h.p.cat === cat);
  const pc = inCat.filter((h) => h.level === "pass").length;
  const rows = sortHits(inCat.filter((h) => !passOnly || h.level === "pass"), sort);

  return (
    <div>
      <Sec label={`${cat || label} ${inCat.length}`} />
      {judged.length
        ? (
          <>
            {cats.length > 1 || cat
              ? (
                <div className="seg scroll" style={{ marginBottom: 8 }} role="group" aria-label="종류">
                  <button type="button" aria-pressed={!cat} onClick={() => setCat("")}>전체 {judged.length}</button>
                  {cats.map(([c, n]) => (
                    <button key={c} type="button" aria-pressed={cat === c} onClick={() => setCat(cat === c ? "" : c)}>{c} {n}</button>
                  ))}
                </div>
              )
              : null}
            <div className="filterbar">
              <div className="seg">
                <button type="button" aria-pressed={!passOnly} onClick={() => setPassOnly(false)}>전체 {inCat.length}</button>
                <button type="button" aria-pressed={passOnly} onClick={() => setPassOnly(true)}>통과만 {pc}</button>
              </div>
              <select aria-label="정렬" value={sort} onChange={(e) => setSort(e.target.value as SortKey)}>
                {SORTS.map(([k, lab]) => <option key={k} value={k}>{lab}</option>)}
              </select>
            </div>
            <ProductList products={rows.slice(0, shown).map((r) => r.p)} />
            {rows.length > shown
              ? (
                <button type="button" className="btn-line" style={{ marginTop: 12, width: "100%" }} onClick={() => setShown(shown + PAGE)}>
                  더 보기 ({shown}/{rows.length})
                </button>
              )
              : null}
            {!rows.length ? <p className="note">이 조건에 맞는 제품이 없어요.</p> : null}
          </>
        )
        : empty}
    </div>
  );
}
