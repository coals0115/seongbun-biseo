import { defineConfig } from "@playwright/test";

// 설치된 Chrome 을 쓴다(Playwright 브라우저 내려받기가 멈춘 적이 있다). 창 없이(headless) 돌린다.
// 함수 서버(supabase functions serve chat)와 로컬 Supabase 스택은 미리 띄워 둔다. vite 는 여기서 띄운다.
export default defineConfig({
  testDir: "./e2e",
  timeout: 60_000,
  expect: { timeout: 15_000 },
  fullyParallel: false,
  workers: 1,
  reporter: [["list"]],
  use: {
    baseURL: "http://127.0.0.1:5173",
    channel: "chrome",
    headless: true,
    viewport: { width: 420, height: 860 },
    trace: "retain-on-failure",
  },
  webServer: {
    command: "npm run dev -- --host 127.0.0.1 --port 5173 --strictPort",
    url: "http://127.0.0.1:5173",
    reuseExistingServer: true,
    timeout: 60_000,
  },
});
