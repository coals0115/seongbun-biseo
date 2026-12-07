// 올리브영 카테고리 전체를 받아 제품 목록(list.jsonl)과 고시표(detail.jsonl)를 만든다. 이어받기 된다.
//   node oy_bulk.mjs cats <out.json>                    카테고리 코드·이름 목록
//   node oy_bulk.mjs list <outDir> <코드:이름> [...]      카테고리별 제품 목록 → <outDir>/list.jsonl
//   node oy_bulk.mjs detail <outDir> [간격ms=2000] [from] [to]   list.jsonl 의 제품마다 고시표 → <outDir>/detail.jsonl
// 고시표 API 는 요청 제한이 있다(동시 20개에 429, 그 뒤 30분 넘게 막힘). 한 번에 하나씩, 429 가 오면 35분 쉰다.
import { bgPage } from '/Users/chaemin/.claude/skills/coupang-product/bin/bgchrome.mjs';
import fs from 'node:fs';
import os from 'node:os';

const PROFILE = os.homedir() + '/.claude/skills/oliveyoung-product/.profile';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const t0 = Date.now();
const elapsed = () => `${((Date.now() - t0) / 60000).toFixed(1)}분`;

async function goto(p, url) {
  await p.goto(url, { waitUntil: 'domcontentloaded', timeout: 60000 });
  for (let i = 0; i < 40; i++) {
    const t = await p.title().catch(() => '기다');
    if (!/기다/.test(t)) {
      await sleep(3000); // 첫 화면이 한 번 더 옮겨 가는 일이 있어 자리 잡을 때까지 기다린다
      return;
    }
    await sleep(800);
  }
  throw new Error('Cloudflare 통과 실패');
}

/** 페이지 안에서 함수를 돌린다. 페이지가 옮겨 가서 끊기면 잠깐 쉬고 다시 한다 */
async function inPage(p, fn, arg) {
  for (let i = 0;; i++) {
    try {
      return await p.evaluate(fn, arg);
    } catch (e) {
      if (i >= 4) throw e;
      await sleep(3000);
    }
  }
}

const readJsonl = (f) => fs.existsSync(f) ? fs.readFileSync(f, 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l)) : [];

async function cats(p, out) {
  await goto(p, 'https://www.oliveyoung.co.kr/store/display/getMCategoryList.do?dispCatNo=10000010001');
  await sleep(2500);
  const rows = await p.evaluate(() => {
    const out = [...document.querySelectorAll('[data-ref-dispcatno]')].map((e) => [e.getAttribute('data-ref-dispcatno'), (e.innerText || e.textContent || '').trim().replace(/\s+/g, ' ').slice(0, 40)]);
    for (const a of document.querySelectorAll('a[href*="dispCatNo="]')) {
      out.push([a.href.match(/dispCatNo=(\d+)/)?.[1], (a.innerText || a.textContent || '').trim().replace(/\s+/g, ' ').slice(0, 40)]);
    }
    return out;
  });
  const m = new Map();
  for (const [c, n] of rows) if (c && n && !m.has(c)) m.set(c, n);
  fs.writeFileSync(out, JSON.stringify([...m], null, 1));
  console.log(`카테고리 ${m.size}개 → ${out}`);
}

async function list(p, dir, specs) {
  fs.mkdirSync(dir, { recursive: true });
  const f = `${dir}/list.jsonl`;
  const seen = new Set(readJsonl(f).map((x) => x.no));
  // 페이지를 옮겨 다니면 한 쪽에 1분씩 걸린다(뒤에 있는 탭이라 스크립트가 느리다). 한 번 연 페이지 안에서 목록 HTML 만 받아 읽는다
  await goto(p, 'https://www.oliveyoung.co.kr/store/display/getMCategoryList.do?dispCatNo=100000100010016');
  for (const spec of specs) {
    const [code, catName] = spec.split(':');
    let added = 0, total = '';
    for (let pg = 1; pg <= 300; pg++) {
      const u = `/store/display/getMCategoryList.do?dispCatNo=${code}&fltDispCatNo=&prdSort=01&pageIdx=${pg}&rowsPerPage=48`;
      const res = await inPage(p, async (u) => {
        const r = await fetch(u, { headers: { Accept: 'text/html' } });
        if (!r.ok) return { status: r.status, t: '', rows: [] };
        const doc = new DOMParser().parseFromString(await r.text(), 'text/html');
        const t = ((doc.body.textContent || '').match(/총\s*([\d,]+)\s*개/) || [])[1] || '';
        const rows = [];
        for (const li of doc.querySelectorAll('.prd_info')) {
          const a = li.querySelector('a[href*="goodsNo="]');
          if (!a) continue;
          const no = (a.getAttribute('href') || '').match(/goodsNo=([A-Z]\d+)/)?.[1];
          if (!no) continue;
          const tx = (s) => (li.querySelector(s)?.textContent || '').trim();
          const img = li.querySelector('img');
          rows.push({
            no, brand: tx('.tx_brand'), name: tx('.tx_name'),
            price: +tx('.tx_cur .tx_num').replace(/\D/g, '') || null,
            org: +tx('.tx_org .tx_num').replace(/\D/g, '') || null,
            img: img ? (img.getAttribute('data-original') || img.getAttribute('src') || '') : '',
          });
        }
        return { status: 200, t, rows };
      }, u);
      if (res.status !== 200) {
        // 429 에 바로 다시 치면 제한이 길어진다. 35분 쉰다
        console.log(`[${elapsed()}] ${catName} ${pg}쪽 HTTP ${res.status} — 35분 쉬고 다시`);
        await sleep(35 * 60 * 1000);
        await goto(p, 'https://www.oliveyoung.co.kr/store/display/getMCategoryList.do?dispCatNo=100000100010016').catch(() => {});
        pg--;
        continue;
      }
      await sleep(3500 + Math.random() * 1000); // 0.7초 간격은 4쪽 만에 429 가 났다(2026-12-07)
      if (pg === 1) total = res.t;
      let fresh = 0;
      for (const r of res.rows) {
        if (seen.has(r.no)) continue;
        seen.add(r.no);
        fs.appendFileSync(f, JSON.stringify({ ...r, catCode: code, catName, rank: seen.size }) + '\n');
        fresh++;
      }
      added += fresh;
      if (!res.rows.length) break;
      if (res.rows.length < 48) break;
    }
    console.log(`[${elapsed()}] ${catName}(${code}) 총 ${total} 새로 ${added} 누적 ${seen.size}`);
  }
}

// 봇 확인(Cloudflare challenge)이 뜨면 스크립트가 풀지 않는다. 안내 탭을 띄우고 알림을 보낸 뒤,
// 사람이 그 탭의 링크를 눌러 확인을 마치면(cf_clearance 쿠키가 바뀌면) 이어 간다. 아무도 안 누르면 35분 뒤에 이어 간다.
async function waitHuman(p) {
  const ctx = p.context();
  const clearance = async () => (await ctx.cookies('https://www.oliveyoung.co.kr')).find((c) => c.name === 'cf_clearance')?.value ?? '';
  const before = await clearance();
  let tab = null;
  try {
    tab = await ctx.newPage();
    await tab.setContent(`<meta charset="utf-8"><body style="font:18px/1.6 -apple-system;padding:40px;max-width:560px">
      <h2>올리브영 수집이 봇 확인에 걸렸어요</h2>
      <p>아래 링크를 눌러 확인 화면이 뜨면 직접 눌러 주세요. 끝나면 이 탭은 닫아도 됩니다. 수집이 바로 이어져요.</p>
      <p><a href="https://www.oliveyoung.co.kr/goods/api/v1/article" target="_blank">확인 화면 열기</a></p></body>`);
    await tab.bringToFront();
    const { execFileSync } = await import('node:child_process');
    execFileSync('osascript', ['-e', 'display notification "Chrome 창에서 확인 화면을 눌러 주면 바로 이어져요" with title "올리브영 수집이 멈췄어요" sound name "Glass"']);
  } catch { /* 안내를 못 띄워도 35분 뒤에 이어 간다 */ }
  const until = Date.now() + 35 * 60 * 1000;
  while (Date.now() < until) {
    await sleep(5000);
    if ((await clearance().catch(() => before)) !== before) {
      console.log(`[${elapsed()}] 사람이 확인을 마침 — 이어감`);
      break;
    }
  }
  await tab?.close().catch(() => {});
}

async function detail(p, dir, gapMs, from = 0, to = Infinity) {
  // from·to: 목록의 일부 구간만 받는다(두 번째 프로세스가 뒤쪽 절반을 맡을 때)
  const items = readJsonl(`${dir}/list.jsonl`).slice(from, to);
  const f = `${dir}/detail.jsonl`;
  const done = new Set(readJsonl(f).map((x) => x.no));
  // 종류마다 인기 순위가 높은 것부터 받는다(1위들 → 2위들 → …). 중간에 멈춰도 모든 종류의 윗부분이 먼저 채워진다
  // list.jsonl 의 rank 는 전체를 이어 센 번호(토너 1-371, 세럼 372-…)라서 그대로 쓰면 종류 순서가 된다.
  // 종류 안에서 몇 번째인지를 다시 세어 그 순서로 받는다
  const nth = new Map();
  const seenInCat = new Map();
  for (const x of items) {
    const n = (seenInCat.get(x.catName) ?? 0) + 1;
    seenInCat.set(x.catName, n);
    nth.set(x.no, n);
  }
  const todo = items.filter((x) => !done.has(x.no)).sort((a, b) => nth.get(a.no) - nth.get(b.no));
  console.log(`목록 ${items.length} · 받은 것 ${done.size} · 남은 것 ${todo.length} · 간격 ${gapMs}ms`);
  await goto(p, 'https://www.oliveyoung.co.kr/store/display/getMCategoryList.do?dispCatNo=100000100010016');
  let ok = 0, err = 0, n429 = 0, streak = 0;
  for (let i = 0; i < todo.length; i++) {
    const { no } = todo[i];
    let r;
    try {
      r = await p.evaluate(async (g) => {
        const res = await fetch('/goods/api/v1/article', {
          method: 'POST',
          headers: { Accept: 'application/json', 'Content-Type': 'application/json' },
          body: JSON.stringify({ goodsNumber: g, liquorFlag: false, goodsOptionInfoList: [{ standardCode: '0', optionName: '' }] }),
        });
        if (!res.ok) return { status: res.status };
        const d = (await res.json()).data;
        return {
          status: 200,
          articles: (d?.articleInfoList || []).map((a) => ({ title: a.title, items: (a.items || []).map((it) => [it.title, String(it.content || '')]) })),
        };
      }, no);
    } catch (e) {
      // 페이지가 죽었으면(탭 닫힘·이동) 다시 연다
      console.log(`[${elapsed()}] 페이지 오류: ${e.message.slice(0, 80)} — 다시 엶`);
      await sleep(8000);
      await goto(p, 'https://www.oliveyoung.co.kr/store/display/getMCategoryList.do?dispCatNo=100000100010016').catch(() => {});
      await sleep(4000); // 첫 화면이 한 번 더 옮겨 가는 동안 부르면 다시 죽는다
      i--;
      // 잇달아 난 오류만 센다(한 번 성공하면 0으로). 30번 잇달아 나면 멈춘다
      if (++streak > 30) throw new Error('페이지 오류가 잇달아 30번 넘음');
      continue;
    }
    streak = 0;
    if (r.status === 429 || r.status === 403) {
      n429++;
      console.log(`[${elapsed()}] HTTP ${r.status} (${n429}번째) — 받은 것 ${ok}. 사람이 확인 화면을 누르거나 35분이 지나면 이어감`);
      await waitHuman(p);
      await goto(p, 'https://www.oliveyoung.co.kr/store/display/getMCategoryList.do?dispCatNo=100000100010016').catch(() => {});
      i--;
      continue;
    }
    if (r.status !== 200) {
      fs.appendFileSync(f, JSON.stringify({ no, err: r.status }) + '\n');
      err++;
    } else {
      fs.appendFileSync(f, JSON.stringify({ no, articles: r.articles }) + '\n');
      ok++;
    }
    if ((ok + err) % 100 === 0) console.log(`[${elapsed()}] ${ok + err}/${todo.length} (성공 ${ok}, 오류 ${err}, 429 ${n429})`);
    await sleep(gapMs + Math.random() * 400);
  }
  console.log(`[${elapsed()}] 끝. 성공 ${ok}, 오류 ${err}, 429 ${n429}`);
}

const [cmd, a1, ...rest] = process.argv.slice(2);
// 요청 제한에 걸린 직후면 풀릴 때까지 기다렸다 시작한다: OY_WAIT_MIN=35 node oy_bulk.mjs …
if (process.env.OY_WAIT_MIN) {
  console.log(`${process.env.OY_WAIT_MIN}분 기다렸다 시작`);
  await sleep(+process.env.OY_WAIT_MIN * 60 * 1000);
}
const { page, done } = await bgPage({ port: 9335, profile: PROFILE });
await page.setViewportSize({ width: 1280, height: 1000 });
let code = 0;
try {
  if (cmd === 'cats') await cats(page, a1);
  else if (cmd === 'list') await list(page, a1, rest);
  else if (cmd === 'detail') await detail(page, a1, +(rest[0] || 2000), +(rest[1] || 0), rest[2] ? +rest[2] : Infinity);
  else if (cmd === 'all') { // 목록을 다 받은 뒤 고시표까지
    await list(page, a1, rest);
    await detail(page, a1, 2000);
  }
  else throw new Error('usage: oy_bulk.mjs cats|list|detail');
} catch (e) {
  console.error(e.message);
  code = 1;
}
await done(code);
