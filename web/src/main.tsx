import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter } from "react-router-dom";
// 글꼴: Pretendard(가변). 한글 낱자를 나눈 파일이라 화면에 쓰인 글자 묶음만 받는다
import "pretendard/dist/web/variable/pretendardvariable-dynamic-subset.css";
import "./app.css";
// 화면 묶음별 모양. app.css 뒤에 불러와야 같은 세기의 규칙에서 이쪽이 이긴다
import "./styles/home.css";
import "./styles/find.css";
import "./styles/product.css";
import "./styles/ing.css";
import "./styles/mine.css";
import { supabaseConfig } from "./lib/config";
import { rootErrorOptions, sendTestEvent, startSentry } from "./lib/sentry";

const root = document.getElementById("root")!;

// VITE_SENTRY_DSN 이 있을 때만 켠다. 설정 확인보다 먼저 켜서 환경변수 누락 오류도 Sentry 에 남긴다.
// 켜다 실패하면(SDK 조각을 못 받는 등) null 이고 앱은 그대로 시작한다
const sentry = await startSentry(import.meta.env);
sendTestEvent(sentry, location.search);

try {
  // 배포에서 환경변수가 빠졌으면 빈 화면 대신 이유를 보이고 멈춘다
  supabaseConfig(import.meta.env);
} catch (e) {
  root.textContent = "앱을 열지 못했어요. 새로고침해 주세요.";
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
