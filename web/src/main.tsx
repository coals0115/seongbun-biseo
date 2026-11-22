import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter } from "react-router-dom";
import "./app.css";
import { supabaseConfig } from "./lib/config";

const root = document.getElementById("root")!;

try {
  // 배포에서 환경변수가 빠졌으면 빈 화면 대신 이유를 보이고 멈춘다
  supabaseConfig(import.meta.env);
} catch (e) {
  root.textContent = `앱을 시작하지 못했어요. ${(e as Error).message}`;
  throw e;
}

// 설정을 확인한 뒤에 Supabase 클라이언트를 만드는 화면 코드를 읽는다
const { default: App } = await import("./App");

createRoot(root).render(
  <StrictMode>
    <BrowserRouter>
      <App />
    </BrowserRouter>
  </StrictMode>,
);
