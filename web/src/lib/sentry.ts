// Sentry(브라우저 오류 모으기). VITE_SENTRY_DSN 이 있을 때만 켠다.
// DSN 이 없으면 SDK 를 불러오지도 않는다(동적 import 라 번들 조각도 내려받지 않는다). 앱은 그대로 돈다
import type { RootOptions } from "react-dom/client";

type SentryModule = typeof import("@sentry/react");
type Env = { VITE_SENTRY_DSN?: string; MODE?: string };

export async function initSentry(env: Env): Promise<SentryModule | null> {
  const dsn = env.VITE_SENTRY_DSN?.trim();
  if (!dsn) return null;
  const Sentry = await import("@sentry/react");
  Sentry.init({
    dsn,
    environment: env.MODE,
    // 사용자 정보·쿠키·요청 본문(물어보기 질문)은 보내지 않는다. SDK 11 은 sendDefaultPii 대신 dataCollection 을 쓴다
    dataCollection: { userInfo: false, cookies: false, httpBodies: [] },
  });
  return Sentry;
}

/** React 19 createRoot 오류 훅. Sentry 가 없으면 비워서 React 기본 처리(콘솔)를 쓴다 */
export function rootErrorOptions(Sentry: SentryModule | null): RootOptions {
  if (!Sentry) return {};
  return {
    onUncaughtError: Sentry.reactErrorHandler(),
    onCaughtError: Sentry.reactErrorHandler(),
    onRecoverableError: Sentry.reactErrorHandler(),
  };
}

/**
 * 배포 뒤 Sentry 연결 확인용. 주소에 `?sentry-test=1` 을 붙여 열면 시험 메시지를 하나 보낸다(docs/deploy.md).
 * Sentry 가 꺼져 있으면 아무것도 안 한다
 */
export function sendTestEvent(Sentry: Pick<SentryModule, "captureMessage"> | null, search: string): boolean {
  if (!Sentry || new URLSearchParams(search).get("sentry-test") !== "1") return false;
  Sentry.captureMessage("sentry-test: 성분 비서 배포 확인");
  return true;
}
