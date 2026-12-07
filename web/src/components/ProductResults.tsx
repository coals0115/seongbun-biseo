// 제품 목록 한 묶음: 종류 고르기, 통과만 보기, 정렬, 더 보기. 검색·성분 화면이 같이 쓴다
import { useLayoutEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { useLocation } from "react-router-dom";
import { CONCERN, judge, type ConcernId, type Product } from "@core/mod.ts";
import { ingAmountLine } from "../data/ingAmount";
import { readView, writeView } from "../data/recentSearch";
import { sortHits, type Hit, type SortKey } from "../data/search";
import { useAppData } from "../state";
import { Sec } from "./layout";
import { ProductList } from "./ProductRow";

const PAGE = 30;
const SORTS: [SortKey, string][] = [["best", "추천순"], ["price", "낮은 가격순"], ["perMl", "ml당 가격순"]];

/** 고민에 쓰는 성분 중 이 제품에 든 것: 「판테놀·세라마이드엔피 들어 있음」. 없으면 null */
export function concernLine(p: Product, concerns: readonly ConcernId[], count?: ReadonlyMap<string, number>): string | null {
  const has = new Set(p.inci);
  const got = [...new Set(concerns.flatMap((c) => CONCERN[c].ings))].filter((i) => has.has(i));
  if (!got.length) return null;
  // 한 줄이 좁아 이름은 둘까지. 목록에서 드문 성분(글리세린처럼 어디에나 든 것 말고)을 먼저 적는다
  if (count) got.sort((a, b) => (count.get(a) ?? 0) - (count.get(b) ?? 0));
  return got.length > 2 ? `${got.slice(0, 2).join("·")} 외 ${got.length - 2}개` : `${got.join("·")} 들어 있음`;
}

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

export function ProductResults(
  { hits, label = "제품", cat: catProp, onCat, empty, ings, concerns }: {
    hits: Hit[];
    /** 성분 화면·근거 정리: 줄마다 이 성분의 함량(모르면 「함량 모름」)과 전성분 자리를 적는다 */
    ings?: readonly string[];
    /** 고민 검색: 줄마다 그 고민에 쓰는 성분 중 든 것을 적는다 */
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
  const { rules } = useAppData();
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
  // 켜 둔 기준이 하나도 없으면 「통과」는 안전 규칙만 본 결과라, 통과만 보기를 내놓지 않고 걸러 두었던 것도 푼다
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
  const page = rows.slice(0, shown).map((r) => r.p);
  const lead: Record<string, string> = {};
  // 고민 검색: 성분마다 이 목록의 몇 개 제품에 들었나
  const count = new Map<string, number>();
  if (concerns?.length && !ings?.length) {
    const want = new Set(concerns.flatMap((c) => CONCERN[c].ings));
    for (const h of judged) for (const i of new Set(h.p.inci)) if (want.has(i)) count.set(i, (count.get(i) ?? 0) + 1);
  }
  for (const p of page) {
    const line = ings?.length ? ingAmountLine(p, ings) : concerns?.length ? concernLine(p, concerns, count) : null;
    if (line) lead[p.id] = line;
  }
  const pass = noRules ? "안전 규칙 통과" : "내 기준 통과";
  const bestNote = concerns?.length
    ? `추천순은 고민에 쓰는 성분이 많이 든 제품부터 보여 줘요. 그다음은 ${pass}, 올리브영 인기 순서예요. 가격은 따지지 않아요.`
    : ings?.length
    ? `추천순은 ${pass} 제품부터 보여 줘요. 그다음은 올리브영 인기 순서예요. 함량 순서가 아니에요.`
    : `추천순은 이름이 바로 맞는 제품부터 보여 줘요. 그다음은 ${pass}, 올리브영 인기 순서예요. 가격은 따지지 않아요.`;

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
              {/* 「전체」는 위 종류 줄에 한 번만 둔다. 여기는 켜고 끄는 단추 하나 */}
              {noRules ? <span /> : (
                <div className="seg">
                  <button type="button" aria-pressed={passOnly} onClick={() => update({ passOnly: !passOnly, shown: PAGE })}>
                    통과만 보기 {pc}
                  </button>
                </div>
              )}
              <select aria-label="정렬" value={sort} onChange={(e) => update({ sort: e.target.value as SortKey, shown: PAGE })}>
                {SORTS.map(([k, lab]) => <option key={k} value={k}>{lab}</option>)}
              </select>
            </div>
            {noRules || sort === "best"
              ? (
                <p className="note" style={{ margin: "0 0 8px" }}>
                  {noRules ? "아직 내 기준이 없어요. 지금은 안전 규칙만 확인했어요. " : ""}
                  {sort === "best" ? bestNote : ""}
                </p>
              )
              : null}
            <ProductList products={page} lead={lead} />
            {rows.length > shown
              ? (
                <button type="button" className="btn-line" style={{ marginTop: 12, width: "100%" }} onClick={() => update({ shown: shown + PAGE })}>
                  더 보기 ({shown}/{rows.length})
                </button>
              )
              : null}
            {!rows.length
              ? <p className="note">{passOnly ? "통과한 제품이 없어요. 「통과만 보기」를 끄면 나머지 제품을 볼 수 있어요." : "이 종류에는 제품이 없어요. 위에서 다른 종류를 골라 보세요."}</p>
              : null}
          </>
        )
        : empty}
    </div>
  );
}
