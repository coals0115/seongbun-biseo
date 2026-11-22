import { beforeEach, describe, expect, it, vi } from "vitest";

const { init, reactErrorHandler } = vi.hoisted(() => ({
  init: vi.fn(),
  reactErrorHandler: vi.fn(() => () => {}),
}));
vi.mock("@sentry/react", () => ({ init, reactErrorHandler }));

const { initSentry, rootErrorOptions, scrubEvent, scrubUrl, sendTestEvent, startSentry } = await import("./sentry");

beforeEach(() => {
  init.mockClear();
  reactErrorHandler.mockClear();
});

describe("initSentry", () => {
  it("VITE_SENTRY_DSN 이 없으면 init 을 부르지 않고 null", async () => {
    expect(await initSentry({ MODE: "production" })).toBeNull();
    expect(await initSentry({ VITE_SENTRY_DSN: "", MODE: "production" })).toBeNull();
    expect(await initSentry({ VITE_SENTRY_DSN: "   ", MODE: "production" })).toBeNull();
    expect(init).not.toHaveBeenCalled();
  });

  it("DSN 이 있으면 init 을 한 번, 사용자 정보·쿠키·요청 본문은 보내지 않는다", async () => {
    const dsn = "https://public@o0.ingest.sentry.io/0";
    const sentry = await initSentry({ VITE_SENTRY_DSN: dsn, MODE: "production" });
    expect(sentry).not.toBeNull();
    expect(init).toHaveBeenCalledTimes(1);
    expect(init.mock.calls[0][0]).toMatchObject({
      dsn,
      environment: "production",
      dataCollection: { userInfo: false, cookies: false, httpBodies: [] },
    });
  });
});

describe("rootErrorOptions", () => {
  it("Sentry 가 없으면 createRoot 옵션을 비운다(React 기본 오류 처리)", () => {
    expect(rootErrorOptions(null)).toEqual({});
  });

  it("Sentry 가 있으면 React 19 오류 훅 세 개를 Sentry 로 보낸다", async () => {
    const sentry = await initSentry({ VITE_SENTRY_DSN: "https://public@o0.ingest.sentry.io/0", MODE: "production" });
    const opts = rootErrorOptions(sentry);
    expect(Object.keys(opts).sort()).toEqual(["onCaughtError", "onRecoverableError", "onUncaughtError"]);
    expect(reactErrorHandler).toHaveBeenCalledTimes(3);
  });
});

describe("sendTestEvent", () => {
  it("주소에 ?sentry-test=1 이 있고 Sentry 가 켜졌을 때만 시험 메시지를 한 번 보낸다", async () => {
    const captureMessage = vi.fn();
    const sentry = { captureMessage } as unknown as Parameters<typeof sendTestEvent>[0];
    expect(sendTestEvent(null, "?sentry-test=1")).toBe(false);
    expect(sendTestEvent(sentry, "")).toBe(false);
    expect(sendTestEvent(sentry, "?q=sentry-test")).toBe(false);
    expect(captureMessage).not.toHaveBeenCalled();
    expect(sendTestEvent(sentry, "?sentry-test=1")).toBe(true);
    expect(captureMessage).toHaveBeenCalledTimes(1);
  });
});

describe("startSentry", () => {
  it("Sentry 를 켜다 실패해도(조각 내려받기 실패 등) 던지지 않고 null 이라 앱이 시작한다", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const failing = vi.fn(async () => {
      throw new TypeError("Failed to fetch dynamically imported module");
    });
    expect(await startSentry({ VITE_SENTRY_DSN: "https://public@o0.ingest.sentry.io/0" }, failing)).toBeNull();
    expect(failing).toHaveBeenCalledTimes(1);
    expect(warn).toHaveBeenCalled();
    warn.mockRestore();
  });

  it("init 이 되면 그 모듈을 돌려준다", async () => {
    const sentry = await startSentry({ VITE_SENTRY_DSN: "https://public@o0.ingest.sentry.io/0", MODE: "production" });
    expect(sentry).not.toBeNull();
  });
});

describe("scrubUrl·scrubEvent", () => {
  it("주소의 hash·query 에 든 access_token·refresh_token·code 를 가린다", () => {
    const u = "https://app.test/shelf?code=abc123&x=1#access_token=eyJ.a.b&expires_in=3600&refresh_token=r1&type=bearer";
    const out = scrubUrl(u);
    expect(out).not.toMatch(/abc123|eyJ\.a\.b|r1&/);
    expect(out).toContain("x=1");
    expect(out).toContain("expires_in=3600");
    expect(out).toContain("access_token=[Filtered]");
    expect(scrubUrl("/criteria?code=zz")).toBe("/criteria?code=[Filtered]");
    expect(scrubUrl("https://app.test/")).toBe("https://app.test/");
  });

  it("init 의 beforeSend·beforeBreadcrumb 가 event.request.url 과 breadcrumb 주소를 가린다", async () => {
    await initSentry({ VITE_SENTRY_DSN: "https://public@o0.ingest.sentry.io/0", MODE: "production" });
    const opts = init.mock.calls[0][0] as {
      beforeSend: (e: unknown) => unknown;
      beforeBreadcrumb: (b: unknown) => unknown;
    };
    const ev = opts.beforeSend({
      request: { url: "https://app.test/#access_token=SECRET", query_string: "code=SECRET2" },
      breadcrumbs: [{ category: "navigation", data: { from: "/?code=S3", to: "/shelf#refresh_token=S4" } }],
    }) as { request: { url: string; query_string: string }; breadcrumbs: { data: { from: string; to: string } }[] };
    expect(JSON.stringify(ev)).not.toMatch(/SECRET|S3|S4/);
    const bc = opts.beforeBreadcrumb({
      category: "fetch",
      message: "GET https://x.supabase.co/auth/v1/callback?code=S5",
      data: { url: "https://x.supabase.co/auth/v1/callback?code=S5" },
    });
    expect(JSON.stringify(bc)).not.toMatch(/S5/);
    expect(scrubEvent({})).toEqual({});
  });
});
