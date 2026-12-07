// 고시표 API 를 제품 페이지에 가지 않고(다른 올리브영 페이지에서) 부를 수 있는지 한 번 확인한다.
//   node scripts/collect/oy_probe.mjs A000000137180
import { bgPage } from '/Users/chaemin/.claude/skills/coupang-product/bin/bgchrome.mjs';
import os from 'node:os';

const PROFILE = os.homedir() + '/.claude/skills/oliveyoung-product/.profile';
const { page, done } = await bgPage({ port: 9335, profile: PROFILE });
let code = 0;
try {
  await page.goto('https://www.oliveyoung.co.kr/store/display/getMCategoryList.do?dispCatNo=100000100010016', { waitUntil: 'domcontentloaded', timeout: 60000 });
  await new Promise((r) => setTimeout(r, 4000));
  const r = await page.evaluate(async (g) => {
    const res = await fetch('/goods/api/v1/article', {
      method: 'POST',
      headers: { Accept: 'application/json', 'Content-Type': 'application/json' },
      body: JSON.stringify({ goodsNumber: g, liquorFlag: false, goodsOptionInfoList: [{ standardCode: '0', optionName: '' }] }),
    });
    const text = await res.text();
    return { status: res.status, head: text.slice(0, 600) };
  }, process.argv[2]);
  console.log(JSON.stringify(r, null, 1));
} catch (e) {
  console.error(e.message);
  code = 1;
}
await done(code);
