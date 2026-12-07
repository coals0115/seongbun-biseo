// 홈(설계서 4.1): 내 고민에 맞는 제품으로 들어가는 문.
// 고민이 없으면 질문 하나(「요즘 어떤 피부 고민이 있나요」)로 시작하고, 고민이 있으면 고민별 제품 묶음을 보인다
import { useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { ACTN, CONCERN, routine, TOPIC, weekPlan, judge, type ConcernId, type Product } from "@core/mod.ts";
import { goodsNoOf } from "../data/products";
import { sortHits } from "../data/search";
import { inciOfTopic } from "../lib/concernEvidence";
import { concernProducts, rowFit } from "../lib/fit";
import { useAppData, useProductMap } from "../state";
import { SearchBox, Sec, TopBar } from "../components/layout";
import { CONCERN_IDS, ConcernChips, concernName, ruleAddedText, SAVE_FAIL } from "../components/pickers";
import { ProductList } from "../components/ProductRow";
import { SearchSuggest } from "../components/SearchSuggest";
import { Grade } from "../components/verdict";

/** 묶음으로 보이는 고민 수. 그 뒤의 고민은 칩으로만 둔다 */
const BUNDLES = 2;

/** 기기 시각이 04-15시면 아침, 그 밖은 저녁 */
export const slotNow = (d = new Date()): "am" | "pm" => (d.getHours() >= 4 && d.getHours() < 15 ? "am" : "pm");
/** 요일표(월요일부터)의 오늘 칸 */
const dayIndex = (d = new Date()) => (d.getDay() + 6) % 7;

interface Bundle {
  id: ConcernId;
  /** 이 고민에 쓰는 성분이 든 제품 수(고민 화면의 목록과 같은 수) */
  n: number;
  /** 추천순 앞의 3개. 제외는 뺀다 */
  top: Product[];
}

export default function Home() {
  const navigate = useNavigate();
  const { rules, concerns, refs, recent, products, shelf, shelfReady, profileReady, loading, error, markRecent } = useAppData();
  const byId = useProductMap();
  const [typing, setTyping] = useState("");
  // 이 화면에서 칩을 누르기 시작했으면, 고민이 생겨도 「다음」을 누를 때까지 질문을 그대로 둔다
  const [picking, setPicking] = useState(false);
  const [msg, setMsg] = useState("");
  // 내 피부를 아직 읽는 중이면 질문을 보여 주지 않는다(고민이 있는 사람에게 질문이 잠깐 떴다 사라진다)
  const asking = profileReady !== false && (!concerns.length || picking);
  // rules 는 그릴 때마다 새 Set 이라 내용(글자)으로 비교한다
  const rulesKey = [...rules].sort().join("|");
  const mine = CONCERN_IDS.filter((c) => concerns.includes(c));
  const shown = mine.slice(0, BUNDLES);
  const shownKey = shown.join("|");

  // 올리브영 인기순 앞에서부터 3개(종류가 겹치지 않게 종류마다 하나씩, 제외·감점은 뺀다)
  const popular = useMemo(() => {
    if (!asking) return [];
    const ranked = products.filter((p) => p.rank != null).sort((a, b) => a.rank! - b.rank!);
    const out: Product[] = [];
    const seen = new Set<string>();
    for (const p of ranked) {
      if (seen.has(p.cat) || judge(p, rules).level !== "pass") continue;
      seen.add(p.cat);
      out.push(p);
      if (out.length >= 3) break;
    }
    return out;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [products, rulesKey, asking]);

  const bundles = useMemo<Bundle[]>(() => {
    if (asking) return [];
    return shown.map((id) => {
      // 고민 화면·검색과 같은 함수로 센다(화면마다 제품 수가 달라지지 않게)
      const rows = concernProducts(products, [id]).map((p) => ({ p, byName: false, ...rowFit(p, rules, [id]) }));
      const top = sortHits(rows, "best").filter((r) => r.level !== "out").slice(0, 3).map((r) => r.p);
      return { id, n: rows.length, top };
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [products, rulesKey, shownKey, asking]);

  const recentPs = recent.map((id) => byId.get(id)).filter((p): p is Product => !!p).slice(0, 3);
  const shelfPs = shelf.map((id) => byId.get(id)).filter((p): p is Product => !!p);

  const submit = (q: string) => {
    // 올리브영 링크면 검색 화면을 거치지 않고 제품으로 바로 간다
    const no = goodsNoOf(q);
    const linked = no ? products.find((p) => p.id.toUpperCase() === no.toUpperCase()) : undefined;
    if (linked) {
      markRecent(linked.id);
      navigate(`/product/${linked.id}`);
      return;
    }
    navigate(`/search?q=${encodeURIComponent(q)}`);
  };

  const meLine = [...mine.map((c) => concernName(c, refs)), rules.size ? `피하는 것 ${rules.size}개` : ""].filter(Boolean).join(" · ");

  return (
    <>
      <TopBar home />
      <main className="screen">
        <SearchBox placeholder="제품 이름, 올리브영 링크" onQuery={submit} onType={setTyping} />
        <SearchSuggest text={typing} />
        {asking
          ? (
            <section className="home-ask" aria-labelledby="home-ask-h">
              <h1 className="hello" id="home-ask-h">
                요즘 어떤 피부{" "}<br />고민이 있나요
              </h1>
              <p className="note">여러 개 골라도 돼요</p>
              <div
                className="home-chips"
                onClickCapture={() => {
                  setPicking(true);
                  setMsg("");
                }}
              >
                <ConcernChips onError={() => setMsg(SAVE_FAIL)} onRule={(label) => setMsg(ruleAddedText(label))} />
              </div>
              <button type="button" className="btn-line" disabled={!concerns.length} onClick={() => navigate("/start")}>
                다음
              </button>
              {/* 버튼 아래 한 줄: 꺼져 있는 이유, 같이 켠 기준, 저장 실패. 자리를 늘 두어서 칩을 눌러도 버튼이 움직이지 않는다 */}
              <p className="note home-hint" aria-live="polite">{msg || (concerns.length ? "" : "고민을 1개 이상 골라 주세요")}</p>
              <button type="button" className="textbtn home-go" onClick={() => navigate("/search?all=1")}>
                고민 없이 둘러보기
              </button>
            </section>
          )
          : (
            <>
              <h1 className="home-sr">성분 비서 홈</h1>
              <p className="home-me">
                <span>{meLine}</span>
                <button type="button" onClick={() => navigate("/me")}>바꾸기</button>
              </p>
              {loading && !products.length ? <p className="note">제품을 불러오는 중이에요.</p> : null}
              {error && !products.length ? <p className="note">제품을 불러오지 못했어요. 새로고침해 주세요.</p> : null}
              {products.length
                ? bundles.map((b) => {
                  const name = CONCERN[b.id].t;
                  return (
                    <div key={b.id}>
                      <Sec
                        label={`${name}에 맞는 제품`}
                        btn={b.n ? [`${b.n.toLocaleString("ko-KR")}개 보기`, () => navigate(`/concern/${b.id}`)] : undefined}
                      />
                      {b.top.length
                        ? <ProductList grid products={b.top} concerns={[b.id]} label={`${name}에 맞는 제품`} />
                        : (
                          <p className="note home-none">
                            {name}에 쓰는 성분이 든 제품 중에 내 기준에 맞는 것이 아직 없어요.{" "}
                            <button type="button" className="linkbtn" onClick={() => navigate("/me")}>피하고 싶은 것 바꾸기</button>
                          </p>
                        )}
                    </div>
                  );
                })
                : null}
              {mine.length > BUNDLES
                ? (
                  <div className="chiprow home-more" role="group" aria-label="다른 내 고민">
                    {mine.slice(BUNDLES).map((c) => (
                      <button key={c} type="button" onClick={() => navigate(`/concern/${c}`)}>
                        {CONCERN[c].t}에 맞는 제품
                      </button>
                    ))}
                  </div>
                )
                : null}
              {shelfReady ? <RoutineLine shelf={shelfPs} onOpen={() => navigate("/shelf")} /> : null}
              {recentPs.length
                ? (
                  <div>
                    <Sec label="최근 본 제품" />
                    <ProductList grid products={recentPs} label="최근 본 제품" />
                  </div>
                )
                : null}
            </>
          )}
        {asking && popular.length
          ? (
            <div>
              <Sec label="지금 인기 있는 제품" />
              <ProductList grid products={popular} label="지금 인기 있는 제품" />
            </div>
          )
          : null}
        <div>
          <Sec label="많이 묻는 성분" />
          <div className="rail">
            {Object.entries(TOPIC).map(([k, x]) => {
              const inci = inciOfTopic(k);
              return (
                <button key={k} type="button" className="tcard" onClick={() => navigate(inci ? `/ing/${encodeURIComponent(inci)}` : `/topic/${k}`)}>
                  <span className="nm">{x.name}</span>
                  <span className="q">{x.q}</span>
                  <Grade n={x.home[0]} text={x.home[1]} />
                </button>
              );
            })}
          </div>
        </div>
        <p className="note privacy-link">
          <Link to="/privacy">개인정보 처리 안내</Link>
        </p>
      </main>
    </>
  );
}

/** 내 루틴 한 줄: 담은 제품이 있으면 지금 시간대의 단계 수와 요일표의 오늘 칸, 없으면 안내 */
function RoutineLine({ shelf, onOpen }: { shelf: Product[]; onOpen: () => void }) {
  const slot = slotNow();
  const steps = shelf.length ? routine(shelf, slot).length : 0;
  const w = shelf.length ? weekPlan(shelf) : null;
  let day = "";
  if (w) {
    const today = w[dayIndex()];
    const planned = [...new Set(w.filter((x) => x !== ""))].map((a) => ACTN[a as keyof typeof ACTN]).join("·");
    // 요일표는 저녁 것이라, 아침에는 저녁 이야기라고 밝힌다
    day = (slot === "am" ? "오늘 저녁은 " : "") + (today ? `${ACTN[today]} 바르는 날이에요` : `${planned} 쉬는 날이에요`);
  }
  const text = !shelf.length ? "쓰는 제품을 담으면 아침·저녁 순서를 짜 줘요" : !steps ? "이 시간대에 쓸 제품이 없어요." : day;
  return (
    <button type="button" className="home-rt" onClick={onOpen}>
      <span className="home-rt-h">
        <b>내 루틴</b>
        <span>{steps ? `오늘 ${slot === "am" ? "아침" : "저녁"} ${steps}단계` : ""}</span>
      </span>
      {text ? <span className="home-rt-b">{text}</span> : null}
    </button>
  );
}
