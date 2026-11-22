// 창 없는 Chrome으로 화면을 찍는다.
// 사용: node tools/shot.mjs <출력 폴더> <이름=주소[@너비x높이][!full]> ...
//   !full 을 붙이면 폰 틀의 높이 제한을 풀고 화면 전체를 찍는다(옛 프로토타입용)
import { bgPage } from '/Users/chaemin/.claude/skills/coupang-product/bin/bgchrome.mjs';
import fs from 'node:fs';
import os from 'node:os';
const [outDir, ...jobs] = process.argv.slice(2);
fs.mkdirSync(outDir, { recursive: true });
const t0 = Date.now();
const { page, done } = await bgPage({ port: 9341, profile: os.homedir() + '/IdealProjects/seongbun-biseo/.chrome-profile' });
let code = 0;
// DARK=1 이면 어두운 화면으로 찍는다
await page.emulateMedia({ colorScheme: process.env.DARK ? 'dark' : 'light' });
try {
  for (const job of jobs) {
    const full = job.endsWith('!full');
    const j = full ? job.slice(0, -5) : job;
    const eq = j.indexOf('=');
    const name = j.slice(0, eq);
    let url = j.slice(eq + 1), w = 390, h = 844;
    const m = url.match(/@(\d+)x(\d+)$/);
    if (m) { w = +m[1]; h = +m[2]; url = url.slice(0, m.index); }
    await page.setViewportSize({ width: w, height: h });
    await page.goto('about:blank');
    await page.goto(url, { waitUntil: 'load', timeout: 30000 });
    await page.waitForTimeout(700);
    // EVAL=<스크립트> 를 주면 찍기 전에 페이지에서 실행한다(주소로 못 여는 화면용)
    if (process.env.EVAL) { await page.evaluate(process.env.EVAL); await page.waitForTimeout(500); }
    if (full) await page.addStyleTag({ content: '.phone{height:auto!important;min-height:0!important}.screen{overflow:visible!important}.vswitch{display:none!important}' });
    await page.waitForTimeout(200);
    // EACH=<선택자> 를 주면 그 요소마다 따로 찍는다(이름-1.png, 이름-2.png …)
    if (process.env.EACH) {
      const els = await page.locator(process.env.EACH).all();
      for (let i = 0; i < els.length; i++) await els[i].screenshot({ path: `${outDir}/${name}-${i + 1}.png` });
    } else await page.screenshot({ path: `${outDir}/${name}.png`, fullPage: true });
    console.log('shot', name, ((Date.now() - t0) / 1000).toFixed(1) + 's');
  }
} catch (e) { console.error(e.message); code = 1; }
await done(code);
