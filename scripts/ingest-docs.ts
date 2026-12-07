import {
  type Abstract,
  chunk,
  type DocRow,
  lawFrom,
  papersFrom,
  pruneDecision,
  type ServiceData,
  serviceFrom,
  staleIds,
  withEmbedding,
} from "./lib/docs.ts";
import { embedBatches, nvidiaEmbed } from "./lib/embed.ts";
import { supabaseAdmin } from "./lib/env.ts";

const noEmbed = Deno.args.includes("--no-embed");
const forcePrune = Deno.args.includes("--force-prune");
const apiKey = Deno.env.get("NVIDIA_API_KEY");
if (!apiKey && !noEmbed) {
  console.error("NVIDIA_API_KEY 가 없어요. 키를 넣거나 --no-embed 로 본문만 넣으세요");
  Deno.exit(1);
}

const DATA = new URL("./data/", import.meta.url);
const abstracts = JSON.parse(await Deno.readTextFile(new URL("abstracts.json", DATA))) as Record<string, Abstract | null>;
const law = JSON.parse(await Deno.readTextFile(new URL("law.json", DATA)));

const { docs: papers, skipped } = papersFrom(abstracts);
const laws = lawFrom(law);
const appData = JSON.parse(
  await Deno.readTextFile(new URL("../supabase/functions/_shared/data/prototype.json", import.meta.url)),
) as ServiceData;
// 2026-12 에 더한 성분 주제(topics_extra.json)도 같은 모양의 서비스 근거 정리로 넣는다
const extraTopics = JSON.parse(
  await Deno.readTextFile(new URL("../supabase/functions/_shared/data/topics_extra.json", import.meta.url)),
) as (ServiceData["TOPIC"][string] & { id: string })[];
for (const t of extraTopics) appData.TOPIC[t.id] = t;
// 손으로 쓴 서비스 근거 정리. 문장마다 근거 DB 에 있는 논문(PMID)이나 앱 데이터를 출처로 단다
const notes = JSON.parse(await Deno.readTextFile(new URL("service_notes.json", DATA))) as
  { id: string; title: string; url: string; text: string }[];
const services = [
  ...serviceFrom(appData),
  ...notes.map((n) => ({ ...n, kind: "service" as const, pmid: null })),
];
const rows: DocRow[] = [...papers, ...laws, ...services].flatMap((d) => chunk(d));

let vectors: number[][] | null = null;
if (apiKey && !noEmbed) {
  vectors = await embedBatches(rows.map((r) => r.content), nvidiaEmbed(apiKey));
}

const db = supabaseAdmin();
const BATCH = 100;

// 기존 paper·law·service 행(id·kind·본문). 본문이 바뀐 행의 옛 벡터를 지우고, 이번에 없는 행을 지우는 데 쓴다
const existing: { id: string; kind: string; content: string }[] = [];
for (let from = 0; ; from += 1000) {
  const { data, error } = await db.from("documents").select("id, kind, content").in("kind", ["paper", "law", "service"])
    .order("id").range(from, from + 999);
  if (error) {
    console.error(`기존 행 조회 실패: ${error.message}`);
    Deno.exit(1);
  }
  existing.push(...data);
  if (data.length < 1000) break;
}
const existingContent = new Map(existing.map((r) => [r.id, r.content]));

// 한 번의 bulk upsert 안에서 열 구성이 다르면 PostgREST 가 빠진 열을 null 로 채운다.
// embedding 을 보내는 행과 안 보내는 행을 나눠서 보내야 본문이 같은 행의 벡터가 지워지지 않는다.
const outgoing = rows.map((r, i) => withEmbedding(r, vectors ? vectors[i] : null, existingContent));
const groups = [outgoing.filter((r) => "embedding" in r), outgoing.filter((r) => !("embedding" in r))];
let reset = 0;
for (const group of groups) {
  for (let s = 0; s < group.length; s += BATCH) {
    const { error } = await db.from("documents").upsert(group.slice(s, s + BATCH), { onConflict: "id" });
    if (error) {
      console.error(`upsert 실패: ${error.message}`);
      Deno.exit(1);
    }
  }
}
if (!vectors) reset = groups[0].length;

const stale = staleIds(existing, new Set(rows.map((r) => r.id)));
const decision = pruneDecision({ ingested: rows.length, existing: existing.length, stale: stale.length, force: forcePrune });
if (decision.prune) {
  for (let s = 0; s < stale.length; s += BATCH) {
    const { error } = await db.from("documents").delete().in("id", stale.slice(s, s + BATCH));
    if (error) {
      console.error(`옛 행 삭제 실패: ${error.message}`);
      Deno.exit(1);
    }
  }
  console.log(`pruned ${stale.length}`);
} else {
  console.log(`prune skipped: ${decision.reason} (use --force-prune)`);
}
if (reset) console.log(`본문이 바뀐 ${reset} 조각은 embedding 을 비웠다(다시 임베딩 필요).`);
console.log(`documents: ${rows.length} chunks (${papers.length} papers, ${laws.length} law, ${services.length} service, skipped ${skipped.length})`);
if (skipped.length) console.log(`skipped PMIDs: ${skipped.join(", ")}`);
if (!vectors) console.log("임베딩은 넣지 않았다(--no-embed). match_documents 는 embedding 이 있는 행만 찾는다.");
