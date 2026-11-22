// 성분 비서 제품 썸네일 수집.
// 1) 제품을 모았던 검색어 26개를 다시 검색해 상품번호 → 썸네일 경로(IMG_PATH_NM)를 얻는다(검색 26번, 3초 간격)
// 2) 이미지 서버(image.oliveyoung.co.kr, 상품 API와 다른 서버)에서 작은 webp로 받는다
// 3) 검색에 안 잡힌 상품은 경로 끝 두 자리(01-40)를 차례로 넣어 본다
import { main, goto } from '/Users/chaemin/.claude/skills/oliveyoung-product/bin/lib.mjs';
import fs from 'node:fs';
const ROOT = new URL('..', import.meta.url).pathname;
const OUT = ROOT + 'assets/products/';
fs.mkdirSync(OUT, { recursive: true });
const DATA = '/Users/chaemin/obsidian-vault/_Attachments/성분 비서 실제 제품 데이터 (올리브영 2026-11-22).json';
const real = JSON.parse(fs.readFileSync(DATA, 'utf8'));
const QUERIES = ['나이아신아마이드', '나이아신아마이드 세럼', '나이아신아마이드 앰플', '나이아신아마이드 크림', '비타민C', '비타민C 세럼', '비타민C 앰플', '순수 비타민C', '아스코빅애씨드', '레티놀', '레티놀 세럼', '레티놀 크림', '살리실릭애씨드', 'BHA 토너', 'BHA 세럼', '트라넥삼산', '트라넥삼산 세럼', '트라넥삼산 앰플', '선크림', '수분크림', '진정 토너', '시카 앰플', 'AHA 토너', '여드름 패치', '톤업크림', 'PDRN 세럼'];
const BASE = 'https://image.oliveyoung.co.kr/cfimages/cf-goods/uploads/images/thumbnails/';
const SIZE = '&RS=320x320&QT=80&SF=webp';
const t0 = Date.now();
const el = () => ((Date.now() - t0) / 1000).toFixed(0) + 's';
const sleep = ms => new Promise(r => setTimeout(r, ms));
const mapFile = ROOT + 'assets/image-paths.json';
const paths = fs.existsSync(mapFile) ? JSON.parse(fs.readFileSync(mapFile, 'utf8')) : {};

const need = () => Object.keys(real).filter(no => !paths[no]);
// SKIP_SEARCH=1 이면 검색을 건너뛰고(요청 제한에 걸렸을 때) 이미 얻은 주소와 추측만으로 받는다
if (need().length && !process.env.SKIP_SEARCH) {
  await main(async p => {
    for (const q of QUERIES) {
      if (!need().length) break;
      try {
        const res = p.waitForResponse(r => /NewMainSearchApi\.do/.test(r.url()), { timeout: 30000 });
        res.catch(() => {}); // goto가 먼저 실패하면 이 약속이 뒤늦게 거절돼 프로세스가 죽는다
        await goto(p, 'https://www.oliveyoung.co.kr/store/search/getSearchMain.do?query=' + encodeURIComponent(q));
        const d = await (await res).json();
        const goods = (d.Data || []).find(x => x.CollName === 'OLIVE_GOODS') || { Result: [] };
        let hit = 0;
        for (const x of goods.Result) if (real[x.GOODS_NO] && !paths[x.GOODS_NO] && x.IMG_PATH_NM) { paths[x.GOODS_NO] = x.IMG_PATH_NM; hit++; }
        console.log(`[search] ${q}: +${hit}, 남음 ${need().length} ${el()}`);
      } catch (e) { console.log(`[search] ${q} 실패(건너뜀): ${e.message.slice(0, 80)} ${el()}`); }
      fs.writeFileSync(mapFile, JSON.stringify(paths));
      await sleep(3000);
    }
  });
}

async function get(url) {
  const r = await fetch(url, { headers: { 'User-Agent': 'Mozilla/5.0' } });
  if (!r.ok || !/image/.test(r.headers.get('content-type') || '')) return null;
  return Buffer.from(await r.arrayBuffer());
}
let ok = 0, guessed = 0, miss = [];
const nos = Object.keys(real);
const CONC = 6;
async function one(no) {
  const f = OUT + no + '.webp';
  if (fs.existsSync(f)) { ok++; return; }
  let buf = null;
  if (paths[no]) buf = await get(BASE + paths[no].split('?')[0] + '?l=ko' + SIZE);
  if (!buf) {
    const n = no.slice(1); // A000000158615 → 000000158615
    const dir = `10/${n.slice(0, 4)}/${n.slice(4, 8)}/`;
    for (let i = 1; i <= 40 && !buf; i++) {
      const p2 = `${dir}${no}${String(i).padStart(2, '0')}ko.jpg`;
      buf = await get(BASE + p2 + '?l=ko' + SIZE);
      if (buf) { paths[no] = p2 + '?l=ko'; guessed++; }
    }
  }
  if (buf) { fs.writeFileSync(f, buf); ok++; } else miss.push(no);
}
for (let i = 0; i < nos.length; i += CONC) {
  await Promise.all(nos.slice(i, i + CONC).map(one));
  if ((i / CONC) % 10 === 0) console.log(`[img] ${Math.min(i + CONC, nos.length)}/${nos.length} ${el()}`);
}
fs.writeFileSync(mapFile, JSON.stringify(paths));
const bytes = fs.readdirSync(OUT).reduce((s, f) => s + fs.statSync(OUT + f).size, 0);
console.log(`DONE 받음 ${ok}/${nos.length}, 경로 추측 ${guessed}, 못 받음 ${miss.length} ${miss.join(',')}, 합계 ${(bytes / 1024 / 1024).toFixed(1)}MB, ${el()}`);
