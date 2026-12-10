// 제품 목록 한 묶음: 종류 고르기, 걸리는 성분 없는 것만, 정렬(추천순 안내 한 줄), 더 보기. 검색·고민·성분 화면이 같이 쓴다
import { useLayoutEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import type { ConcernId } from "@core/mod.ts";
import { rowFit } from "../lib/fit";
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
  /** 정렬을 여기서 직접 골랐나(주소로 받은 정렬이 아니다) */
  picked: boolean;
  passOnly: boolean;
  shown: number;
  /** 종류를 주소에 두지 않는 화면(성분·근거 정리)에서 고른 종류 */
  cat: string;
}

/** 이 방문 기록 칸에서 골라 둔 것을 읽는다. 처음 온 칸이면 정렬·통과만은 직전 것을 잇고 나머지는 처음 값 */
function loadView(key: string, search: string, prev?: View): View {
  const v = readView(key);
  const isSort = (x: unknown): x is SortKey => SORTS.some(([k]) => k === x);
  // 주소의 sort(제품 화면의 「ml당 싼 순으로 더 보기」)는 처음 한 번의 정렬이고, 여기서 고른 정렬이 있으면 그것이 먼저다
  // 직전 화면에서 잇는 것은 사용자가 직접 고른 정렬뿐이다. 주소로 받은 정렬이 다음 검색까지 따라가면 안 된다
  const asked = new URLSearchParams(search).get("sort");
  const saved = isSort(v.sort);
  return {
    key,
    sort: saved ? v.sort as SortKey : prev?.picked ? prev.sort : isSort(asked) ? asked : "best",
    picked: saved ? v.picked === true : prev?.picked ?? false,
    passOnly: typeof v.passOnly === "boolean" ? v.passOnly : prev?.passOnly ?? false,
    shown: typeof v.shown === "number" && v.shown >= PAGE ? v.shown : PAGE,
    cat: typeof v.cat === "string" ? v.cat : "",
  };
}

/** 추천순이 무엇을 먼저 놓는지 한 줄(설계서 5.3). 해당하는 단계만 적는다 */
export function bestNote(o: { named: boolean; concern: "mine" | "screen" | null; ings: boolean }): string {
  const steps = [
    o.named ? "이름이 바로 맞는 것" : "",
    o.concern === "screen" ? "이 고민 성분이 든 것" : o.concern === "mine" ? "내 고민 성분이 든 것" : "",
    "걸리는 성분이 없는 것",
  ].filter(Boolean);
  return `추천순은 ${steps.join(" → ")} → 올리브영 인기 순서예요. ${o.ings ? "함량 순서가 아니에요." : "가격은 따지지 않아요."}`;
}

export function ProductResults(
  { hits, label = "제품", cat: catProp, onCat, empty, ings, concerns, head }: {
    hits: Hit[];
    /** 구역 제목 바로 아래, 종류 칩 위에 놓을 것(고민 화면의 「성분으로 좁히기」 칩) */
    head?: ReactNode;
    /** 성분 화면, 성분으로 좁힌 고민 화면: 줄마다 이 성분의 함량(모르면 「함량 모름」)과 전성분 자리를 적는다 */
    ings?: readonly string[];
    /** 고민 화면: 줄의 「맞는 점」과 추천순을 이 고민으로 센다. 안 주면 저장한 내 고민 */
    concerns?: readonly ConcernId[];
    /** 구역 제목. 종류를 고르면 그 종류 이름으로 바뀐다 */
    label?: string;
    /** 종류를 주소에 두는 화면(검색)은 값과 바꾸기를 넘긴다. 안 넘기면 안에서 기억한다 */
    cat?: string;
    onCat?: (c: string) => void;
    /** 하나도 없을 때 보여 줄 것 */
    empty: ReactNode;
  },
) {
  const { rules, concerns: mine } = useAppData();
  const navigate = useNavigate();
  const screenConcerns = concerns?.length ? concerns : null;
  const useConcerns = screenConcerns ?? mine;
  // 제품을 보고 뒤로 오면 같은 방문 기록 칸(location.key)으로 돌아온다. 그 칸에 정렬·통과만·펼친 개수·스크롤을 둔다
  const loc = useLocation();
  const vkey = `${loc.key}|${loc.pathname}${loc.search}|${label}`;
  const [state, setState] = useState(() => loadView(vkey, loc.search));
  let view = state;
  if (view.key !== vkey) {
    view = loadView(vkey, loc.search, state);
    setState(view);
  }
  const update = (patch: Partial<Omit<View, "key">>) => {
    const next = { ...view, ...patch, picked: view.picked || patch.sort !== undefined };
    setState(next);
    writeView(vkey, { sort: next.sort, picked: next.picked, passOnly: next.passOnly, shown: next.shown, cat: next.cat });
  };
  const { sort, shown } = view;
  // 켜 둔 기준이 하나도 없으면 안전 규칙만 본 결과라, 거르기 단추를 내놓지 않고 걸러 두었던 것도 푼다
  const noRules = rules.size === 0;
  const passOnly = view.passOnly && !noRules;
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
  const concernsKey = useConcerns.join("|");
  const { judged, cats } = useMemo(() => {
    const judged = hits.map((h) => ({ ...h, ...rowFit(h.p, rules, useConcerns) }));
    const m = new Map<string, number>();
    for (const h of judged) m.set(h.p.cat, (m.get(h.p.cat) ?? 0) + 1);
    return { judged, cats: [...m].sort((a, b) => b[1] - a[1]) };
    // rules·고민은 그릴 때마다 새 값이라 내용(글자)으로 비교한다
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hits, rulesKey, concernsKey]);

  const inCat = judged.filter((h) => !cat || h.p.cat === cat);
  const pc = inCat.filter((h) => h.level === "pass").length;
  const rows = sortHits(inCat.filter((h) => !passOnly || h.level === "pass"), sort);
  const page = rows.slice(0, shown).map((r) => r.p);
  const note = bestNote({
    named: hits.some((h) => h.byName) && !ings?.length,
    concern: screenConcerns ? "screen" : mine.length ? "mine" : null,
    ings: !!ings?.length,
  });
  // 고민도 기준도 없으면 모든 줄이 같은 모양이다. 줄마다 되풀이하지 않고 목록 위에 한 번만 알린다
  const blank = noRules && !mine.length && !screenConcerns;

  return (
    <div ref={root}>
      <Sec label={`${cat || label} ${inCat.length}`} />
      {head}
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
              {/* 「전체」는 위 종류 줄에 한 번만 둔다. 여기는 켜고 끄는 단추 하나 */}
              {noRules || (!passOnly && pc === 0) ? <span /> : (
                <div className="seg">
                  <button type="button" aria-pressed={passOnly} onClick={() => update({ passOnly: !passOnly, shown: PAGE })}>
                    걸리는 성분 없는 것만 {pc}
                  </button>
                </div>
              )}
              <select aria-label="정렬" value={sort} onChange={(e) => update({ sort: e.target.value as SortKey, shown: PAGE })}>
                {SORTS.map(([k, lab]) => <option key={k} value={k}>{lab}</option>)}
              </select>
            </div>
            {blank
              ? (
                <p className="note listhint">
                  고민을 고르면 줄마다 나한테 맞는 점을 보여 줘요{" "}
                  <button type="button" className="linkbtn" onClick={() => navigate("/concern")}>고민 고르기</button>
                </p>
              )
              : null}
            {sort === "best" ? <p className="note listhint">{note}</p> : null}
            <ProductList products={page} concerns={screenConcerns ?? undefined} amountOf={ings?.length ? ings : undefined} />
            {rows.length > shown
              ? (
                <button type="button" className="btn-line" style={{ marginTop: 12, width: "100%" }} onClick={() => update({ shown: shown + PAGE })}>
                  더 보기 ({shown}/{rows.length})
                </button>
              )
              : null}
            {!rows.length
              ? <p className="note">{passOnly ? "걸리는 성분이 없는 제품이 없어요. 「걸리는 성분 없는 것만」을 끄면 나머지 제품을 볼 수 있어요." : "이 종류에는 제품이 없어요. 위에서 다른 종류를 골라 보세요."}</p>
              : null}
          </>
        )
        : empty}
    </div>
  );
}
