// 주 경로를 실제로 눌러 가며 화면을 찍는다(입력 → 결과 과정 확인용).
// 사용: node tools/walk.mjs <출력 폴더> [dark]
import { bgPage } from '/Users/chaemin/.claude/skills/coupang-product/bin/bgchrome.mjs';
import fs from 'node:fs';
import os from 'node:os';
const [outDir, mode] = process.argv.slice(2);
fs.mkdirSync(outDir, { recursive: true });
const URL0 = 'file:///Users/chaemin/IdealProjects/seongbun-biseo/prototype/index.html';
const t0 = Date.now();
const { page, done } = await bgPage({ port: 9341, profile: os.homedir() + '/IdealProjects/seongbun-biseo/.chrome-profile' });
await page.emulateMedia({ colorScheme: mode === 'dark' ? 'dark' : 'light' });
const errors = [];
page.on('pageerror', e => errors.push(e.message));
page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
let n = 0;
// tall=true 면 화면 전체 내용을 한 장에 담는다
async function snap(name, tall) {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.waitForTimeout(450);
  const f = `${outDir}/${String(++n).padStart(2, '0')}-${name}.png`;
  if (tall) {
    // 폰 높이에서 내용 길이를 재고, 그만큼 창을 늘려 한 장에 담는다
    const h = await page.evaluate(() => { const s = document.getElementById('screen'); s.scrollTop = 0; return Math.min(6000, s.offsetTop + s.scrollHeight + 70); });
    await page.setViewportSize({ width: 390, height: Math.max(844, h) });
    await page.waitForTimeout(300);
  }
  await page.screenshot({ path: f });
  await page.setViewportSize({ width: 390, height: 844 });
  console.log('snap', f.split('/').pop(), ((Date.now() - t0) / 1000).toFixed(1) + 's');
}
const tap = async (sel, opt) => { await page.locator(sel).first().click(opt); await page.waitForTimeout(250); };
const tapText = async (t, scope = '#phone') => { await page.locator(`${scope} button`, { hasText: t }).first().click(); await page.waitForTimeout(250); };
const run = async js => { await page.addScriptTag({ content: js }); await page.waitForTimeout(300); };
let code = 0;
try {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('about:blank'); await page.goto(URL0, { waitUntil: 'load' });
  // ── 처음 쓰는 사람 ──
  await snap('first-home');
  await tap('#tabs [data-tab="shelf"]');
  await snap('first-shelf-empty', true);
  await tapText('여드름·트러블'); await tapText('자국·톤');
  await tapText('갈색 자국');
  await tapText('향이 들어간 건 피하고 싶어요');
  await snap('first-shelf-picked', true);
  await tapText('제품 담기');
  await snap('add-sheet');
  await page.locator('.sheet input').fill('레티놀'); await page.waitForTimeout(300);
  await page.evaluate(() => document.querySelector('.sheet .addone').click()); await page.waitForTimeout(250);
  await page.locator('.sheet input').fill('비타민'); await page.waitForTimeout(300);
  await page.evaluate(() => document.querySelector('.sheet .addone').click()); await page.waitForTimeout(250);
  await page.locator('.sheet input').fill('바하'); await page.waitForTimeout(300);
  await page.evaluate(() => document.querySelector('.sheet .addone').click()); await page.waitForTimeout(250);
  await page.locator('.sheet input').fill('선크림'); await page.waitForTimeout(300);
  await page.evaluate(() => document.querySelector('.sheet .addone').click()); await page.waitForTimeout(250);
  await snap('add-sheet-added');
  await tap('.sfoot .save');
  await snap('shelf-result-top');
  await snap('shelf-result', true);
  await tapText('저녁');
  await snap('shelf-result-pm', true);
  // 빠진 성분 칩 → 그 성분 든 제품
  const fillBtn = page.locator('.fill button').first();
  if (await fillBtn.count()) { await fillBtn.click(); await page.waitForTimeout(300); await snap('search-from-chip', true); }
  // 제품 화면: 제외 판정이 나는 것(아이오페 비타민C 25%)
  await run("go({v:'prod',k:Object.keys(P).find(k=>P[k].no==='A000000254719')})");
  await snap('prod-out-top');
  await snap('prod-out', true);
  await page.locator('.inci button.out').first().click(); await page.waitForTimeout(350);
  await snap('ing-sheet');
  await tap('.sheet .close');
  await tapText('이 결과를 어떻게 찾았나'); await snap('how-sheet'); await tap('.sheet .close');
  await tap('#ask'); await snap('ask-sheet');
  await page.locator('.sugg button').nth(2).click(); await page.waitForTimeout(1100); await snap('ask-answer');
  await tap('.sheet .close');
  // ── 상태를 저장한 사람 ──
  await run('setVer(3)');
  await snap('saved-home', true);
  await tap('#tabs [data-tab="search"]'); await snap('search-empty');
  await page.locator('.search input').fill('나이아신'); await page.keyboard.press('Enter'); await page.waitForTimeout(300);
  await snap('search-results-top');
  await page.locator('.tcard').first().click(); await page.waitForTimeout(300);
  await snap('topic-nia', true);
  await tap('#tabs [data-tab="crit"]'); await snap('crit', true);
  await page.locator('.sw[role="switch"]').first().click(); await page.waitForTimeout(300); await snap('crit-toast');
  await page.locator('.sw[role="switch"]').first().click();
  await run("go({v:'care',g:'trouble',k:'popped'})"); await snap('care-popped', true);
  await run("go({v:'trouble',g:'tone'})"); await snap('tone-states');
  await tap('#tabs [data-tab="shelf"]'); await run("RT='pm';render()"); await snap('saved-shelf-pm', true);
  // 넓은 화면 + 데모 메뉴
  await page.setViewportSize({ width: 1280, height: 800 }); await tap('#tabs [data-tab="home"]');
  await page.locator('#devbtn').click(); await page.waitForTimeout(300);
  await page.screenshot({ path: `${outDir}/${String(++n).padStart(2, '0')}-desktop-devmenu.png` });
} catch (e) { console.error('FAIL', e.message.slice(0, 1500)); code = 1; }
console.log(errors.length ? 'console errors:\n' + errors.join('\n') : 'console errors: 0');
console.log('elapsed', ((Date.now() - t0) / 1000).toFixed(1) + 's');
await done(code);
