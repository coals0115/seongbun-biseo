import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter } from "react-router-dom";
import "./app.css";
import { supabaseConfig } from "./lib/config";
import { initSentry, rootErrorOptions, sendTestEvent } from "./lib/sentry";

const root = document.getElementById("root")!;

// VITE_SENTRY_DSN 이 있을 때만 켠다. 설정 확인보다 먼저 켜서 환경변수 누락 오류도 Sentry 에 남긴다
const sentry = await initSentry(import.meta.env);
sendTestEvent(sentry, location.search);

try {
  // 배포에서 환경변수가 빠졌으면 빈 화면 대신 이유를 보이고 멈춘다
  supabaseConfig(import.meta.env);
} catch (e) {
  root.textContent = `앱을 시작하지 못했어요. ${(e as Error).message}`;
  sentry?.captureException(e);
  throw e;
}

// 설정을 확인한 뒤에 Supabase 클라이언트를 만드는 화면 코드를 읽는다
const { default: App } = await import("./App");

createRoot(root, rootErrorOptions(sentry)).render(
  <StrictMode>
    <BrowserRouter>
      <App />
    </BrowserRouter>
  </StrictMode>,
);
