// 띄워 둔 화면(기본 http://localhost:5199)에 scripts/eval/tone-cases.json 의 대화를 실제로 물어보고 채점한다.
// 실행: node web/e2e/tone-eval.mjs
import { readFileSync, writeFileSync } from "node:fs";
import { chromium } from "@playwright/test";

const BASE = process.env.TONE_URL ?? "http://localhost:5199";
const cases = JSON.parse(readFileSync(new URL("../../scripts/eval/tone-cases.json", import.meta.url), "utf8"));
const started = Date.now();
const browser = await chromium.launch();

async function runConversation(turns, n) {
  const context = await browser.newContext({ viewport: { width: 430, height: 900 } });
  await context.addInitScript(() => localStorage.setItem("seongbun.welcomed", "1"));
  const page = await context.newPage();
  let trace = [];
  page.on("response", async (res) => {
    if (!res.url().includes("/functions/v1/chat")) return;
    const body = await res.body().then((b) => b.toString("utf8")).catch(() => "");
    for (const line of body.split("\n")) {
      if (line.startsWith("data: {") && line.includes("data-tone")) trace = JSON.parse(line.slice(6)).data.data.trace ?? [];
    }
  });
  await page.goto(BASE);
  await page.getByLabel("질문").waitFor();
  const out = [];
  for (const t of turns) {
    trace = [];
    const before = await page.locator(".answer").count();
    await page.getByLabel("질문").fill(t.q);
    await page.getByRole("button", { name: "보내기" }).click();
    const at = Date.now();
    await page.waitForFunction((k) => document.querySelectorAll(".answer").length > k, before, { timeout: 90000 }).catch(() => {});
    await page.waitForFunction(() => !document.querySelector(".composer button[disabled]"), null, { timeout: 90000 }).catch(() => {});
    await page.waitForTimeout(300);
    const answer = page.locator(".answer").last();
    const text = (await answer.locator(".msg.bot").first().innerText().catch(() => "")).trim();
    const options = await answer.locator('[aria-label="답 고르기"] button').count();
    const card = (await answer.locator(".tone-card").count()) > 0;
    const fails = [];
    if (t.ask && !options) fails.push("되묻지 않음");
    if (t.card === true && !card) fails.push("근거 칸 없음");
    if (t.card === false && card) fails.push("근거 칸이 또 붙음");
    for (const re of t.all ?? []) if (!new RegExp(re).test(text)) fails.push(`없음 /${re}/`);
    for (const re of t.none ?? []) if (new RegExp(re).test(text)) fails.push(`있으면 안 됨 /${re}/`);
    out.push({ conv: n + 1, q: t.q, ref: t.ref, text, fails, trace, sec: (Date.now() - at) / 1000 });
  }
  await context.close();
  return { n, out };
}

const results = await Promise.all(cases.map(runConversation));
await browser.close();
// 모델 채점(web/e2e/tone-judge.mjs)이 읽는 결과 파일
if (process.env.TONE_OUT) writeFileSync(process.env.TONE_OUT, JSON.stringify(results.flatMap((r) => r.out), null, 1));
let pass = 0, total = 0, secs = 0;
for (const { n, out } of results) {
  console.log(`\n=== 대화 ${n + 1}`);
  for (const r of out) {
    total++;
    secs += r.sec;
    if (!r.fails.length) pass++;
    console.log(`\n> ${r.q}  (${r.sec.toFixed(1)}s) ${r.fails.length ? "✗ " + r.fails.join(", ") : "✓"}\n${r.text}`);
    if (r.fails.length || r.text.includes("찾지 못했어요. 성분")) for (const x of r.trace) console.log("    · " + (/[가-힣]/.test(x) ? x : Buffer.from(x, "latin1").toString("utf8")));
  }
}
console.log(`\n통과 ${pass}/${total}, 답 평균 ${(secs / total).toFixed(1)}s, 전체 ${((Date.now() - started) / 1000).toFixed(0)}s`);
