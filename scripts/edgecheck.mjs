// 사용: node scripts/edgecheck.mjs <주소, 예 https://seongbun-biseo.vercel.app 또는 http://localhost:5199>
// 화면마다: 배경이 있는 카드 안에서, 카드 왼쪽·오른쪽 안쪽 여백(padding)보다 바깥으로 삐져나와 카드 끝에 붙은 내용 요소를 찾는다
import { chromium } from '/Users/chaemin/.insane-search/node/node_modules/patchright/index.mjs';
const base = process.argv[2];
const routes = ['/', '/search', '/search?q=%ED%81%AC%EB%A6%BC', '/concern/acne', '/concern/dry', '/care/whitehead', '/ing/%EB%82%98%EC%9D%B4%EC%95%84%EC%8B%A0%EC%95%84%EB%A7%88%EC%9D%B4%EB%93%9C', '/ing/%ED%96%A5%EB%A3%8C', '/check', '/shelf', '/me', '/privacy', '/welcome', '/start'];
const b = await chromium.launch({ headless: true, channel: 'chrome' });
const ctx = await b.newContext({ viewport: { width: 390, height: 844 } });
await ctx.addInitScript(() => { try { localStorage.setItem('seongbun.welcomed', '1'); } catch {} });
const p = await ctx.newPage();
// 제품 화면 하나도 본다
await p.goto(base + '/search?q=' + encodeURIComponent('크림'), { waitUntil: 'networkidle' });
await p.waitForTimeout(2500);
const prod = await p.evaluate(() => [...document.querySelectorAll('a[href*="/product/"], button')].map((e) => e.getAttribute('href')).find((h) => h && h.includes('/product/')));
if (prod) routes.push(prod);
for (const r of routes) {
  await p.goto(base + r, { waitUntil: 'networkidle' });
  await p.waitForTimeout(2000);
  const bad = await p.evaluate(() => {
    const out = [];
    const isCard = (el) => { const cs = getComputedStyle(el); return cs.backgroundColor !== 'rgba(0, 0, 0, 0)' && parseFloat(cs.paddingLeft) >= 12 && el.getBoundingClientRect().width < innerWidth && el.getBoundingClientRect().width > 200; };
    for (const card of document.querySelectorAll('main *')) {
      if (!isCard(card)) continue;
      const cr = card.getBoundingClientRect(); const cs = getComputedStyle(card);
      const pl = parseFloat(cs.paddingLeft), pr = parseFloat(cs.paddingRight);
      for (const el of card.querySelectorAll('*')) {
        const er = el.getBoundingClientRect();
        if (er.width < 20 || er.height < 14) continue;
        const ecs = getComputedStyle(el);
        const hasBox = ecs.backgroundColor !== 'rgba(0, 0, 0, 0)' || el.children.length === 0;
        if (!hasBox) continue;
        if (er.right < cr.left || er.left > cr.right) continue;
        // 카드 왼쪽 끝 + 여백의 절반보다 왼쪽에서 시작하면 붙은 것(꽉 채운 사진·구분선은 제외: 카드 폭 전체를 덮는 것)
        const full = er.width >= cr.width - 2;
        if (!full && er.left > cr.left - 1 && er.left < cr.left + pl / 2) out.push(['왼쪽', card.className, el.className || el.tagName, Math.round(er.left - cr.left), (el.textContent || '').trim().slice(0, 20)]);
        if (!full && er.right < cr.right + 1 && er.right > cr.right - pr / 2 && er.left > cr.left + pl) out.push(['오른쪽', card.className, el.className || el.tagName, Math.round(cr.right - er.right), (el.textContent || '').trim().slice(0, 20)]);
      }
    }
    const seen = new Set();
    return out.filter((x) => { const k = x.slice(0, 3).join('|'); if (seen.has(k)) return false; seen.add(k); return true; }).slice(0, 12);
  });
  console.log(r.slice(0, 40), bad.length ? JSON.stringify(bad) : '문제 없음');
}
await b.close();
