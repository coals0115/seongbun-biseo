import { useEffect, useState, type ReactNode } from "react";
import { matchPath, NavLink, Route, Routes, useLocation } from "react-router-dom";
import { AskSheet } from "./ask/AskSheet";
import type { AskContext } from "./ask/transport";
import { useSession } from "./lib/session";
import { AppDataProvider } from "./state";
import Home from "./screens/Home";
import Search, { ASK_EVENT } from "./screens/Search";
import Topic from "./screens/Topic";
import Product from "./screens/Product";
import Shelf from "./screens/Shelf";
import Criteria from "./screens/Criteria";
import Care from "./screens/Care";

const stroke = {
  viewBox: "0 0 24 24",
  fill: "none",
  stroke: "currentColor",
  strokeWidth: 1.8,
  "aria-hidden": true,
} as const;

function Tab({ to, icon, children }: { to: string; icon: ReactNode; children: string }) {
  return (
    <NavLink to={to} end={to === "/"} className="tabbtn">
      {icon}
      {children}
    </NavLink>
  );
}

/** 지금 보는 화면을 물어보기 맥락으로: 제품 화면이면 제품 id, 주제 화면이면 주제 id */
export function contextOf(pathname: string): AskContext {
  const prod = matchPath("/product/:id", pathname);
  if (prod?.params.id) return { productId: prod.params.id };
  const topic = matchPath("/topic/:id", pathname);
  if (topic?.params.id) return { topic: topic.params.id };
  return {};
}

export default function App() {
  const session = useSession();
  const { pathname } = useLocation();
  // 열 때마다 새 대화(key). text 가 있으면 열자마자 그 질문을 보낸다
  const [ask, setAsk] = useState<{ key: number; text?: string } | null>(null);
  useEffect(() => {
    const open = (e: Event) => {
      const text = (e as CustomEvent<{ text?: string }>).detail?.text;
      setAsk({ key: Date.now(), text: typeof text === "string" ? text : undefined });
    };
    window.addEventListener(ASK_EVENT, open);
    return () => window.removeEventListener(ASK_EVENT, open);
  }, []);
  return (
    <AppDataProvider>
    <div className="phone" data-session={session ? "ready" : "loading"}>
      <Routes>
        <Route path="/" element={<Home />} />
        <Route path="/search" element={<Search />} />
        <Route path="/topic/:id" element={<Topic />} />
        <Route path="/product/:id" element={<Product />} />
        <Route path="/shelf" element={<Shelf />} />
        <Route path="/criteria" element={<Criteria />} />
        <Route path="/care/:state" element={<Care />} />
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
      {ask
        ? (
          <AskSheet
            key={ask.key}
            context={contextOf(pathname)}
            initialText={ask.text}
            onClose={() => setAsk(null)}
          />
        )
        : null}
    </div>
    </AppDataProvider>
  );
}
