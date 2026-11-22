import type { ReactNode } from "react";
import { NavLink, Route, Routes, useNavigate } from "react-router-dom";
import { useSession } from "./lib/session";
import { AppDataProvider } from "./state";
import Home from "./screens/Home";
import Search from "./screens/Search";
import Topic from "./screens/Topic";
import Product from "./screens/Product";

const stroke = {
  viewBox: "0 0 24 24",
  fill: "none",
  stroke: "currentColor",
  strokeWidth: 1.8,
  "aria-hidden": true,
} as const;

function Placeholder({ title }: { title: string }) {
  return (
    <>
      <div className="top">
        <div className="logo">{title}</div>
      </div>
      <main className="screen">
        <p className="note">{title} 화면은 뒤 작업에서 옮긴다.</p>
      </main>
    </>
  );
}

function Tab({ to, icon, children }: { to: string; icon: ReactNode; children: string }) {
  return (
    <NavLink to={to} end={to === "/"} className="tabbtn">
      {icon}
      {children}
    </NavLink>
  );
}

export default function App() {
  const session = useSession();
  const navigate = useNavigate();
  return (
    <AppDataProvider>
    <div className="phone" data-session={session ? "ready" : "loading"}>
      <Routes>
        <Route path="/" element={<Home />} />
        <Route path="/search" element={<Search />} />
        <Route path="/topic/:id" element={<Topic />} />
        <Route path="/product/:id" element={<Product />} />
        <Route path="/shelf" element={<Placeholder title="내 화장대" />} />
        <Route path="/criteria" element={<Placeholder title="내 기준" />} />
        <Route path="/care/:state" element={<Placeholder title="루틴" />} />
      </Routes>
      <nav className="tabs" aria-label="주요 화면">
        <Tab to="/" icon={<svg {...stroke} strokeLinejoin="round"><path d="M4 10.5 12 4l8 6.5V20h-5.5v-6h-5v6H4z" /></svg>}>홈</Tab>
        <Tab to="/search" icon={<svg {...stroke} strokeLinecap="round"><circle cx="11" cy="11" r="6.5" /><path d="m16 16 4 4" /></svg>}>검색</Tab>
        <button type="button" className="ask" onClick={() => navigate("/")}>
          <span className="ai">
            <svg {...stroke} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round"><path d="M4 5h16v11H9l-5 4z" /></svg>
          </span>
          물어보기
        </button>
        <Tab to="/shelf" icon={<svg {...stroke} strokeLinejoin="round"><rect x="5" y="9" width="5" height="11" rx="1.5" /><rect x="14" y="5" width="5" height="15" rx="1.5" /><path d="M3 20h18" /></svg>}>내 화장대</Tab>
        <Tab to="/criteria" icon={<svg {...stroke} strokeLinecap="round"><path d="M4 7h10M18 7h2M4 17h4M12 17h8" /><circle cx="16" cy="7" r="2" /><circle cx="10" cy="17" r="2" /></svg>}>내 기준</Tab>
      </nav>
    </div>
    </AppDataProvider>
  );
}
