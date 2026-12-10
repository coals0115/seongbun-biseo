// scripts/ingest-docs.ts 가 documents 표에 넣는 것과 같은 조각을 레포 원자료로 만든다(DB 는 읽지 않는다).
// ingest-docs.ts 의 입력을 바꾸면 여기도 같이 바꾼다. 클라우드 DB 와 다른지는 러너(retrieval.ts)가 실행 때 대조한다
import { type Abstract, chunk, type DocRow, lawFrom, papersFrom, type ServiceData, serviceFrom } from "../../lib/docs.ts";

const read = async (path: string) => JSON.parse(await Deno.readTextFile(new URL(path, import.meta.url)));

export async function localChunks(): Promise<DocRow[]> {
  const abstracts = await read("../../data/abstracts.json") as Record<string, Abstract | null>;
  const law = await read("../../data/law.json");
  const appData = await read("../../../supabase/functions/_shared/data/prototype.json") as ServiceData;
  const extra = await read("../../../supabase/functions/_shared/data/topics_extra.json") as (ServiceData["TOPIC"][string] & { id: string })[];
  for (const t of extra) appData.TOPIC[t.id] = t;
  const notes = await read("../../data/service_notes.json") as { id: string; title: string; url: string; text: string }[];
  const services = [...serviceFrom(appData), ...notes.map((n) => ({ ...n, kind: "service" as const, pmid: null }))];
  return [...papersFrom(abstracts).docs, ...lawFrom(law), ...services].flatMap((d) => chunk(d));
}
