import { type Abstract, pmidsFromCsv } from "./lib/docs.ts";

const EPMC = "https://www.ebi.ac.uk/europepmc/webservices/rest/search";
const DATA = new URL("./data/", import.meta.url);
const OUT = new URL("abstracts.json", DATA);

function clean(s: string): string {
  const unescaped = s.replace(/<[^>]+>/g, " ")
    .replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, "&");
  return unescaped.replace(/\s+/g, " ").trim();
}

async function fetchOne(pmid: string): Promise<Abstract | null> {
  const q = new URLSearchParams({ query: `EXT_ID:${pmid} AND SRC:MED`, format: "json", resultType: "core" });
  const res = await fetch(`${EPMC}?${q}`, { headers: { "User-Agent": "seongbun-biseo-ingest" }, signal: AbortSignal.timeout(20000) });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const data = await res.json();
  const x = data?.resultList?.result?.[0];
  if (!x) return null;
  return { title: clean(x.title ?? ""), abstract: clean(x.abstractText ?? ""), journal: x.journalTitle ?? "", year: x.pubYear ?? "" };
}

const csvPmids = pmidsFromCsv(await Deno.readTextFile(new URL("papers.csv", DATA)));
const extra = Object.keys(JSON.parse(await Deno.readTextFile(new URL("extra_pmids.json", DATA))));
const all = [...csvPmids, ...extra.filter((p) => !csvPmids.includes(p))];

let cache: Record<string, Abstract | null> = {};
try {
  cache = JSON.parse(await Deno.readTextFile(OUT));
} catch { /* 처음 받는다 */ }

let fetched = 0;
let missing = 0;
for (const pmid of all) {
  if (pmid in cache) continue;
  try {
    cache[pmid] = await fetchOne(pmid);
    fetched++;
  } catch (e) {
    console.error(`PMID ${pmid} 받기 실패: ${(e as Error).message}`);
  }
  await new Promise((r) => setTimeout(r, 250));
}
const out: Record<string, Abstract | null> = {};
for (const p of all) if (p in cache) out[p] = cache[p];
missing = all.filter((p) => !out[p] || !out[p]!.abstract).length;
await Deno.writeTextFile(OUT, JSON.stringify(out, null, 2) + "\n");
console.log(`abstracts: ${fetched} fetched, ${missing} missing (total ${all.length})`);
