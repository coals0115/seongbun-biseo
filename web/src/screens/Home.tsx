// 홈 (프로토타입 vHome)
import { useNavigate } from "react-router-dom";
import { CONCERN, RULES, TOPIC, type Product } from "@core/mod.ts";
import { useAppData, useProductMap } from "../state";
import { SearchBox, Sec, TopBar } from "../components/layout";
import { ProductList } from "../components/ProductRow";
import { Grade } from "../components/verdict";

export default function Home() {
  const navigate = useNavigate();
  const { rules, concerns, recent } = useAppData();
  const byId = useProductMap();
  const recentPs = recent.map((id) => byId.get(id)).filter((p): p is Product => !!p).slice(0, 3);
  const head = concerns.map((c) => CONCERN[c].t).join(" · ");
  const on = RULES.filter((r) => rules.has(r.id));
  return (
    <>
      <TopBar home />
      <main className="screen">
        <h1 className="hello">
          사기 전에, 이 성분<br />나한테 괜찮은지부터
        </h1>
        <SearchBox onQuery={(q) => navigate(`/search?q=${encodeURIComponent(q)}`)} />
        <div className="chiprow">
          <button type="button" onClick={() => navigate(`/search?q=${encodeURIComponent("트러블")}`)}>트러블 났을 때</button>
          <button type="button" onClick={() => navigate(`/search?q=${encodeURIComponent("자국")}`)}>자국·톤 고민</button>
        </div>
        <div>
          <Sec label="내 기준" btn={["바꾸기", () => navigate("/criteria")]} />
          <div className="crit">
            {head ? <b>{head}</b> : null}
            {on.map((r) => <i key={r.id}>{r.label}</i>)}
            {!head && !on.length ? <span>아직 켜 둔 기준이 없어요. 안전 규칙만 늘 적용해요.</span> : null}
          </div>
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
      </main>
    </>
  );
}
