// 전성분 확인(설계서 4.8): 성분 비서에 없는 제품도 전성분 글만 있으면 확인한다.
// 결과 맨 위는 제품 화면과 같은 요약 한 장이다. 넣은 글이 제대로 읽혔는지 보도록 전성분은 펼쳐 둔다.
// 「전성분 준비 중」 제품에서 넘어왔으면(?for=id) 어느 제품인지 머리에 남기고, 결과를 이 탭 안에서 그 제품 것으로 기억한다
import { useEffect, useMemo, useRef, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { activeRules, judgeInci, parseInciText } from "@core/mod.ts";
import { goodsNoOf } from "../data/products";
import { loadByEnglish } from "../data/ingInfo";
import { ingIndex, ingKey } from "../data/ingIndex";
import { usePending } from "../data/pending";
import { readLabel } from "../data/readLabel";
import { useAppData } from "../state";
import { FitCard } from "../components/FitCard";
import { IngredientSheet } from "../components/IngredientSheet";
import { Sec, TopBar } from "../components/layout";
import { QuickProfile } from "../components/QuickProfile";
import { clearChecked, readChecked, saveChecked } from "../components/product/checked";
import { HitSheet, hitsOf } from "../components/product/HitSheet";
import { InciPanel } from "../components/product/InciPanel";
import { PendingArt, ProductHead } from "../components/product/ProductHead";
import { findIng, fitOf } from "../lib/fit";

const KEY = "seongbun.check";
/** 붙여 넣는 글은 여기까지만 본다. 전성분은 길어도 수천 자다 */
const MAX_TEXT = 20000;
/** 성분은 여기까지만 확인한다 */
const MAX_INCI = 300;
const HANGUL = /[가-힣]/;
/** 보이지 않고 공백도 아닌 글자(word joiner). 영문 이름의 낱말을 잠깐 붙여 두는 데 쓴다 */
const GLUE = "\u2060";

/**
 * 전성분 글을 이름 목록으로. 영문 글이면 낱말 사이 공백을 잠깐 붙였다가 되돌린다.
 * parseInciText 는 낱말이 다섯 개 넘게 띄어져 있으면 띄어쓰기로 이어 붙인 목록으로 보고 쪼개는데(한글 전성분에 맞춘 규칙),
 * 영문 이름은 「Citrus Limon (Lemon) Peel Oil」처럼 한 이름이 여러 낱말이라 그대로 넣으면 낱말마다 흩어진다
 */
function parsePasted(text: string) {
  const latin = text.match(/[A-Za-z]/g)?.length ?? 0;
  const hangul = text.match(/[가-힣]/g)?.length ?? 0;
  if (latin <= hangul) return parseInciText(text);
  // 「Water (Aqua)」에서 괄호를 떼면 붙여 둔 글자가 끝에 남으므로 앞뒤를 다듬는다
  const back = (n: string) => n.split(GLUE).join(" ").trim();
  const p = parseInciText(text.replace(/([A-Za-z0-9)\].%])[ \t]+(?=[A-Za-z0-9(\[])/g, "$1" + GLUE));
  return { inci: p.inci.map(back), pct: Object.fromEntries(Object.entries(p.pct).map(([k, v]) => [back(k), v])) };
}
/**
 * 나눈 이름 중 아는 성분 이름이 열에 셋도 안 되는지. 아는 이름이 300개가 안 되면(제품을 아직 못 읽었으면) 판단하지 않는다
 */
export function fewKnown(names: readonly string[], known: ReadonlySet<string>): boolean {
  if (known.size < 300 || names.length < 2) return false;
  return names.filter((n) => known.has(ingKey(n))).length < names.length * 0.3;
}
const SAMPLE = "정제수, 글리세린, 나이아신아마이드, 부틸렌글라이콜, 1,2-헥산다이올, 판테놀, 향료, 리모넨";

/** 지난번에 넣은 글. 제품을 두고 넣은 글(?for=id)은 그 제품 것만 읽는다(다른 제품의 결과가 섞이지 않게) */
function readSaved(forId: string): string {
  if (forId) return readChecked(forId)?.text ?? "";
  try {
    return (sessionStorage.getItem(KEY) ?? "").slice(0, MAX_TEXT);
  } catch {
    return "";
  }
}

export default function Check() {
  const navigate = useNavigate();
  const { rules, concerns, products, profileReady } = useAppData();
  // 「전성분 준비 중」 제품에서 넘어왔으면 어느 제품을 확인하는지 보여 준다
  const forId = useSearchParams()[0].get("for") ?? "";
  const pend = usePending(!!forId).find((x) => x.id === forId) ?? null;
  const [text, setText] = useState(() => readSaved(forId));
  const [done, setDone] = useState(() => readSaved(forId));
  const [editing, setEditing] = useState(false);
  const [ing, setIng] = useState<string | null>(null);
  const [why, setWhy] = useState<string | null>(null);
  const [reading, setReading] = useState(false);
  const [photoMsg, setPhotoMsg] = useState<string | null>(null);
  const box = useRef<HTMLTextAreaElement>(null);

  const [long, setLong] = useState(false);
  /** 영문 이름 → 한글 이름. `key` 는 어떤 목록을 바꾼 결과인지 */
  const [tr, setTr] = useState<{ key: string; map: Map<string, string> | null } | null>(null);

  const parsed = useMemo(() => (done.trim() ? parsePasted(done) : null), [done]);
  const names = useMemo(() => parsed?.inci.slice(0, MAX_INCI) ?? [], [parsed]);
  // 한글이 없는 이름이 절반을 넘으면 영문 전성분으로 보고, 성분 사전의 영문명으로 한글 이름을 찾는다
  const foreign = useMemo(() => names.filter((n) => !HANGUL.test(n)), [names]);
  const english = names.length >= 2 && foreign.length > names.length / 2;
  const trKey = english ? foreign.join("\n") : "";
  useEffect(() => {
    if (!trKey) return;
    let alive = true;
    loadByEnglish(trKey.split("\n")).then(
      (map) => alive && setTr({ key: trKey, map }),
      () => alive && setTr({ key: trKey, map: null }),
    );
    return () => {
      alive = false;
    };
  }, [trKey]);
  const trNow = english && tr?.key === trKey ? tr : null;
  const waiting = english && !trNow;

  /** 화면에 보여 주고 확인할 목록. 영문 이름은 찾은 한글 이름으로 바꾸고, 못 바꾼 이름은 그대로 둔다(`dim`) */
  const view = useMemo(() => {
    if (!parsed) return null;
    const map = trNow?.map ?? null;
    const inci: string[] = [];
    const dim = new Set<string>();
    for (const n of names) {
      const ko = map?.get(n) ?? n;
      if (!inci.includes(ko)) inci.push(ko);
      if (english && !HANGUL.test(ko)) dim.add(ko);
    }
    const pct = Object.fromEntries(Object.entries(parsed.pct).map(([k, v]) => [map?.get(k) ?? k, v] as const));
    return { inci, dim, pct, total: parsed.inci.length, found: map ? foreign.filter((n) => map.has(n)).length : 0 };
  }, [parsed, names, foreign, english, trNow]);
  const ready = !!view && view.inci.length >= 2 && !waiting;
  const j = useMemo(() => (view && ready ? judgeInci(view.inci, activeRules(rules)) : null), [view, ready, rules]);
  const fit = useMemo(() => (view && ready ? fitOf({ inci: view.inci, rules, concerns, pct: view.pct }) : null), [view, ready, rules, concerns]);
  const mine = useMemo(
    () => new Set(view && fit ? fit.concernIngs.map((i) => findIng(view.inci, i)).filter((x): x is string => !!x) : []),
    [view, fit],
  );

  /**
   * 전성분이 아닌 글(후기·상품 설명)로 보이는지. 나눈 이름 중 아는 성분 이름이 열에 셋도 안 되면 그렇게 본다.
   * 한글 이름은 읽어 둔 제품의 전성분에 나온 이름과, 영문 이름은 성분 사전에서 찾은 수와 견준다
   */
  const odd = useMemo(() => {
    if (!view || waiting || names.length < 2) return false;
    if (english) return !!trNow?.map && view.found < foreign.length * 0.3;
    if (!products.length) return false;
    return fewKnown(names, new Set(ingIndex(products).map((e) => e.key)));
  }, [view, waiting, names, english, trNow, foreign, products]);

  // 제품을 두고 확인했으면 결과를 그 제품 것으로 기억한다(이 탭 안에서만). 전성분이 아닌 글은 남기지 않는다
  useEffect(() => {
    if (!forId) return;
    if (!done.trim()) clearChecked(forId);
    else if (view && ready && !odd) saveChecked(forId, { text: done, inci: view.inci, pct: view.pct });
  }, [forId, done, view, ready, odd]);

  const run = (v: string) => {
    // 올리브영 링크를 붙여 넣었으면 검색으로 보낸다
    if (goodsNoOf(v)) {
      navigate(`/search?q=${encodeURIComponent(v.trim())}`);
      return;
    }
    const cut = v.slice(0, MAX_TEXT);
    setLong(v.length > MAX_TEXT);
    setDone(cut);
    setEditing(false);
    if (forId) return;
    try {
      sessionStorage.setItem(KEY, cut);
    } catch {
      // 저장이 막혀도 이번 화면에서는 쓴다
    }
  };

  const fromPhoto = async (file: File) => {
    setReading(true);
    setPhotoMsg(null);
    try {
      const got = await readLabel(file);
      setText(got);
      run(got);
      setPhotoMsg("사진에서 읽은 글로 확인했어요. 틀린 글자가 있으면 「다시 넣기」를 눌러 고쳐 주세요.");
    } catch (e) {
      setPhotoMsg(e instanceof Error ? e.message : "사진을 읽지 못했어요. 전성분을 글로 붙여 넣어 주세요.");
    } finally {
      setReading(false);
    }
  };

  // 결과가 나오면 넣는 칸을 접어 요약 한 장이 첫 화면에 오게 한다. 못 읽은 글이면 고칠 수 있게 그대로 둔다
  const formOpen = editing || !view || view.inci.length < 2 || odd;
  const open = (name: string) => (j && hitsOf(j, name).length ? setWhy(name) : setIng(name));
  const again = () => {
    setEditing(true);
    // 넣는 칸이 그려진 뒤에 초점을 옮긴다
    setTimeout(() => {
      box.current?.scrollIntoView?.({ block: "center" });
      box.current?.focus({ preventScroll: true });
    }, 0);
  };

  const notes: string[] = [];
  if (view && ready && j) {
    if (view.total > MAX_INCI) notes.push(`성분이 ${view.total}개라 앞 ${MAX_INCI}개만 확인했어요.`);
    if (trNow) {
      notes.push(
        trNow.map
          ? `영문 전성분을 한글 이름으로 바꿔서 확인했어요. ${foreign.length}개 중 ${view.found}개를 찾았어요.` +
            (view.found < foreign.length ? " 못 찾은 이름은 흐리게 보여요. 그 성분은 내 기준으로 확인하지 못했어요." : "")
          : "영문 이름을 한글 이름으로 바꾸지 못했어요. 적힌 이름 그대로 확인해서 내 기준에 걸리는 성분을 놓쳤을 수 있어요. 잠시 뒤 다시 눌러 주세요.",
      );
    }
    if (odd) {
      notes.push(
        "전성분 글이 아닌 것 같아요. 나눈 이름 중에 아는 성분 이름이 거의 없어요. 제품 상자나 상세페이지의 전성분만 붙여 넣어 주세요." +
          (j.level === "pass" ? "" : " 그래도 내 기준에 걸린 이름은 아래에 보여 드려요."),
      );
    }
  }

  return (
    <>
      <TopBar title="전성분 확인" />
      <main className="screen">
        {pend
          ? <ProductHead art={<PendingArt p={pend} />} name={pend.name} brand={pend.brand} meta={[pend.cat]} price={pend.price} />
          : null}

        {formOpen
          ? (
            <div className="check-form">
              <Sec label="전성분으로 확인하기" />
              <p className="note">
                전성분은 상자에 적힌 성분 전체 목록이에요. 제품 상자의 전성분을 사진으로 찍거나, 쇼핑몰 상세페이지의 전성분을 복사해 붙여 넣으세요.
                {pend
                  ? (
                    <>
                      {" "}
                      <a href={pend.url} target="_blank" rel="noreferrer noopener">올리브영 상세페이지</a>의 「상품정보 제공고시」에 전성분이 있어요.
                    </>
                  )
                  : null}
              </p>
              <label className={"photo-btn" + (reading ? " busy" : "")}>
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" aria-hidden="true">
                  <path d="M4 8h3l1.5-2h7L17 8h3v11H4z" />
                  <circle cx="12" cy="13" r="3.5" />
                </svg>
                {reading ? "사진에서 전성분을 읽는 중이에요…" : "전성분 사진으로 넣기"}
                <input
                  type="file"
                  accept="image/*"
                  disabled={reading}
                  aria-label="전성분 사진 고르기"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    e.target.value = "";
                    if (f) void fromPhoto(f);
                  }}
                />
              </label>
              {photoMsg ? <p className="live" role="status">{photoMsg}</p> : null}
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  run(text);
                }}
              >
                <p className="note">또는 전성분 글을 붙여 넣으세요</p>
                <textarea
                  ref={box}
                  className="paste"
                  aria-label="전성분"
                  placeholder={`예: ${SAMPLE}`}
                  rows={5}
                  value={text}
                  onChange={(e) => {
                    setLong(e.target.value.length > MAX_TEXT);
                    setText(e.target.value.slice(0, MAX_TEXT));
                  }}
                />
                {long
                  ? <p className="note" role="status">글이 길어서 앞 {MAX_TEXT.toLocaleString("ko-KR")}자만 남겼어요.</p>
                  : null}
                <div className="check-acts">
                  <button type="submit" className="btn-line main" disabled={!text.trim()}>확인하기</button>
                  {!text.trim()
                    ? (
                      <button
                        type="button"
                        className="btn-line"
                        onClick={() => {
                          setText(SAMPLE);
                          run(SAMPLE);
                        }}
                      >
                        예시로 해 보기
                      </button>
                    )
                    : (
                      <button
                        type="button"
                        className="btn-line"
                        onClick={() => {
                          setText("");
                          setPhotoMsg(null);
                          run("");
                        }}
                      >
                        지우기
                      </button>
                    )}
                </div>
              </form>
              {view && view.inci.length < 2
                ? <p className="live" role="status">성분을 나누지 못했어요. 쉼표로 구분된 전성분 글을 붙여 넣어 주세요.</p>
                : null}
            </div>
          )
          : null}

        {view && waiting ? <p className="live check-wait" role="status">영문 전성분을 한글 이름으로 바꾸는 중이에요…</p> : null}

        {view && ready && j && fit
          ? (
            <>
              {notes.length || (photoMsg && !formOpen)
                ? (
                  <div className="check-notes">
                    {photoMsg && !formOpen ? <p className="live" role="status">{photoMsg}</p> : null}
                    {notes.map((n) => <p className="live" role="status" key={n}>{n}</p>)}
                  </div>
                )
                : null}
              {odd && j.level === "pass" ? null : (
                <>
                  <FitCard fit={fit} onIngredient={open} />
                  {profileReady === false ? null : <QuickProfile />}
                </>
              )}
              {/* 전성분이 아닌 글이고 걸린 이름도 없으면 나눈 글을 전성분처럼 보여 주지 않는다 */}
              {odd && j.level === "pass"
                ? null
                : <InciPanel inci={view.inci} rules={rules} mine={mine} dim={view.dim} pct={view.pct} defaultOpen onPick={open} />}
              {formOpen ? null : <button type="button" className="btn-line check-again" onClick={again}>다시 넣기</button>}
            </>
          )
          : null}
      </main>
      {why && j
        ? (
          <HitSheet
            name={why}
            found={hitsOf(j, why)}
            onClose={() => setWhy(null)}
            onMore={() => {
              setIng(why);
              setWhy(null);
            }}
          />
        )
        : null}
      {ing ? <IngredientSheet name={ing} onClose={() => setIng(null)} /> : null}
    </>
  );
}
