// 올리브영 상품 여러 개의 고시표(전성분)·현재가를 받는다. oliveyoung-product 스킬의 lib.mjs(창 없는 Chrome, 포트 9335)를 쓴다.
//   node scripts/eval/lib/oy_collect.mjs <goodsNo...>   → 한 줄에 JSON 하나
// 스킬 문서대로 탭 하나에서 순차로 돌고 상품 사이를 쉰다. 429 를 받으면 재시도하지 않고 멈춘다(재시도하면 제한이 늘어난다)
import { main, goto, goodsUrl, api } from '/Users/chaemin/.claude/skills/oliveyoung-product/bin/lib.mjs';

const GAP_MS = 1500;
const goods = process.argv.slice(2);

await main(async (p) => {
  for (const [i, g] of goods.entries()) {
    if (i) await p.waitForTimeout(GAP_MS);
    try {
      await goto(p, goodsUrl(g));
      const page = await p.evaluate(() => {
        const t = document.body.innerText;
        const sale = t.match(/\d+%\s*([\d,]+)원/);
        const any = t.match(/\n([\d,]+)원\n/);
        const title = document.title.replace(/ \| 올리브영$/, '');
        // 상품 영역은 「브랜드」 줄 바로 다음에 상품명 줄이 온다
        const lines = t.split('\n').map((x) => x.trim());
        const at = lines.indexOf(title);
        return { title, brand: at > 0 ? lines[at - 1] : null, price: (sale || any || [])[1] || null };
      });
      const d = await api(p, '/goods/api/v1/article', { goodsNumber: g, liquorFlag: false, goodsOptionInfoList: [{ standardCode: '0', optionName: '' }] });
      const items = (d?.articleInfoList || []).flatMap((a) => (a.items || []).map((it) => ({ title: it.title, content: String(it.content || '') })));
      console.log(JSON.stringify({ goodsNo: g, status: 'ok', title: page.title, brand: page.brand, price: page.price ? Number(page.price.replace(/,/g, '')) : null, items }));
    } catch (e) {
      const m = String(e.message);
      const status = /HTTP 429/.test(m) ? 429 : 'error';
      console.log(JSON.stringify({ goodsNo: g, status, error: m }));
      if (status === 429) break;
    }
  }
});
