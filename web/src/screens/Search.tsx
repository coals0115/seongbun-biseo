// 검색. 제품 전체를 이미 읽어 두므로 이름·브랜드·종류·전성분을 브라우저에서 바로 찾는다
import { useEffect, useMemo, useRef, useState, type MouseEvent } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { commonNameOf, CONCERN, TOPIC } from "@core/mod.ts";
import { ASK_EVENT, MARK, openAsk } from "../ask/open";
import { ingIndex, suggestIngredients } from "../data/ingIndex";
import { loadByEnglish } from "../data/ingInfo";
import { goodsNoOf } from "../data/products";
import { addSearch, clearSearches, readSearches } from "../data/recentSearch";
import { isStoreWord, searchProducts } from "../data/search";
import { useAppData } from "../state";
import { SearchBox, Sec, TopBar } from "../components/layout";
import { SearchSuggest } from "../components/SearchSuggest";
import { ProductResults } from "../components/ProductResults";
import { PendingResults } from "../components/PendingResults";
import { StateList } from "../components/StateList";
import { Grade } from "../components/verdict";
import { ingLabel } from "../lib/words";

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

export { ASK_EVENT };

/** 못 찾았을 때: 전성분을 직접 붙여 넣어 확인하거나 물어보기로 */
function NotFound({ text, onAsk, onCheck }: { text: string; onAsk: () => void; onCheck: () => void }) {
  return (
    <>
      <p className="note">{text}</p>
      <button type="button" className="btn-line" style={{ marginTop: 10, width: "100%" }} onClick={onCheck}>
        전성분으로 확인하기
      </button>
      <button type="button" className="btn-line" style={{ marginTop: 8, width: "100%" }} onClick={onAsk}>
        이대로 물어보기
      </button>
    </>
  );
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
  // 자국 검색은 물어보기를 그 질문으로 연다. 같은 검색어로는 한 번만(닫은 뒤엔 버튼으로 다시 연다)
  const mark = !!raw && !isLink && MARK.test(raw);
  const asked = useRef<string | null>(null);
  useEffect(() => {
    if (mark && asked.current !== raw) {
      asked.current = raw;
      openAsk(raw);
    }
  }, [mark, raw]);
  useEffect(() => {
    if (linked) {
      markRecent(linked.id);
      navigate(`/product/${linked.id}`, { replace: true });
    }
  }, [linked, markRecent, navigate]);

  const special = !raw && !cat && !all ? "empty" : isLink ? "link" : mark ? "mark" : raw && TKEY.test(q) ? "trouble" : null;

  // 영어로 친 성분 이름(코어 별칭에 없는 것)은 성분 사전에서 한글 이름을 읽어 와 다시 찾는다
  const [en, setEn] = useState<Record<string, string>>({});
  const found = useMemo(() => {
    if (special === "empty" || special === "link" || loading) return null;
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
                      {c} <span style={{ color: "var(--t4)" }}>{n}</span>
                    </button>
                  ))}
                </div>
              </div>
            )
            : null}
        <div>
          <Sec label="이렇게 검색해 보세요" />
          <div className="sugg">
            {examples.map(([v, lab]) => (
              <button key={v} type="button" onClick={() => setQ(v)}>
                {lab} · <span style={{ color: "var(--t3)" }}>{v.startsWith("http") ? "oliveyoung.co.kr/…" : v}</span>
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
        <div>
          <NotFound
            text={no
              ? "아직 성분 비서에 없는 제품이에요. 상세페이지의 전성분을 복사해 붙여 넣으면 바로 확인할 수 있어요."
              : "올리브영 상품 페이지 주소만 찾을 수 있어요. 짧은 링크나 다른 쇼핑몰 주소라면 제품 이름으로 찾아보세요. 전성분을 붙여 넣어 확인할 수도 있어요."}
            onAsk={() => openAsk(raw)}
            onCheck={() => navigate("/check")}
          />
        </div>
      );
    }
    const f = found!;
    // 「여드름 자국」은 자국 고민이다. 트러블 상태 고르기보다 먼저 본다
    const head = special === "mark"
      ? (
        <div>
          <Sec label="톤·자국 고민인가요?" />
          <p className="note">자국 고민은 아직 정리한 화면이 없어서 물어보기에서 답해요.</p>
          <button type="button" className="btn-line" style={{ marginTop: 10, width: "100%" }} onClick={() => openAsk(raw)}>
            자국 고민 물어보기
          </button>
        </div>
      )
      : special === "trouble"
      ? (
        <div>
          <Sec label="트러블이 났나요? 상태를 골라 주세요" />
          <StateList />
        </div>
      )
      : null;
    const topics = raw && !special
      ? Object.entries(TOPIC).filter(([k, t]) =>
        t.name.toLowerCase().includes(q) || k.includes(q) || t.alias.toLowerCase().includes(q) || (t.inci ?? []).some((i) => i.includes(q))
      )
      : [];
    // 성분 이름으로 보이는 검색어: 전성분 표기 중 맞는 것을 성분 화면으로 잇는다
    const ings = raw && !special && !raw.includes(" ") && !isStoreWord(raw)
      ? [...new Set([...f.ingredients, ...f.fixed.flatMap(([, to]) => suggestIngredients(ingIndex(products), to, 3).map((e) => e.name)), ...suggestIngredients(ingIndex(products), raw, 6).map((e) => e.name)])].slice(0, 6)
      : [];
    return (
      <>
        {head}
        {f.fixed.length
          ? <p className="note">{f.fixed.map(([from, to]) => `「${from}」 대신 「${to}」 검색 결과를 보여 드려요.`).join(" ")}</p>
          : null}
        {f.concerns.map((id, ix) => (
          <div key={id}>
            <Sec label={`${CONCERN[id].t} 고민에 쓰는 성분`} />
            <div className="seg">
              {CONCERN[id].ings.map((name) => (
                <button key={name} type="button" onClick={() => navigate(`/ing/${encodeURIComponent(name)}`)}>{ingLabel(name, commonNameOf(name))}</button>
              ))}
            </div>
            <p className="note" style={{ marginTop: 10 }}>이 성분이 든 제품을 아래에 모았어요. 성분을 누르면 설명과 근거를 볼 수 있어요.</p>
            {/* 고민이 여럿이면 물어보기 버튼은 마지막 묶음에 한 번만 */}
            {special || ix < f.concerns.length - 1
              ? null
              : (
                <button type="button" className="btn-line" style={{ marginTop: 10, width: "100%" }} onClick={() => openAsk(raw)}>
                  내 고민 물어보기
                </button>
              )}
          </div>
        ))}
        {topics.length || ings.length
          ? (
            <div>
              <Sec label="성분" />
              {topics.length
                ? (
                  <div className="rail" style={ings.length ? { marginBottom: 12 } : undefined}>
                    {topics.map(([k, x]) => (
                      <button key={k} type="button" className="tcard" onClick={() => navigate(`/topic/${k}`)}>
                        <span className="nm">{x.name}</span>
                        <span className="q">{x.line}</span>
                        <Grade n={x.home[0]} text={x.home[1]} />
                      </button>
                    ))}
                  </div>
                )
                : null}
              {ings.length
                ? (
                  <div className="seg">
                    {ings.map((name) => (
                      <button key={name} type="button" onClick={() => navigate(`/ing/${encodeURIComponent(name)}`)}>{name}</button>
                    ))}
                  </div>
                )
                : null}
            </div>
          )
          : null}
        {special && !f.hits.length
          ? <PendingResults query={raw} />
          : f.hits.length
          ? (
            <>
              <ProductResults hits={f.hits} cat={cat} onCat={setCat} empty={null} concerns={f.concerns} />
              <PendingResults query={raw} />
            </>
          )
          // 확인한 제품이 없으면 준비중 제품을 맨 위에 보여 주고, 그것도 없을 때만 「결과 없음」을 말한다
          : (
            <PendingResults
              query={raw}
              fallback={
                <NotFound
                  text="검색 결과가 없어요. 전성분을 붙여 넣어 확인하거나, 검색한 말 그대로 물어볼 수 있어요."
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
