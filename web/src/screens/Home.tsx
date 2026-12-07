// 홈 (프로토타입 vHome)
import { useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { CONCERN, isCustomRuleId, judge, PRESET_RULES, TOPIC, type Product } from "@core/mod.ts";
import { openAsk } from "../ask/open";
import { useAppData, useProductMap } from "../state";
import { SearchBox, Sec, TopBar } from "../components/layout";
import { ProductList } from "../components/ProductRow";
import { SearchSuggest } from "../components/SearchSuggest";
import { Grade } from "../components/verdict";

export default function Home() {
  const navigate = useNavigate();
  const { rules, concerns, recent, products } = useAppData();
  const cats = useMemo(() => {
    const m = new Map<string, number>();
    for (const p of products) m.set(p.cat, (m.get(p.cat) ?? 0) + 1);
    return [...m].sort((a, b) => b[1] - a[1]);
  }, [products]);
  const byId = useProductMap();
  const [typing, setTyping] = useState("");
  const rulesKey = [...rules].sort().join("|");
  // 올리브영 인기순 앞에서부터, 내 기준을 통과한 제품 다섯 개(종류가 겹치지 않게 종류마다 하나씩)
  const popular = useMemo(() => {
    const ranked = products.filter((p) => p.rank != null).sort((a, b) => a.rank! - b.rank!);
    const out: Product[] = [];
    const seen = new Set<string>();
    for (const p of ranked) {
      if (seen.has(p.cat) || judge(p, rules).level !== "pass") continue;
      seen.add(p.cat);
      out.push(p);
      if (out.length >= 5) break;
    }
    return out;
    // rules 는 그릴 때마다 새 Set 이라 내용(글자)으로 비교한다
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [products, rulesKey]);
  const recentPs = recent.map((id) => byId.get(id)).filter((p): p is Product => !!p).slice(0, 3);
  const head = concerns.map((c) => CONCERN[c].t).join(" · ");
  const on = PRESET_RULES.filter((r) => rules.has(r.id));
  const mine = [...rules].filter(isCustomRuleId).length;
  return (
    <>
      <TopBar home />
      <main className="screen">
        <h1 className="hello">
          사기 전에, 이 성분<br />나한테 괜찮은지부터
        </h1>
        <SearchBox onQuery={(q) => navigate(`/search?q=${encodeURIComponent(q)}`)} onType={setTyping} />
        <SearchSuggest text={typing} />
        <div className="chiprow">
          <button type="button" onClick={() => navigate(`/search?q=${encodeURIComponent("트러블")}`)}>트러블 났을 때</button>
          {/* 자국 처치 화면이 아직 없어 물어보기로 보낸다(프로토타입 물어보기 예시 문구) */}
          <button type="button" onClick={() => openAsk("여드름 자국 지울 수 있어?")}>자국·톤 고민</button>
        </div>
        <button type="button" className="addbtn" onClick={() => navigate("/check")}>
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" aria-hidden="true"><path d="M12 5v14M5 12h14" /></svg>
          전성분 붙여 넣어 바로 확인하기
        </button>
        {cats.length
          ? (
            <div>
              <Sec label={`제품 ${products.length.toLocaleString("ko-KR")}`} />
              <div className="seg">
                {cats.map(([c, n]) => (
                  <button key={c} type="button" onClick={() => navigate(`/search?cat=${encodeURIComponent(c)}`)}>
                    {c} <span style={{ color: "var(--t3)" }}>{n}</span>
                  </button>
                ))}
              </div>
            </div>
          )
          : null}
        {popular.length
          ? (
            <div>
              <Sec label={rules.size ? "내 기준을 통과한 인기 제품" : "지금 인기 있는 제품"} btn={["더 보기", () => navigate("/search?cat=" + encodeURIComponent(popular[0].cat))]} />
              <ProductList products={popular} label="인기 제품" />
            </div>
          )
          : null}
        <div>
          <Sec label="내 기준" btn={["바꾸기", () => navigate("/criteria")]} />
          <div className="crit">
            {head ? <b>{head}</b> : null}
            {on.map((r) => <i key={r.id}>{r.label}</i>)}
            {mine ? <i>내가 고른 성분 {mine}개</i> : null}
            {!head && !on.length && !mine ? <span>기준을 정하면 내 피부에 맞춰 판정해요. 지금은 안전 규칙만 적용해요.</span> : null}
          </div>
          {!head && !on.length && !mine
            ? (
              <button type="button" className="btn-line" style={{ marginTop: 12, background: "var(--accent)", color: "var(--on-accent)" }} onClick={() => navigate("/criteria")}>
                30초 만에 내 기준 정하기
              </button>
            )
            : null}
        </div>
        <div>
          <Sec label="요즘 많이 묻는 성분" />
          <div className="rail">
            {Object.entries(TOPIC).map(([k, x]) => (
              <button key={k} type="button" className="tcard" onClick={() => navigate(`/topic/${k}`)}>
                <span className="nm">{x.name}</span>
                <span className="q">{x.q}</span>
                <Grade n={x.home[0]} text={x.home[1]} />
              </button>
            ))}
          </div>
        </div>
        {recentPs.length
          ? (
            <div>
              <Sec label="최근 본 제품" />
              <ProductList products={recentPs} />
            </div>
          )
          : null}
        <p className="note privacy-link">
          <Link to="/privacy">개인정보 처리 안내</Link>
        </p>
      </main>
    </>
  );
}
