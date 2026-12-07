import { useEffect, useState, type ReactNode } from "react";
import { NavLink, Route, Routes, useLocation, useNavigate } from "react-router-dom";
// 물어보기(ai SDK 포함)는 열 때 읽는다(AskHost)
import { AskHost, type AskRequest } from "./ask/AskHost";
import { ASK_EVENT, takePendingAsk } from "./ask/open";
import { contextOf } from "./ask/context";
import { LoadBanner } from "./components/LoadBanner";
import { AppDataProvider, useAppData } from "./state";
import Home from "./screens/Home";
import Search from "./screens/Search";
import Topic from "./screens/Topic";
import Product from "./screens/Product";
import Shelf from "./screens/Shelf";
import Criteria from "./screens/Criteria";
import Care from "./screens/Care";
import Privacy from "./screens/Privacy";
import Ingredient from "./screens/Ingredient";
import Check from "./screens/Check";

const stroke = {
  viewBox: "0 0 24 24",
  fill: "none",
  stroke: "currentColor",
  strokeWidth: 1.8,
  "aria-hidden": true,
} as const;

/** 같은 탭을 다시 누르면 화면 맨 위로 올린다 */
function toTopIfCurrent(e: { currentTarget: HTMLElement }) {
  if (e.currentTarget.getAttribute("aria-current") !== "page") return;
  document.querySelector(".phone main")?.scrollTo({ top: 0, behavior: "smooth" });
}

/** 탭 제목. 화면마다 달라야 방문 기록·탭 목록에서 구분된다(제품·성분 이름까지는 넣지 않는다) */
const TITLES: [RegExp, string][] = [
  [/^\/$/, ""],
  [/^\/search/, "검색"],
  [/^\/topic\//, "성분 근거"],
  [/^\/product\//, "제품"],
  [/^\/shelf/, "내 화장대"],
  [/^\/criteria/, "내 기준"],
  [/^\/care\//, "트러블 났을 때"],
  [/^\/privacy/, "개인정보 처리 안내"],
  [/^\/ing\//, "성분"],
  [/^\/check/, "전성분 확인"],
];
const APP_NAME = "성분 비서";
function titleOf(pathname: string): string {
  const hit = TITLES.find(([re]) => re.test(pathname));
  if (!hit) return `없는 화면 · ${APP_NAME}`;
  // 홈은 index.html 의 제목 그대로
  return hit[1] ? `${hit[1]} · ${APP_NAME}` : `${APP_NAME} — 사기 전에, 이 성분 나한테 괜찮은지부터`;
}

function Tab({ to, icon, children }: { to: string; icon: ReactNode; children: string }) {
  return (
    <NavLink to={to} end={to === "/"} className="tabbtn" onClick={toTopIfCurrent}>
      {icon}
      {children}
    </NavLink>
  );
}

export default function App() {
  return (
    <AppDataProvider>
      <Shell />
    </AppDataProvider>
  );
}

/** 없는 주소 */
function NotFound() {
  const navigate = useNavigate();
  return (
    <main className="screen">
      <h1 className="hello">없는 화면이에요</h1>
      <p className="note">주소가 바뀌었거나 잘못 들어온 것 같아요.</p>
      <button type="button" className="btn-line" onClick={() => navigate("/")}>홈으로 가기</button>
    </main>
  );
}

function Shell() {
  const { sessionReady } = useAppData();
  const { pathname } = useLocation();
  useEffect(() => {
    document.title = titleOf(pathname);
  }, [pathname]);
  // 열 때마다 새 대화(key). text 가 있으면 열자마자 그 질문을 보낸다
  const [ask, setAsk] = useState<AskRequest | null>(null);
  useEffect(() => {
    const open = () => {
      const p = takePendingAsk();
      if (!p) return;
      setAsk({ key: Date.now(), text: typeof p.text === "string" ? p.text : undefined });
    };
    window.addEventListener(ASK_EVENT, open);
    // 리스너를 달기 전에 화면(깊은 링크의 검색)이 연 요청이 있으면 지금 연다
    open();
    return () => window.removeEventListener(ASK_EVENT, open);
  }, []);
  return (
    <div className="phone" data-session={sessionReady ? "ready" : "loading"}>
      <LoadBanner />
      <Routes>
        <Route path="/" element={<Home />} />
        <Route path="/search" element={<Search />} />
        <Route path="/topic/:id" element={<Topic />} />
        <Route path="/product/:id" element={<Product />} />
        <Route path="/shelf" element={<Shelf />} />
        <Route path="/criteria" element={<Criteria />} />
        <Route path="/care/:state" element={<Care />} />
        <Route path="/privacy" element={<Privacy />} />
        <Route path="/ing/:name" element={<Ingredient />} />
        <Route path="/check" element={<Check />} />
        <Route path="*" element={<NotFound />} />
      </Routes>
      <nav className="tabs" aria-label="주요 화면">
        <Tab to="/" icon={<svg {...stroke} strokeLinejoin="round"><path d="M4 10.5 12 4l8 6.5V20h-5.5v-6h-5v6H4z" /></svg>}>홈</Tab>
        <Tab to="/search" icon={<svg {...stroke} strokeLinecap="round"><circle cx="11" cy="11" r="6.5" /><path d="m16 16 4 4" /></svg>}>검색</Tab>
        <button type="button" className="ask" onClick={() => setAsk({ key: Date.now() })}>
          <span className="ai">
            <svg {...stroke} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round"><path d="M4 5h16v11H9l-5 4z" /></svg>
          </span>
          물어보기
        </button>
        <Tab to="/shelf" icon={<svg {...stroke} strokeLinejoin="round"><rect x="5" y="9" width="5" height="11" rx="1.5" /><rect x="14" y="5" width="5" height="15" rx="1.5" /><path d="M3 20h18" /></svg>}>내 화장대</Tab>
        <Tab to="/criteria" icon={<svg {...stroke} strokeLinecap="round"><path d="M4 7h10M18 7h2M4 17h4M12 17h8" /><circle cx="16" cy="7" r="2" /><circle cx="10" cy="17" r="2" /></svg>}>내 기준</Tab>
      </nav>
      <AskHost request={ask} context={contextOf(pathname)} onClose={() => setAsk(null)} onRetry={setAsk} />
    </div>
  );
}
