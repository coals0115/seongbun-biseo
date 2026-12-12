// KR1 표본의 전성분·가격·용량을 사용자 Mac 의 수집 스킬로 받는다 → data/kr1_products.json (RawProduct 모양, 이어 받기)
//   deno run -A scripts/eval/collect_kr1.ts            수집(이미 받은 id 는 건너뛴다)
//   deno run -A scripts/eval/collect_kr1.ts --sample kr1_holdout_sample.json   다른 표본(전성분은 같은 kr1_products.json 에 쌓는다)
//   deno run -A scripts/eval/collect_kr1.ts --ingest   받은 것을 로컬 products 에 넣는다(toProductRow)
// 올리브영: oliveyoung-product 스킬 lib(창 없는 Chrome)로 고시표 텍스트. 429 면 멈추고 받은 것까지 저장한다
// 다이소: daiso-product 스킬로 상세 이미지 → macOS Vision OCR. 결과 글자는 data/ocr/ 에 남기고,
//   전성분은 data/kr1_daiso_inci.json(사람이 OCR 글자를 옮겨 적고 고친 목록)에서 읽는다. OCR 원문은 data/ocr_text/,
//   무엇을 왜 고쳤는지는 data/ocr_text/edits.json
import { fileURLToPath } from "node:url";
import { TextLineStream } from "jsr:@std/streams@1/text-line-stream";
import type { RawProduct } from "../../supabase/functions/_shared/core/mod.ts";
import { adminClient, isLocalUrl, localStackAdmin } from "../lib/env.ts";
import { toProductRow } from "../lib/product_row.ts";
import type { SampleItem } from "./kr1.ts";

const DIR = fileURLToPath(new URL(".", import.meta.url));
const OUT = DIR + "data/kr1_products.json";
const HOME = Deno.env.get("HOME")!;
const OY_HELPER = DIR + "lib/oy_collect.mjs";
const DAISO_JS = `${HOME}/.claude/skills/daiso-product/bin/daiso.js`;
const OCR_SRC = `${HOME}/.claude/skills/daiso-product/bin/ocr.swift`;

/** 쉼표로 자르되 괄호 안 쉼표와 「1,2-헥산다이올」의 숫자 사이 쉼표는 자르지 않는다. 함량 괄호는 inciPct 로 뺀다.
 * 283개를 만든 build_real.py 와 같은 규칙이다(쉼표 뒤 공백 없는 브랜드, 「레티놀(1%)」·「(200,000ppm)」) */
export function splitInci(s: string): { inci: string[]; inciPct: Record<string, number> } {
  const raw: string[] = [];
  let buf = "", depth = 0;
  for (const ch of s + ",") {
    if (ch === "(") depth++;
    else if (ch === ")") depth = Math.max(0, depth - 1);
    if ((ch === "," || ch === "\n") && depth === 0) {
      raw.push(buf.trim());
      buf = "";
    } else buf += ch;
  }
  const merged: string[] = [];
  for (const t of raw) {
    if (merged.length && /^\d/.test(t) && /\d$/.test(merged[merged.length - 1])) merged[merged.length - 1] += "," + t;
    else if (t) merged.push(t);
  }
  const inci: string[] = [], inciPct: Record<string, number> = {};
  for (let t of merged) {
    t = t.replace(/\((.*)\)$/, (_, g: string) => "(" + g.replace(/(\d),\s?(\d{3})(?!\d)/g, "$1$2") + ")");
    const m = t.match(/^(.+?)\s*\((?:[^)]*?,\s*)?\s*([\d,.]+)\s*(%|ppm)\s*\)$/);
    if (m) {
      const nm = m[1].trim(), v = Number(m[2].replace(/,/g, ""));
      inci.push(nm);
      inciPct[nm] = m[3] === "ppm" ? v / 10000 : v;
    } else inci.push(t.replace(/\s*\([^)]*\)$/, "").trim() || t);
  }
  return { inci, inciPct };
}

/** 「30ml+30ml」·「15g*2」 같은 기획은 판매가가 전체 용량 값이라 합친다 */
export function mlOf(vol: string, title: string): number | null {
  const src = /\d\s*(ml|g)/i.test(vol) ? vol : title;
  const nums = [...src.matchAll(/(\d+(?:\.\d+)?)\s*(ml|g)(?![a-z])/gi)].map((m) => Number(m[1]));
  if (!nums.length) return null;
  const mult = src.match(/(?:ml|g)\s*[*x×]\s*(\d+)/i);
  return (src.includes("+") ? nums.reduce((a, b) => a + b, 0) : nums[0]) * (mult ? Number(mult[1]) : 1);
}

function brandOf(s: SampleItem): string {
  const m = s.name.match(/^(.+?) — /);
  return m ? m[1] : "";
}

function baseRaw(s: SampleItem): Omit<RawProduct, "inci" | "inciPct" | "price" | "ml" | "vol" | "kind" | "fnFlag"> {
  return { name: s.name.replace(/^.+? — /, ""), brand: brandOf(s), cat: s.cat, pa: null, pct: null, url: s.url };
}

async function save(products: Record<string, RawProduct>) {
  await Deno.writeTextFile(OUT, JSON.stringify(products, null, 2) + "\n");
}

async function run(cmd: string, args: string[]): Promise<string> {
  const o = await new Deno.Command(cmd, { args, stdout: "piped", stderr: "piped" }).output();
  if (!o.success) throw new Error(`${cmd} ${args.join(" ")} 실패: ${new TextDecoder().decode(o.stderr).slice(0, 300)}`);
  return new TextDecoder().decode(o.stdout);
}

/** 도우미가 한 줄씩 내보내는 대로 저장한다. 중간에 죽거나 429 로 멈춰도 받은 것은 남는다 */
async function collectOy(todo: SampleItem[], products: Record<string, RawProduct>): Promise<{ ok: number; stopped429: boolean; errors: string[] }> {
  if (!todo.length) return { ok: 0, stopped429: false, errors: [] };
  const child = new Deno.Command("node", { args: [OY_HELPER, ...todo.map((s) => s.id)], stdout: "piped", stderr: "inherit" }).spawn();
  let ok = 0, stopped429 = false;
  const errors: string[] = [];
  const lines = child.stdout.pipeThrough(new TextDecoderStream()).pipeThrough(new TextLineStream());
  for await (const line of lines) {
    if (!line.startsWith("{")) continue;
    const r = JSON.parse(line);
    const s = todo.find((t) => t.id === r.goodsNo)!;
    if (r.status === 429) {
      stopped429 = true;
      errors.push(`${r.goodsNo}: 429`);
      continue;
    }
    if (r.status !== "ok") {
      errors.push(`${r.goodsNo}: ${r.error}`);
      continue;
    }
    const items = r.items as { title: string; content: string }[];
    const get = (f: (t: string) => boolean) => items.find((i) => f(i.title))?.content ?? "";
    const inciText = get((t) => t.includes("모든 성분") || t.includes("전성분")) || get((t) => t.includes("성분") && !t.includes("주의"));
    const { inci, inciPct } = splitInci(inciText);
    if (inci.length < 2) {
      errors.push(`${r.goodsNo}: 고시표에 전성분 없음`);
      continue;
    }
    const vol = get((t) => t.includes("용량") || t.includes("중량"));
    const fnFlag = get((t) => t.includes("기능성")).includes("필함");
    products[s.id] = {
      ...baseRaw(s),
      name: r.title || baseRaw(s).name,
      brand: r.brand || brandOf(s),
      price: r.price ?? s.price ?? 0,
      ml: mlOf(vol, r.title ?? ""),
      vol: vol.slice(0, 30),
      kind: fnFlag ? "기능성화장품" : "화장품",
      fnFlag,
      inci,
      inciPct,
    };
    ok++;
    await save(products);
  }
  await child.status;
  return { ok, stopped429, errors };
}

/** 다이소 상세 이미지를 받아 세로 1400px(120px 겹침)로 잘라 2배 키운 뒤 OCR 한다(daiso-product 스킬 「여러 제품을 한꺼번에 읽을 때」) */
async function ocrDaiso(s: SampleItem, ocrBin: string): Promise<string> {
  const pdNo = s.id.replace(/^daiso-/, "");
  const work = `${DIR}data/ocr/${pdNo}`;
  await Deno.mkdir(work, { recursive: true });
  const urls = (await run("node", [DAISO_JS, "desc", pdNo])).split("\n").filter((l) => l.startsWith("IMG ")).map((l) => l.split(" ")[2]);
  const tiles: string[] = [];
  for (const [i, u] of urls.entries()) {
    const img = `${work}/img${i}`;
    await run("curl", ["-s", "-A", "Mozilla/5.0", "-H", "Referer: https://www.daisomall.co.kr/", u, "-o", img]);
    const py = `from PIL import Image
im=Image.open(${JSON.stringify(img)}).convert('RGB'); w,h=im.size; y=0; k=0
while y<h:
  c=im.crop((0,y,w,min(h,y+1400))); c=c.resize((c.width*2,c.height*2)); p=${JSON.stringify(work)}+f'/t{${i}:02d}_{k:02d}.png'; c.save(p); print(p); k+=1
  if y+1400>=h: break
  y+=1280`;
    tiles.push(...(await run("uv", ["run", "-q", "--with", "pillow", "python", "-c", py])).trim().split("\n").filter(Boolean));
  }
  const text = tiles.length ? await run(ocrBin, tiles) : "";
  await Deno.writeTextFile(`${DIR}data/ocr/${pdNo}.txt`, text);
  await Deno.mkdir(`${DIR}data/ocr_text`, { recursive: true });
  await Deno.writeTextFile(`${DIR}data/ocr_text/${pdNo}.txt`, text.replaceAll(`${DIR}data/ocr/`, ""));
  return text;
}

async function collectDaiso(todo: SampleItem[], products: Record<string, RawProduct>) {
  const errors: string[] = [];
  if (!todo.length) return { ok: 0, errors };
  const ocrBin = `${DIR}data/ocr/ocr`;
  await Deno.mkdir(`${DIR}data/ocr`, { recursive: true });
  try {
    await Deno.stat(ocrBin);
  } catch {
    await run("swiftc", ["-O", OCR_SRC, "-o", ocrBin]);
  }
  let verified: Record<string, string> = {};
  try {
    verified = JSON.parse(await Deno.readTextFile(`${DIR}data/kr1_daiso_inci.json`));
  } catch { /* 아직 확인 안 함 */ }
  let ok = 0;
  for (const s of todo) {
    const pdNo = s.id.replace(/^daiso-/, "");
    try {
      await Deno.stat(`${DIR}data/ocr/${pdNo}.txt`);
    } catch {
      await ocrDaiso(s, ocrBin);
    }
    const inciText = verified[s.id];
    if (!inciText) {
      errors.push(`${s.id}: OCR 은 data/ocr/${pdNo}.txt 에 있다. 확인한 전성분을 data/kr1_daiso_inci.json 에 넣어야 한다`);
      continue;
    }
    const search = await run("node", [DAISO_JS, "search", s.name.replace(/\[[^\]]*\]/g, " ").trim()]);
    const hit = search.split("\n").find((l) => l.startsWith(pdNo + " |"));
    const price = hit ? Number(hit.split("|")[2].replace(/[^\d]/g, "")) : s.price ?? 0;
    const { inci, inciPct } = splitInci(inciText);
    products[s.id] = { ...baseRaw(s), price, ml: mlOf("", s.name), vol: "", kind: "화장품", fnFlag: false, inci, inciPct };
    ok++;
    await save(products);
  }
  return { ok, errors };
}

async function ingest(products: Record<string, RawProduct>) {
  const { url, key } = localStackAdmin();
  if (!isLocalUrl(url)) throw new Error(`로컬 스택이 아니다: ${url}`);
  const at = new Date().toISOString();
  const rows = Object.entries(products).map(([id, r]) => toProductRow(id, r, at));
  const { error } = await adminClient(url, key).from("products").upsert(rows, { onConflict: "id" });
  if (error) throw new Error(`upsert 실패: ${error.message}`);
  console.log(`products: ${rows.length} upserted (립 ${rows.filter((r) => r.cat === "립").length} · 쿠션 ${rows.filter((r) => r.cat === "쿠션").length})`);
}

async function main() {
  const si = Deno.args.indexOf("--sample");
  const sampleFile = si >= 0 ? Deno.args[si + 1] : "kr1_sample.json";
  const sample = JSON.parse(await Deno.readTextFile(DIR + "data/" + sampleFile)).items as SampleItem[];
  let products: Record<string, RawProduct> = {};
  try {
    products = JSON.parse(await Deno.readTextFile(OUT));
  } catch { /* 처음 */ }
  if (Deno.args.includes("--ingest")) return await ingest(products);

  const todo = sample.filter((s) => !products[s.id]);
  const t0 = performance.now();
  const oy = await collectOy(todo.filter((s) => s.source === "oliveyoung"), products);
  const t1 = performance.now();
  const daiso = await collectDaiso(todo.filter((s) => s.source === "daiso"), products);
  const t2 = performance.now();
  console.log(`올리브영: ${oy.ok}/${todo.filter((s) => s.source === "oliveyoung").length}개 ${((t1 - t0) / 1000).toFixed(1)}초${oy.stopped429 ? " — 429 로 멈춤" : ""}`);
  console.log(`다이소: ${daiso.ok}/${todo.filter((s) => s.source === "daiso").length}개 ${((t2 - t1) / 1000).toFixed(1)}초`);
  for (const e of [...oy.errors, ...daiso.errors]) console.log("  " + e);
  console.log(`저장: ${OUT} (이 표본 ${sample.filter((x) => products[x.id]).length}/${sample.length}개, 파일 전체 ${Object.keys(products).length}개)`);
}

if (import.meta.main) await main();
