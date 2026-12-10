import { useEffect, useState, type ReactNode } from "react";
import { Navigate, NavLink, Route, Routes, useLocation, useNavigate, useParams } from "react-router-dom";
// 물어보기(ai SDK 포함)는 열 때 읽는다(AskHost)
import { AskHost, type AskRequest } from "./ask/AskHost";
import { AskSheet } from "./ask/AskSheet";
import { ASK_EVENT, takePendingAsk } from "./ask/open";
import { contextOf } from "./ask/context";
import { LoadBanner } from "./components/LoadBanner";
import { AppDataProvider, useAppData } from "./state";
import Home from "./screens/Home";
import Search from "./screens/Search";
import Product from "./screens/Product";
import Shelf from "./screens/Shelf";
import Me from "./screens/Me";
import Start from "./screens/Start";
import Concern from "./screens/Concern";
import { inciOfTopic } from "./lib/concernEvidence";
import Care from "./screens/Care";
import Privacy from "./screens/Privacy";
import Ingredient from "./screens/Ingredient";
import Check from "./screens/Check";
import Ops from "./screens/Ops";
import Welcome from "./screens/Welcome";
import { AccountReturn } from "./components/AccountReturn";
import { isOAuthReturn } from "./lib/link";
import { welcomed } from "./lib/welcome";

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
  [/^\/product\//, "제품"],
  [/^\/shelf/, "내 루틴"],
  [/^\/me/, "내 피부"],
  [/^\/start/, "시작하기"],
  [/^\/concern(\/|$)/, "고민"],
  [/^\/care\//, "트러블 났을 때"],
  [/^\/privacy/, "개인정보 처리 안내"],
  [/^\/ing\//, "성분"],
  [/^\/check/, "전성분 확인"],
  [/^\/ops$/, "운영 현황"],
];
const APP_NAME = "성분 비서";
export function titleOf(pathname: string): string {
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

/** 옛 주소 `/criteria` → `/me`. 쿼리와 해시(구글 로그인에서 돌아온 값)는 그대로 붙인다 */
export function CriteriaRedirect() {
  const { search, hash } = useLocation();
  return <Navigate to={`/me${search}${hash}`} replace />;
}

/** 옛 주소 `/topic/:id` → 그 주제의 성분 화면. `?cat`·`?form` 은 그대로 넘기고, 없는 주제면 검색으로 */
export function TopicRedirect() {
  const { id = "" } = useParams();
  const { search } = useLocation();
  const name = inciOfTopic(id);
  return <Navigate to={name ? `/ing/${encodeURIComponent(name)}${search}` : "/search"} replace />;
}

/** 아래 탭 다섯 칸: 홈 · 검색 · 물어보기(시트) · 내 루틴 · 내 피부 */
export function Tabs({ onAsk }: { onAsk: () => void }) {
  return (
    <nav className="tabs" aria-label="주요 화면">
      <Tab to="/" icon={<svg {...stroke} strokeLinejoin="round"><path d="M4 10.5 12 4l8 6.5V20h-5.5v-6h-5v6H4z" /></svg>}>홈</Tab>
      <Tab to="/search" icon={<svg {...stroke} strokeLinecap="round"><circle cx="11" cy="11" r="6.5" /><path d="m16 16 4 4" /></svg>}>검색</Tab>
      <button type="button" className="ask" onClick={onAsk}>
        <span className="ai">
          <svg {...stroke} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round"><path d="M4 5h16v11H9l-5 4z" /></svg>
        </span>
        물어보기
      </button>
      <Tab to="/shelf" icon={<svg {...stroke} strokeLinejoin="round"><rect x="5" y="9" width="5" height="11" rx="1.5" /><rect x="14" y="5" width="5" height="15" rx="1.5" /><path d="M3 20h18" /></svg>}>내 루틴</Tab>
      <Tab to="/me" icon={<svg {...stroke} strokeLinecap="round"><path d="M4 7h10M18 7h2M4 17h4M12 17h8" /><circle cx="16" cy="7" r="2" /><circle cx="10" cy="17" r="2" /></svg>}>내 피부</Tab>
    </nav>
  );
}

/** 앱에 처음 들어온 주소에서 한 번만 정한다: 처음 온 사람이 홈으로 들어오면 시작 화면부터.
 * 다른 주소(올리브영 링크로 연 제품 화면 등)로 바로 들어온 사람은 막지 않는다 */
let entryChecked = false;
export function resetEntryCheck() {
  entryChecked = false;
}

/** 처음 들어온 주소가 홈이고, 구글에서 돌아온 길이 아니고, 시작 화면을 아직 안 지나갔다 */
export function goesToWelcome(pathname: string, loc: { search: string; hash: string }): boolean {
  return pathname === "/" && !isOAuthReturn(loc) && !welcomed();
}

function Entry() {
  const { pathname } = useLocation();
  const [toWelcome] = useState(() => {
    const first = !entryChecked;
    entryChecked = true;
    return first && goesToWelcome(pathname, location);
  });
  if (toWelcome) return <Navigate to="/welcome" replace />;
  return (
    <AppDataProvider>
      <Shell />
    </AppDataProvider>
  );
}

export default function App() {
  const { pathname } = useLocation();
  useEffect(() => {
    if (pathname === "/welcome") document.title = `시작하기 · ${APP_NAME}`;
  }, [pathname]);
  // 시작 화면은 앱 데이터(익명 세션)를 만들기 전에 그린다. 「둘러보기」를 고른 뒤에 홈이 세션을 만든다
  return (
    <Routes>
      <Route path="/welcome" element={<div className="phone"><Welcome /></div>} />
      <Route path="*" element={<Entry />} />
    </Routes>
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
  // 홈은 화면 전체가 채팅이라 시트를 겹쳐 열지 않는다
  const atHome = pathname === "/";
  useEffect(() => {
    if (atHome) setAsk(null);
  }, [atHome]);
  const onAsk = () => {
    if (atHome) document.querySelector<HTMLInputElement>(".composer input")?.focus();
    else setAsk({ key: Date.now() });
  };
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
        <Route path="/" element={<AskSheet page context={contextOf("/")} onClose={() => {}} />} />
        <Route path="/search" element={<Search />} />
        <Route path="/product/:id" element={<Product />} />
        <Route path="/shelf" element={<Shelf />} />
        <Route path="/me" element={<Me />} />
        <Route path="/start" element={<Start />} />
        {/* 고민별 제품: 채팅이 첫 화면이 되기 전의 홈 */}
        <Route path="/concern" element={<Home />} />
        <Route path="/concern/:id" element={<Concern />} />
        <Route path="/care/:state" element={<Care />} />
        <Route path="/privacy" element={<Privacy />} />
        <Route path="/ing/:name" element={<Ingredient />} />
        <Route path="/check" element={<Check />} />
        <Route path="/ops" element={<Ops />} />
        {/* 옛 주소 */}
        <Route path="/criteria" element={<CriteriaRedirect />} />
        <Route path="/topic/:id" element={<TopicRedirect />} />
        <Route path="*" element={<NotFound />} />
      </Routes>
      <Tabs onAsk={onAsk} />
      <AccountReturn />
      <AskHost request={atHome ? null : ask} context={contextOf(pathname)} onClose={() => setAsk(null)} onRetry={setAsk} />
    </div>
  );
}
