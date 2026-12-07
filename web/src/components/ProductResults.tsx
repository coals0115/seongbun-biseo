// 제품 목록 한 묶음: 종류 고르기, 통과만 보기, 정렬, 더 보기. 검색·성분 화면이 같이 쓴다
import { useLayoutEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { useLocation } from "react-router-dom";
import { judge } from "@core/mod.ts";
import { readView, writeView } from "../data/recentSearch";
import { sortHits, type Hit, type SortKey } from "../data/search";
import { useAppData } from "../state";
import { Sec } from "./layout";
import { ProductList } from "./ProductRow";

const PAGE = 30;
const SORTS: [SortKey, string][] = [["best", "추천순"], ["price", "낮은 가격순"], ["perMl", "ml당 가격순"]];

interface View {
  key: string;
  sort: SortKey;
  passOnly: boolean;
  shown: number;
  /** 종류를 주소에 두지 않는 화면(성분·근거 정리)에서 고른 종류 */
  cat: string;
}

/** 이 방문 기록 칸에서 골라 둔 것을 읽는다. 처음 온 칸이면 정렬·통과만은 직전 것을 잇고 나머지는 처음 값 */
function loadView(key: string, prev?: View): View {
  const v = readView(key);
  return {
    key,
    sort: SORTS.some(([k]) => k === v.sort) ? v.sort as SortKey : prev?.sort ?? "best",
    passOnly: typeof v.passOnly === "boolean" ? v.passOnly : prev?.passOnly ?? false,
    shown: typeof v.shown === "number" && v.shown >= PAGE ? v.shown : PAGE,
    cat: typeof v.cat === "string" ? v.cat : "",
  };
}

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
  // 제품을 보고 뒤로 오면 같은 방문 기록 칸(location.key)으로 돌아온다. 그 칸에 정렬·통과만·펼친 개수·스크롤을 둔다
  const loc = useLocation();
  const vkey = `${loc.key}|${loc.pathname}${loc.search}|${label}`;
  const [state, setState] = useState(() => loadView(vkey));
  let view = state;
  if (view.key !== vkey) {
    view = loadView(vkey, state);
    setState(view);
  }
  const update = (patch: Partial<Omit<View, "key">>) => {
    const next = { ...view, ...patch };
    setState(next);
    writeView(vkey, { sort: next.sort, passOnly: next.passOnly, shown: next.shown, cat: next.cat });
  };
  const { sort, passOnly, shown } = view;
  const cat = onCat ? catProp ?? "" : view.cat;
  const setCat = onCat ?? ((c: string) => update({ cat: c, shown: PAGE }));

  // 스크롤: 화면(main)이 굴러갈 때마다 적어 두고, 이 칸으로 돌아오면 그 자리로 간다
  const root = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const main = root.current?.closest("main");
    if (!main) return;
    const saved = readView(vkey).scroll;
    if (typeof saved === "number" && saved > 0) main.scrollTop = saved;
    let last = -1;
    let timer: ReturnType<typeof setTimeout> | null = null;
    const flush = () => {
      timer = null;
      if (last >= 0) writeView(vkey, { scroll: last });
      last = -1;
    };
    const onScroll = () => {
      last = main.scrollTop;
      timer ??= setTimeout(flush, 150);
    };
    main.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      main.removeEventListener("scroll", onScroll);
      if (timer) clearTimeout(timer);
      flush();
    };
  }, [vkey]);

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
  // 켜 둔 기준이 하나도 없으면 「통과」는 안전 규칙만 본 결과다
  const noRules = rules.size === 0;

  return (
    <div ref={root}>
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
                <button type="button" aria-pressed={!passOnly} onClick={() => update({ passOnly: false, shown: PAGE })}>전체 {inCat.length}</button>
                <button type="button" aria-pressed={passOnly} onClick={() => update({ passOnly: true, shown: PAGE })}>
                  {noRules ? "걸림 없음" : "통과만"} {pc}
                </button>
              </div>
              <select aria-label="정렬" value={sort} onChange={(e) => update({ sort: e.target.value as SortKey, shown: PAGE })}>
                {SORTS.map(([k, lab]) => <option key={k} value={k}>{lab}</option>)}
              </select>
            </div>
            {noRules ? <p className="note" style={{ margin: "0 0 8px" }}>아직 내 기준이 없어요. 지금은 안전 규칙만 봤어요.</p> : null}
            <ProductList products={rows.slice(0, shown).map((r) => r.p)} />
            {rows.length > shown
              ? (
                <button type="button" className="btn-line" style={{ marginTop: 12, width: "100%" }} onClick={() => update({ shown: shown + PAGE })}>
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
