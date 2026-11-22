import { type Abstract, chunk, type DocRow, lawFrom, papersFrom } from "./lib/docs.ts";
import { embedBatches, nvidiaEmbed } from "./lib/embed.ts";
import { supabaseAdmin } from "./lib/env.ts";

const noEmbed = Deno.args.includes("--no-embed");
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
const rows: DocRow[] = [...papers, ...laws].flatMap((d) => chunk(d));

let vectors: number[][] | null = null;
if (apiKey && !noEmbed) {
  vectors = await embedBatches(rows.map((r) => r.content), nvidiaEmbed(apiKey));
}

const db = supabaseAdmin();
const BATCH = 100;
for (let s = 0; s < rows.length; s += BATCH) {
  const part = rows.slice(s, s + BATCH).map((r, i) =>
    // --no-embed 이면 embedding 열을 보내지 않아 기존 벡터를 지우지 않는다
    vectors ? { ...r, embedding: JSON.stringify(vectors[s + i]) } : r
  );
  const { error } = await db.from("documents").upsert(part, { onConflict: "id" });
  if (error) {
    console.error(`upsert 실패 (행 ${s}부터): ${error.message}`);
    Deno.exit(1);
  }
}
console.log(`documents: ${rows.length} chunks (${papers.length} papers, ${laws.length} law, skipped ${skipped.length})`);
if (skipped.length) console.log(`skipped PMIDs: ${skipped.join(", ")}`);
if (!vectors) console.log("임베딩은 넣지 않았다(--no-embed). match_documents 는 embedding 이 있는 행만 찾는다.");
