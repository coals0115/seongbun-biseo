import { beforeEach, describe, expect, it, vi } from "vitest";

const { init, reactErrorHandler } = vi.hoisted(() => ({
  init: vi.fn(),
  reactErrorHandler: vi.fn(() => () => {}),
}));
vi.mock("@sentry/react", () => ({ init, reactErrorHandler }));

const { initSentry, rootErrorOptions, sendTestEvent } = await import("./sentry");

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
