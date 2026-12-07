// 고시표를 받는 다른 경로가 있는지, 제한이 어디서 걸리는지(응답 머리말) 본다.
//   node scripts/collect/oy_probe2.mjs A000000137180
import { bgPage } from '/Users/chaemin/.claude/skills/coupang-product/bin/bgchrome.mjs';
import os from 'node:os';
const PROFILE = os.homedir() + '/.claude/skills/oliveyoung-product/.profile';
const { page, done } = await bgPage({ port: 9335, profile: PROFILE });
const g = process.argv[2];
let code = 0;
try {
  await page.goto('https://www.oliveyoung.co.kr/store/main/main.do', { waitUntil: 'domcontentloaded', timeout: 60000 });
  await new Promise((r) => setTimeout(r, 4000));
  const r = await page.evaluate(async (g) => {
    const out = {};
    const hdr = (res) => Object.fromEntries([...res.headers.entries()]);
    const a = await fetch('/goods/api/v1/article', { method: 'POST', headers: { Accept: 'application/json', 'Content-Type': 'application/json' },
      body: JSON.stringify({ goodsNumber: g, liquorFlag: false, goodsOptionInfoList: [{ standardCode: '0', optionName: '' }] }) });
    out.article = { status: a.status, headers: hdr(a), len: (await a.text()).length };
    const h = await fetch('/store/goods/getGoodsDetail.do?goodsNo=' + g, { headers: { Accept: 'text/html' } });
    const html = await h.text();
    const ix = html.indexOf('정제수');
    out.page = { status: h.status, len: html.length, has전성분: html.includes('모든 성분'), ix, near: ix >= 0 ? html.slice(Math.max(0, ix - 200), ix + 200) : null,
      next: html.includes('__NEXT_DATA__'), rsc: html.includes('self.__next_f'), apis: [...new Set(html.match(/\/goods\/api\/v\d\/[a-zA-Z\/-]+/g) || [])] };
    return out;
  }, g);
  console.log(JSON.stringify(r, null, 1));
  // 제품 화면이 싣는 스크립트에서 API 경로를 모은다
  const reqs = new Set();
  page.on('request', (q) => { const u = q.url(); if (/\/api\//.test(u)) reqs.add(q.method() + ' ' + u.replace(/\?.*/, '')); });
  await page.goto('https://www.oliveyoung.co.kr/store/goods/getGoodsDetail.do?goodsNo=' + g, { waitUntil: 'domcontentloaded', timeout: 60000 });
  await new Promise((r) => setTimeout(r, 6000));
  console.log([...reqs].join('\n'));
} catch (e) { console.error(e.message); code = 1; }
await done(code);
