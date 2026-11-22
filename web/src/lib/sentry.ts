// Sentry(브라우저 오류 모으기). VITE_SENTRY_DSN 이 있을 때만 켠다.
// DSN 이 없으면 SDK 를 불러오지도 않는다(동적 import 라 번들 조각도 내려받지 않는다). 앱은 그대로 돈다
import type { RootOptions } from "react-dom/client";

type SentryModule = typeof import("@sentry/react");
type Env = { VITE_SENTRY_DSN?: string; MODE?: string };

/** 로그인 왕복 뒤 주소에 남는 토큰 이름. 구글 연결에서 Supabase 가 hash(#access_token=…) 나 query(?code=…) 로 돌려준다 */
const TOKEN_PARAMS = ["access_token", "refresh_token", "provider_token", "provider_refresh_token", "code", "token_hash"];
const TOKEN_RE = new RegExp(`([?#&])(${TOKEN_PARAMS.join("|")})=[^&#\\s]*`, "g");

/** 주소(또는 주소가 든 글)의 query·hash 에서 토큰 값을 [Filtered] 로 바꾼다 */
export function scrubUrl(s: string): string {
  return s.replace(TOKEN_RE, "$1$2=[Filtered]");
}

const scrubField = (v: unknown): unknown => (typeof v === "string" ? scrubUrl(v) : v);

type Crumb = { message?: string; data?: Record<string, unknown> };

function scrubCrumb<T>(b: T): T {
  const c = b as Crumb | null;
  if (!c) return b;
  if (typeof c.message === "string") c.message = scrubUrl(c.message);
  if (c.data) for (const k of ["url", "from", "to"]) if (k in c.data) c.data[k] = scrubField(c.data[k]);
  return b;
}

type Ev = {
  request?: { url?: string; query_string?: unknown };
  breadcrumbs?: Crumb[];
};

/** Sentry 로 가기 직전 이벤트에서 주소 토큰을 지운다(request.url·query_string·breadcrumb). */
export function scrubEvent<T>(event: T): T {
  const e = event as Ev;
  if (e.request) {
    if (typeof e.request.url === "string") e.request.url = scrubUrl(e.request.url);
    const qs = e.request.query_string;
    if (typeof qs === "string") e.request.query_string = scrubUrl("?" + qs).slice(1);
    else if (Array.isArray(qs)) {
      e.request.query_string = qs.map((kv) =>
        Array.isArray(kv) && TOKEN_PARAMS.includes(String(kv[0])) ? [kv[0], "[Filtered]"] : kv
      );
    } else if (qs && typeof qs === "object") {
      const o = qs as Record<string, unknown>;
      for (const k of Object.keys(o)) if (TOKEN_PARAMS.includes(k)) o[k] = "[Filtered]";
    }
  }
  if (Array.isArray(e.breadcrumbs)) e.breadcrumbs.forEach(scrubCrumb);
  return event;
}

/**
 * main.tsx 가 부른다. Sentry 를 켜다 실패해도(SDK 조각 내려받기 실패, init 오류) 앱은 시작해야 하므로
 * 던지지 않고 null 을 돌려준다
 */
export async function startSentry(
  env: Env,
  load: (env: Env) => Promise<SentryModule | null> = initSentry,
): Promise<SentryModule | null> {
  try {
    return await load(env);
  } catch (e) {
    console.warn("Sentry 를 켜지 못했어요. 앱은 그대로 시작해요", e);
    return null;
  }
}

export async function initSentry(env: Env): Promise<SentryModule | null> {
  const dsn = env.VITE_SENTRY_DSN?.trim();
  if (!dsn) return null;
  const Sentry = await import("@sentry/react");
  Sentry.init({
    dsn,
    environment: env.MODE,
    // 사용자 정보·쿠키·요청 본문(물어보기 질문)은 보내지 않는다. SDK 11 은 sendDefaultPii 대신 dataCollection 을 쓴다
    dataCollection: { userInfo: false, cookies: false, httpBodies: [] },
    // 구글 연결 뒤 주소에 남는 토큰(#access_token, ?code)은 오류 이벤트·이동 기록에 실려 가지 않게 지운다
    beforeSend: (event) => scrubEvent(event),
    beforeBreadcrumb: (breadcrumb) => scrubCrumb(breadcrumb),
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
