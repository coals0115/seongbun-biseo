// 검색(설계서 4.2). 제품 전체를 이미 읽어 두므로 이름·브랜드·종류·전성분을 브라우저에서 바로 찾는다.
// 고민 낱말만 넣은 검색은 고민 화면(/concern/:id)으로 넘긴다
import { useEffect, useMemo, useRef, useState, type MouseEvent } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { commonNameOf, CONCERN, TOPIC, type ConcernId } from "@core/mod.ts";
import { ASK_EVENT, MARK, openAsk } from "../ask/open";
import { ingIndex, ingKey, suggestIngredients } from "../data/ingIndex";
import { loadByEnglish } from "../data/ingInfo";
import { goodsNoOf } from "../data/products";
import { addSearch, clearSearches, readSearches } from "../data/recentSearch";
import { concernIdsOf, isCatWord, isStoreWord, searchProducts, type SearchResult } from "../data/search";
import { useAppData } from "../state";
import { SearchBox, Sec, TopBar } from "../components/layout";
import { SearchSuggest } from "../components/SearchSuggest";
import { ProductResults } from "../components/ProductResults";
import { PendingResults } from "../components/PendingResults";
import { Grade } from "../components/verdict";
import { inciOfTopic } from "../lib/concernEvidence";
import { ingLabel } from "../lib/words";

/** 지금 올라온 트러블을 말하는 낱말. 이런 검색은 여드름·트러블 고민 화면으로 넘긴다(상태 고르기가 거기 있다) */
const TKEY = /뾰루지|여드름|트러블|짰|고름|좁쌀|올라왔|났어/;

/** 검색 예시. 제품을 읽은 뒤에는 실제로 결과가 나오는 것만 보여 준다 */
const SUGG: [string, string][] = [
  ["라운드랩 토너", "브랜드 + 종류"],
  ["히알루론산", "성분 이름"],
  ["선크림", "제품 종류"],
  ["PDRN", "유행 성분"],
  ["턱에 뾰루지 났어", "고민 · 트러블"],
  ["여드름 자국", "고민 · 자국"],
  ["하얘지고 싶어", "고민 · 미백"],
];

const OY_GOODS = "https://www.oliveyoung.co.kr/store/goods/getGoodsDetail.do?goodsNo=";
const LATIN = /^[a-z][a-z0-9.,'-]*$/;
/** 바로 가기 카드는 3장까지 */
const MAX_JUMPS = 3;

export { ASK_EVENT };

/** 받침에 맞춰 「로/으로」. 한글이 아니면 읽는 소리로 고른다(3 → 삼으로, toner → 토너로) */
function ro(word: string): string {
  const ch = word.trim().slice(-1);
  const code = ch.charCodeAt(0) - 0xac00;
  if (code >= 0 && code <= 11171) return code % 28 === 0 || code % 28 === 8 ? "로" : "으로";
  if (/[0-9]/.test(ch)) return "036".includes(ch) ? "으로" : "로";
  return /[mnbdgkptc]/i.test(ch) ? "으로" : "로";
}
/** 긴 검색어는 앞 20자만 되읽는다 */
const head = (t: string) => (t.length > 20 ? t.slice(0, 20) + "…" : t);

const GO = (
  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="m9 5 7 7-7 7" />
  </svg>
);

/** 못 찾았을 때: 전성분을 직접 넣어 확인하거나 물어보기로 */
function NotFound({ text, onAsk, onCheck }: { text: string; onAsk: () => void; onCheck: () => void }) {
  return (
    <div className="nofound">
      <p>{text}</p>
      <button type="button" className="btn-line primary" onClick={onCheck}>전성분으로 확인하기</button>
      <button type="button" className="btn-line" onClick={onAsk}>이대로 물어보기</button>
    </div>
  );
}

interface Jump {
  key: string;
  kind: "고민" | "성분";
  title: string;
  sub: string;
  grade?: [number, string];
  to: string;
}

export default function Search() {
  const [qs, setQs] = useSearchParams();
  const navigate = useNavigate();
  const { products, loading, error, markRecent } = useAppData();
  const [typing, setTyping] = useState("");
  const [recentQs, setRecentQs] = useState(readSearches);
  // 공백만 넣은 검색은 빈 검색이다
  const raw = (qs.get("q") ?? "").trim();
  const cat = qs.get("cat") ?? "";
  /** 검색어 없이 전체 제품을 종류별로 둘러보는 중(「전체」 칩) */
  const all = qs.get("all") === "1";
  const q = raw.toLowerCase();
  const setQ = (v: string) => setQs(v.trim() ? { q: v.trim() } : {});
  const setCat = (c: string) => {
    const next: Record<string, string> = {};
    if (raw) next.q = raw;
    if (c) next.cat = c;
    // 종류만 보다가 「전체」를 누르면 빈 검색 화면이 아니라 전체 제품을 보여 준다
    else if (!raw) next.all = "1";
    // 제품 화면의 「더 보기」로 받은 정렬(sort=perMl)은 종류를 바꿔도 잇는다
    const sort = qs.get("sort");
    if (sort) next.sort = sort;
    setQs(next, { replace: true });
  };

  // 링크·상품 번호: 올리브영 주소(goodsNo), 다이소몰 주소(pdNo), 상품 번호만 넣은 것
  const idOnly = /^[a-z]\d{9,}$/i.test(raw) ? raw : null;
  const daisoNo = /daisomall/i.test(raw) ? raw.match(/pdNo=(\d+)/)?.[1] : undefined;
  const isLink = /https?:|oliveyoung|daisomall|oy\.run/i.test(raw) || !!idOnly;
  const no = isLink ? goodsNoOf(raw) ?? idOnly ?? (daisoNo ? `daiso-${daisoNo}` : null) : null;
  const linked = no ? products.find((p) => p.id.toUpperCase() === no.toUpperCase()) : undefined;
  useEffect(() => {
    if (linked) {
      markRecent(linked.id);
      navigate(`/product/${linked.id}`, { replace: true });
    }
  }, [linked, markRecent, navigate]);

  const special = !raw && !cat && !all ? "empty" : isLink ? "link" : null;

  // 영어로 친 성분 이름(코어 별칭에 없는 것)은 성분 사전에서 한글 이름을 읽어 와 다시 찾는다
  const [en, setEn] = useState<Record<string, string>>({});
  const found = useMemo<SearchResult | null>(() => {
    if (special || loading) return null;
    // 검색어 없이 종류만 고르면 그 종류 전체
    return raw
      ? searchProducts(products, raw, { en })
      : { hits: products.map((p) => ({ p, byName: true })), ingredients: [], concerns: [], fixed: [], missed: [] };
  }, [special, loading, products, raw, en]);
  const askedEn = useRef(new Set<string>());
  useEffect(() => {
    if (!found || !found.missed.some((t) => LATIN.test(t))) return;
    // 못 찾은 영어 낱말과, 띄어 쓴 이름(「salicylic acid」)일 수 있으니 이어진 두세 낱말
    const words = q.split(/\s+/).filter((w) => LATIN.test(w));
    const names = new Set(found.missed.filter((t) => LATIN.test(t)));
    for (let i = 0; i < words.length; i++) {
      if (words[i + 1]) names.add(`${words[i]} ${words[i + 1]}`);
      if (words[i + 2]) names.add(`${words[i]} ${words[i + 1]} ${words[i + 2]}`);
    }
    const ask = [...names].filter((n) => !askedEn.current.has(n));
    if (!ask.length) return;
    for (const n of ask) askedEn.current.add(n);
    let alive = true;
    loadByEnglish(ask).then((m) => {
      if (alive && m.size) setEn((old) => ({ ...old, ...Object.fromEntries([...m].map(([k, v]) => [k.toLowerCase(), v])) }));
    }, () => {
      // 사전을 못 읽으면 못 찾은 채로 둔다. 다음에 다시 물을 수 있게 표시를 지운다
      for (const n of ask) askedEn.current.delete(n);
    });
    return () => {
      alive = false;
    };
  }, [found, q]);

  /**
   * 검색어에서 읽은 고민. 검색이 고민으로 읽었으면 그것, 아니면 트러블·자국 낱말이 든 검색어만 따로 읽는다
   * (「여드름 자국」은 자국·톤, 「짰어요」처럼 고민 낱말이 없는 트러블 말은 여드름·트러블)
   */
  const cids = useMemo<ConcernId[]>(() => {
    if (!found || !raw) return [];
    if (found.concerns.length) return found.concerns;
    const trouble = TKEY.test(q);
    if (!trouble && !MARK.test(raw)) return [];
    const read = concernIdsOf(raw);
    return read.length ? read : trouble ? ["acne"] : [];
  }, [found, raw, q]);

  /**
   * 고민 화면으로 넘길 고민(설계서 2.3): 고민을 정확히 1개 읽었고 이름으로 맞은 제품이 없을 때.
   * 트러블 낱말뿐인 검색어(「여드름」)는 이름에 그 말이 든 제품이 있어도 넘긴다.
   * 종류 낱말을 같이 적었으면(「건조 크림」) 넘기지 않는다. 고민 화면에서는 그 종류가 사라진다
   */
  const jumpTo = useMemo<ConcernId | null>(() => {
    if (!found || cat || cids.length !== 1) return null;
    const words = q.split(/\s+/).filter(Boolean);
    const named = found.hits.some((h) => h.byName);
    if (named && !(TKEY.test(q) && words.every((w) => TKEY.test(w) || concernIdsOf(w).length > 0))) return null;
    return words.some((w) => isCatWord(products, w)) ? null : cids[0];
  }, [found, cat, cids, q, products]);
  useEffect(() => {
    if (jumpTo) navigate(`/concern/${jumpTo}?q=${encodeURIComponent(raw)}`, { replace: true });
  }, [jumpTo, raw, navigate]);

  const cats = useMemo(() => {
    const m = new Map<string, number>();
    for (const p of products) m.set(p.cat, (m.get(p.cat) ?? 0) + 1);
    return [...m].sort((a, b) => b[1] - a[1]);
  }, [products]);

  // 예시는 눌렀을 때 결과가 나오는 것만. 링크 예시는 실제로 있는 인기 제품의 주소로 만든다
  const examples = useMemo(() => {
    if (loading || !products.length) return SUGG;
    const ok = SUGG.filter(([v]) => MARK.test(v) || TKEY.test(v) || searchProducts(products, v, { noFix: true }).hits.length > 0);
    const top = products.filter((p) => /^A\d+$/.test(p.id)).sort((a, b) => (a.rank ?? 1e9) - (b.rank ?? 1e9))[0];
    return top ? [...ok, [OY_GOODS + top.id, "올리브영 링크 붙여 넣기"] as [string, string]] : ok;
  }, [loading, products]);

  // 검색어 지우기(X): 글자만이 아니라 결과도 치우고, 바로 다시 칠 수 있게 입력 칸에 초점을 둔다
  const onMainClick = (e: MouseEvent<HTMLElement>) => {
    if (!(e.target as HTMLElement).closest?.(".search .clear")) return;
    setTyping("");
    if (raw || cat || all) setQs({});
    e.currentTarget.querySelector<HTMLInputElement>(".search input")?.focus();
  };

  /** 바로 가기 카드: 고민 → 근거 정리가 있는 성분 → 그 밖의 성분. 3장까지 */
  const jumpsOf = (f: SearchResult): Jump[] => {
    const out: Jump[] = cids.map((id) => ({
      key: `c:${id}`,
      kind: "고민",
      title: CONCERN[id].t,
      sub: `쓰는 성분 ${CONCERN[id].ings.length}개와 그 성분이 든 제품`,
      to: `/concern/${id}`,
    }));
    if (!raw) return out;
    const seen = new Set<string>();
    // 오타를 고쳐 찾았으면 고친 말로도 근거 정리를 찾는다
    const keys = [q, ...f.fixed.map(([, to]) => to.toLowerCase())];
    for (const [k, t] of Object.entries(TOPIC)) {
      if (!keys.some((w) => t.name.toLowerCase().includes(w) || k.includes(w) || t.alias.toLowerCase().includes(w) || (t.inci ?? []).some((i) => i.includes(w)))) continue;
      const name = inciOfTopic(k);
      if (!name || seen.has(name)) continue;
      seen.add(name);
      out.push({ key: `i:${name}`, kind: "성분", title: t.name, sub: t.line, grade: t.home, to: `/ing/${encodeURIComponent(name)}` });
    }
    // 성분 이름으로 보이는 검색어: 전성분 표기 중 맞는 것을 성분 화면으로 잇는다
    if (!raw.includes(" ") && !isStoreWord(raw)) {
      const index = ingIndex(products);
      const count = new Map(index.map((e) => [e.name, e.n]));
      const names = [
        ...f.ingredients,
        ...f.fixed.flatMap(([, to]) => suggestIngredients(index, to, 3).map((e) => e.name)),
        ...suggestIngredients(index, raw, 6).map((e) => e.name),
      ];
      for (const name of names) {
        // 제품 종류 이름과 같은 성분 이름(전성분에 잘못 적힌 「토너」)은 성분 칩으로 세우지 않는다
        if (seen.has(name) || isCatWord(products, name)) continue;
        // 검색어가 이름 가운데 끼어 있을 뿐인 드문 성분(「크림」 → 「버터크림칩…」)은 세우지 않는다
        if ((count.get(name) ?? 0) < 3 && ingKey(name) !== ingKey(raw)) continue;
        seen.add(name);
        const n = count.get(name) ?? 0;
        out.push({ key: `i:${name}`, kind: "성분", title: ingLabel(name, commonNameOf(name)), sub: n ? `든 제품 ${n}개` : "성분 설명 보기", to: `/ing/${encodeURIComponent(name)}` });
      }
    }
    return out.slice(0, MAX_JUMPS);
  };

  const body = () => {
    if (special === "empty") {
      return (
        <>
          {recentQs.length
            ? (
              <div>
                <Sec
                  label="최근 검색"
                  btn={["지우기", () => {
                    clearSearches();
                    setRecentQs([]);
                  }]}
                />
                <div className="seg">
                  {recentQs.map((v) => <button key={v} type="button" onClick={() => setQ(v)}>{v}</button>)}
                </div>
              </div>
            )
            : null}
          {cats.length
            ? (
              <div>
                <Sec label="종류로 둘러보기" />
                <div className="seg">
                  {cats.map(([c, n]) => (
                    <button key={c} type="button" onClick={() => setQs({ cat: c })}>
                      {c} <span className="segn">{n}</span>
                    </button>
                  ))}
                </div>
              </div>
            )
            : null}
          <div>
            <Sec label="올리브영에 없는 제품" />
            <p className="note listhint">전성분은 상자에 적힌 성분 전체 목록이에요. 사진으로 찍거나 붙여 넣으면 바로 확인해요.</p>
            <button type="button" className="btn-line" onClick={() => navigate("/check")}>전성분으로 확인하기</button>
          </div>
          <div>
            <Sec label="이렇게 검색해 보세요" />
            <div className="sugg">
              {examples.map(([v, lab]) => (
                <button key={v} type="button" onClick={() => setQ(v)}>
                  {lab} · <span className="suggv">{v.startsWith("http") ? "oliveyoung.co.kr/…" : v}</span>
                </button>
              ))}
            </div>
          </div>
        </>
      );
    }
    if (loading) return <p className="note">제품을 불러오는 중이에요.</p>;
    if (error) return <p className="note">제품을 불러오지 못했어요. 새로고침해 주세요.</p>;
    if (special === "link") {
      return linked ? null : (
        <NotFound
          text={no
            ? "아직 성분 비서에 없는 제품이에요. 상세페이지의 전성분을 복사해 붙여 넣으면 바로 확인해요."
            : "상품 번호가 든 올리브영 주소(goodsNo=…)만 찾을 수 있어요. 제품 이름으로 찾거나 전성분을 붙여 넣어 보세요."}
          onAsk={() => openAsk(raw)}
          onCheck={() => navigate("/check")}
        />
      );
    }
    // 고민 화면으로 넘어가는 중에는 결과를 잠깐 그리지 않는다
    if (jumpTo) return null;
    const f = found!;
    const jumps = jumpsOf(f);
    return (
      <>
        {f.fixed.length
          ? <p className="note">{f.fixed.map(([from, to]) => `‘${from}’ 대신 ‘${to}’${ro(to)} 찾았어요.`).join(" ")}</p>
          : null}
        {jumps.length
          ? (
            <div className="jumps" role="group" aria-label="바로 가기">
              {jumps.map((j) => (
                <button key={j.key} type="button" className="jump" onClick={() => navigate(j.to)}>
                  <span className="jump-t">
                    <span className="ktag">{j.kind}</span>
                    <b>{j.title}</b>
                  </span>
                  <span className="jump-go">{GO}</span>
                  <span className="jump-s">{j.sub}</span>
                  {j.grade ? <Grade n={j.grade[0]} text={j.grade[1]} /> : null}
                </button>
              ))}
            </div>
          )
          : null}
        {f.hits.length
          ? (
            <>
              <ProductResults hits={f.hits} cat={cat} onCat={setCat} empty={null} concerns={cids.length ? cids : undefined} />
              <PendingResults query={raw} />
            </>
          )
          // 확인한 제품이 없으면 준비 중 제품을 맨 위에 보여 주고, 그것도 없을 때만 「결과 없음」을 말한다
          : (
            <PendingResults
              query={raw}
              fallback={
                <NotFound
                  text={`‘${head(raw)}’${ro(raw.length > 20 ? "가" : raw)} 찾은 제품이 없어요. 전성분을 붙여 넣으면 바로 확인할 수 있어요.`}
                  onAsk={() => openAsk(raw)}
                  onCheck={() => navigate("/check")}
                />
              }
            />
          )}
      </>
    );
  };

  return (
    <>
      <TopBar />
      <main className="screen" onClick={onMainClick}>
        <SearchBox
          value={raw}
          onQuery={(v) => {
            setTyping("");
            setRecentQs(addSearch(v));
            setQ(v);
          }}
          onType={setTyping}
        />
        {typing.trim() && typing.trim() !== raw ? <SearchSuggest text={typing} onPick={() => setTyping("")} /> : null}
        {body()}
      </main>
    </>
  );
}
