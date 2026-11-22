// 검색 (프로토타입 vSearch). 제품 283개를 이미 다 읽어 두므로 이름·종류·전성분을 브라우저에서 찾는다
import { useEffect, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { TOPIC } from "@core/mod.ts";
import { goodsNoOf } from "../data/products";
import { useAppData } from "../state";
import { SearchBox, Sec, TopBar } from "../components/layout";
import { ProductList } from "../components/ProductRow";
import { StateList } from "../components/StateList";
import { Grade } from "../components/verdict";
import { sortedByVerdict } from "./sorted";

const TKEY = /뾰루지|여드름|트러블|짰|고름|좁쌀|올라왔|났어/;

const SUGG: [string, string][] = [
  ["나이아신", "성분 이름"],
  ["선크림", "제품 종류"],
  ["PDRN", "유행 성분"],
  ["턱에 뾰루지 났어", "고민 · 트러블"],
  ["여드름 자국", "고민 · 자국"],
  ["하얘지고 싶어", "고민 · 미백"],
  ["https://www.oliveyoung.co.kr/store/goods/예시", "올리브영 링크 붙여넣기"],
];

/** 물어보기 시트(계획 4 Task 5)가 이 이벤트를 받아 연다 */
export const ASK_EVENT = "seongbun:ask";

export default function Search() {
  const [qs, setQs] = useSearchParams();
  const navigate = useNavigate();
  const { products, rules, loading, error, markRecent } = useAppData();
  const [passOnly, setPassOnly] = useState(false);
  const raw = qs.get("q") ?? "";
  const q = raw.toLowerCase();
  const setQ = (v: string) => setQs(v ? { q: v } : {});

  const isLink = q.includes("http") || q.includes("oliveyoung");
  const no = isLink ? goodsNoOf(raw) : null;
  const linked = no ? products.find((p) => p.id.toUpperCase() === no.toUpperCase()) : undefined;
  useEffect(() => {
    if (linked) {
      markRecent(linked.id);
      navigate(`/product/${linked.id}`, { replace: true });
    }
  }, [linked, markRecent, navigate]);

  const body = () => {
    if (!q) {
      return (
        <div>
          <Sec label="이렇게 찾아보세요" />
          <div className="sugg">
            {SUGG.map(([v, lab]) => (
              <button key={v} type="button" onClick={() => setQ(v)}>
                {lab} · <span style={{ color: "var(--t3)" }}>{v.startsWith("http") ? "oliveyoung.co.kr/…" : v}</span>
              </button>
            ))}
          </div>
        </div>
      );
    }
    if (loading) return <p className="note">제품을 불러오는 중이에요.</p>;
    if (error) return <p className="note">제품을 불러오지 못했어요. {error}</p>;
    if (isLink) {
      return linked ? null : <p className="note">아직 모아 두지 않은 제품 링크예요.</p>;
    }
    if (TKEY.test(q)) {
      return (
        <div>
          <Sec label="트러블이 났나요? 상태를 골라 주세요" />
          <StateList />
        </div>
      );
    }
    const topics = Object.entries(TOPIC).filter(([k, t]) =>
      t.name.toLowerCase().includes(q) || k.includes(q) || t.alias.toLowerCase().includes(q)
    );
    const ks = products.filter((p) =>
      p.displayName.toLowerCase().includes(q) || p.brand.toLowerCase().includes(q) || p.cat.includes(q) ||
      p.inci.some((i) => i.includes(q)) || (q.includes("나이아신") && p.inci.includes("나이아신아마이드")) ||
      (q.includes("pdrn") && p.inci.includes("소듐디엔에이"))
    );
    // 제품명에 검색어가 든 것을 먼저(같은 그룹 안에서는 판정·가격순 유지)
    const hit = (n: string) => (n.includes(q) || (q.includes("나이아신") && n.includes("나이아신")) ? 0 : 1);
    const rs = sortedByVerdict(ks, rules).sort((a, b) =>
      hit(a.p.displayName.toLowerCase()) - hit(b.p.displayName.toLowerCase()) ||
      Number(a.p.cat === "마스크") - Number(b.p.cat === "마스크")
    );
    const pc = rs.filter((r) => r.j.level === "pass").length;
    return (
      <>
        {topics.length
          ? (
            <div>
              <Sec label="성분" />
              <div className="rail">
                {topics.map(([k, x]) => (
                  <button key={k} type="button" className="tcard" onClick={() => navigate(`/topic/${k}`)}>
                    <span className="nm">{x.name}</span>
                    <span className="q">{x.line}</span>
                    <Grade n={x.home[0]} text={x.home[1]} />
                  </button>
                ))}
              </div>
            </div>
          )
          : null}
        <div>
          <Sec label={`제품 ${rs.length}`} />
          {rs.length
            ? (
              <>
                <div className="seg" style={{ marginBottom: 10 }}>
                  <button type="button" aria-pressed={!passOnly} onClick={() => setPassOnly(false)}>전체 {rs.length}</button>
                  <button type="button" aria-pressed={passOnly} onClick={() => setPassOnly(true)}>통과만 {pc}</button>
                </div>
                <ProductList products={rs.filter((r) => !passOnly || r.j.level === "pass").map((r) => r.p)} />
              </>
            )
            : (
              <>
                <p className="note">모아 둔 제품에 없는 검색어예요. 물어보기에 고민을 그대로 적어 보세요.</p>
                <button
                  type="button"
                  className="btn-line"
                  style={{ marginTop: 10, width: "100%" }}
                  onClick={() => window.dispatchEvent(new CustomEvent(ASK_EVENT, { detail: { text: raw } }))}
                >
                  물어보기로 질문하기
                </button>
              </>
            )}
        </div>
      </>
    );
  };

  return (
    <>
      <TopBar />
      <main className="screen">
        <SearchBox value={raw} onQuery={setQ} />
        {body()}
      </main>
    </>
  );
}
