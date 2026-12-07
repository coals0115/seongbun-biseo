// 검색. 제품 전체를 이미 읽어 두므로 이름·브랜드·종류·전성분을 브라우저에서 바로 찾는다
import { useEffect, useMemo, useRef, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { TOPIC } from "@core/mod.ts";
import { ASK_EVENT, MARK, openAsk } from "../ask/open";
import { ingIndex, suggestIngredients } from "../data/ingIndex";
import { goodsNoOf } from "../data/products";
import { addSearch, clearSearches, readSearches } from "../data/recentSearch";
import { searchProducts } from "../data/search";
import { useAppData } from "../state";
import { SearchBox, Sec, TopBar } from "../components/layout";
import { SearchSuggest } from "../components/SearchSuggest";
import { ProductResults } from "../components/ProductResults";
import { StateList } from "../components/StateList";
import { Grade } from "../components/verdict";

const TKEY = /뾰루지|여드름|트러블|짰|고름|좁쌀|올라왔|났어/;

const SUGG: [string, string][] = [
  ["라운드랩 토너", "브랜드 + 종류"],
  ["히알루론산", "성분 이름"],
  ["선크림", "제품 종류"],
  ["PDRN", "유행 성분"],
  ["턱에 뾰루지 났어", "고민 · 트러블"],
  ["여드름 자국", "고민 · 자국"],
  ["하얘지고 싶어", "고민 · 미백"],
  ["https://www.oliveyoung.co.kr/store/goods/예시", "올리브영 링크 붙여넣기"],
];

export { ASK_EVENT };

/** 못 찾았을 때: 전성분을 직접 붙여 넣어 확인하거나 물어보기로 */
function NotFound({ text, onAsk, onCheck }: { text: string; onAsk: () => void; onCheck: () => void }) {
  return (
    <>
      <p className="note">{text}</p>
      <button type="button" className="btn-line" style={{ marginTop: 10, width: "100%" }} onClick={onCheck}>
        전성분 붙여 넣어 확인하기
      </button>
      <button type="button" className="btn-line" style={{ marginTop: 8, width: "100%" }} onClick={onAsk}>
        물어보기로 질문하기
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
  const raw = qs.get("q") ?? "";
  const cat = qs.get("cat") ?? "";
  const q = raw.toLowerCase();
  const setQ = (v: string) => setQs(v ? { q: v } : {});
  const setCat = (c: string) => {
    const next: Record<string, string> = {};
    if (raw) next.q = raw;
    if (c) next.cat = c;
    setQs(next, { replace: true });
  };

  const isLink = q.includes("http") || q.includes("oliveyoung");
  const no = isLink ? goodsNoOf(raw) : null;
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

  const special = !raw && !cat ? "empty" : isLink ? "link" : mark ? "mark" : raw && TKEY.test(q) ? "trouble" : null;

  const found = useMemo(() => {
    if (special || loading) return null;
    // 검색어 없이 종류만 고르면 그 종류 전체
    return raw ? searchProducts(products, raw) : { hits: products.map((p) => ({ p, byName: true })), ingredients: [] };
  }, [special, loading, products, raw]);

  const cats = useMemo(() => {
    const m = new Map<string, number>();
    for (const p of products) m.set(p.cat, (m.get(p.cat) ?? 0) + 1);
    return [...m].sort((a, b) => b[1] - a[1]);
  }, [products]);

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
            {SUGG.map(([v, lab]) => (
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
            text="아직 성분 비서에 없는 제품이에요. 상세페이지의 전성분을 복사해 붙여 넣으면 바로 판정해 드려요."
            onAsk={() => openAsk(raw)}
            onCheck={() => navigate("/check")}
          />
        </div>
      );
    }
    // 「여드름 자국」은 자국 고민이다. 트러블 상태 고르기보다 먼저 본다
    if (special === "mark") {
      return (
        <div>
          <Sec label="톤·자국 고민인가요?" />
          <p className="note">자국 고민은 물어보기에서 답해요.</p>
          <button type="button" className="btn-line" style={{ marginTop: 10, width: "100%" }} onClick={() => openAsk(raw)}>
            물어보기로 질문하기
          </button>
        </div>
      );
    }
    if (special === "trouble") {
      return (
        <div>
          <Sec label="트러블이 났나요? 상태를 골라 주세요" />
          <StateList />
        </div>
      );
    }
    const f = found!;
    const topics = raw
      ? Object.entries(TOPIC).filter(([k, t]) =>
        t.name.toLowerCase().includes(q) || k.includes(q) || t.alias.toLowerCase().includes(q) || (t.inci ?? []).some((i) => i.includes(q))
      )
      : [];
    // 성분 이름으로 보이는 검색어: 전성분 표기 중 맞는 것을 성분 화면으로 잇는다
    const ings = raw && !raw.includes(" ")
      ? [...new Set([...f.ingredients, ...suggestIngredients(ingIndex(products), raw, 6).map((e) => e.name)])].slice(0, 6)
      : [];
    return (
      <>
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
        <ProductResults
          hits={f.hits}
          cat={cat}
          onCat={setCat}
          empty={
            <NotFound
              text="검색 결과가 없어요. 제품의 전성분을 붙여 넣어 확인하거나, 물어보기에 고민을 그대로 적어 보세요."
              onAsk={() => openAsk(raw)}
              onCheck={() => navigate("/check")}
            />
          }
        />
      </>
    );
  };

  return (
    <>
      <TopBar />
      <main className="screen">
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
