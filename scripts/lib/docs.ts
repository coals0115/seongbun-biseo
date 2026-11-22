export interface SourceDoc {
  id: string;
  kind: "paper" | "law";
  title: string;
  url: string;
  pmid: string | null;
  text: string;
}

/** Task 1 `documents` 열 중 embedding 을 뺀 것. */
export interface DocRow {
  id: string;
  /** 조각 id 의 `#` 앞, 문서 단위 id */
  doc_id: string;
  kind: "paper" | "law";
  title: string;
  url: string;
  pmid: string | null;
  chunk: number;
  content: string;
}

export type Abstract = { title: string; abstract: string; journal: string; year: string };

/** 초록이 없거나 빈 PMID 는 문서를 만들지 않고 skipped 에 담는다(제목만으로 문서를 만들지 않는다). */
export function papersFrom(abstracts: Record<string, Abstract | null>): { docs: SourceDoc[]; skipped: string[] } {
  const docs: SourceDoc[] = [];
  const skipped: string[] = [];
  for (const [pmid, a] of Object.entries(abstracts)) {
    if (!a || !a.abstract.trim()) {
      skipped.push(pmid);
      continue;
    }
    docs.push({
      id: `pmid-${pmid}`,
      kind: "paper",
      title: a.title,
      url: `https://pubmed.ncbi.nlm.nih.gov/${pmid}/`,
      pmid,
      text: `${a.title}\n\n${a.abstract}`,
    });
  }
  return { docs, skipped };
}

export function lawFrom(items: { id: string; title: string; url: string; text: string }[]): SourceDoc[] {
  return items.map((i) => ({ id: i.id, kind: "law" as const, title: i.title, url: i.url, pmid: null, text: i.text }));
}

/** 한 문단이 max 를 넘으면 문장 경계(`. `·`다. `)로, 문장도 넘으면 글자 수로 자른다. */
function splitLong(par: string, max: number): string[] {
  if (par.length <= max) return [par];
  const sentences = par.split(/(?<=다\. |\. )/);
  const out: string[] = [];
  let cur = "";
  const flush = () => {
    if (cur) out.push(cur.trimEnd());
    cur = "";
  };
  for (const s of sentences) {
    if (s.length > max) {
      flush();
      for (let i = 0; i < s.length; i += max) out.push(s.slice(i, i + max));
    } else if ((cur + s).length > max) {
      flush();
      cur = s;
    } else cur += s;
  }
  flush();
  return out;
}

/** 문단 경계로 maxChars 이하 조각을 만든다. 조각마다 같은 제목·출처가 붙는다. */
export function chunk(doc: SourceDoc, maxChars = 1200): DocRow[] {
  const pieces = doc.text.split(/\n\n+/).map((p) => p.trim()).filter(Boolean).flatMap((p) => splitLong(p, maxChars));
  const contents: string[] = [];
  let cur = "";
  for (const p of pieces) {
    if (cur && (cur + "\n\n" + p).length > maxChars) {
      contents.push(cur);
      cur = p;
    } else cur = cur ? cur + "\n\n" + p : p;
  }
  if (cur) contents.push(cur);
  return contents.map((content, i) => ({
    id: `${doc.id}#${i}`,
    doc_id: doc.id,
    kind: doc.kind,
    title: doc.title,
    url: doc.url,
    pmid: doc.pmid,
    chunk: i,
    content,
  }));
}

/** 이미 있는 paper·law 조각 중 이번에 넣지 않은 id. service 조각은 건드리지 않는다. */
export function staleIds(existing: { id: string; kind: string }[], ingested: Set<string>): string[] {
  return existing.filter((r) => (r.kind === "paper" || r.kind === "law") && !ingested.has(r.id)).map((r) => r.id);
}

/** 한 번에 지울 수 있는 옛 조각의 비율 상한(기존 paper·law 행 대비). */
export const PRUNE_MAX_RATIO = 0.3;

/**
 * 옛 조각을 지울지 정한다. 넣은 행이 0개이거나 기존 행의 30% 넘게 지우게 되면 멈춘다
 * (입력 파일이 비거나 잘못됐을 때 근거 DB 를 통째로 날리지 않게). force 면 그대로 지운다.
 */
export function pruneDecision(
  o: { ingested: number; existing: number; stale: number; force: boolean },
): { prune: true } | { prune: false; reason: string } {
  if (o.force) return { prune: true };
  if (o.ingested === 0) return { prune: false, reason: "넣은 조각이 0개" };
  if (o.stale > o.existing * PRUNE_MAX_RATIO) {
    return { prune: false, reason: `지울 조각 ${o.stale}개가 기존 ${o.existing}개의 30% 를 넘음` };
  }
  return { prune: true };
}

/**
 * upsert 로 보낼 행. 벡터가 있으면 embedding 을 같이 보낸다.
 * 벡터가 없으면(--no-embed) embedding 열을 빼서 기존 벡터를 지키되, 본문이 바뀐 행은 옛 벡터가 틀리므로 null 로 보낸다.
 */
export function withEmbedding(
  row: DocRow,
  vector: number[] | null,
  existingContent: Map<string, string>,
): DocRow & { embedding?: string | null } {
  if (vector) return { ...row, embedding: JSON.stringify(vector) };
  const old = existingContent.get(row.id);
  if (old !== undefined && old !== row.content) return { ...row, embedding: null };
  return row;
}

function parseCsv(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = "";
  let quoted = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quoted) {
      if (c === '"' && text[i + 1] === '"') { field += '"'; i++; }
      else if (c === '"') quoted = false;
      else field += c;
    } else if (c === '"') quoted = true;
    else if (c === ",") { row.push(field); field = ""; }
    else if (c === "\n" || c === "\r") {
      if (c === "\r" && text[i + 1] === "\n") i++;
      row.push(field); field = "";
      if (row.some((f) => f !== "")) rows.push(row);
      row = [];
    } else field += c;
  }
  row.push(field);
  if (row.some((f) => f !== "")) rows.push(row);
  return rows;
}

/** CSV 의 "PMID 또는 URL" 열에서 `PMID 123` 만 뽑는다. URL 행은 센 적 없다. */
export function pmidsFromCsv(csv: string): string[] {
  const rows = parseCsv(csv);
  const col = rows[0].indexOf("PMID 또는 URL");
  if (col < 0) throw new Error('CSV 에 "PMID 또는 URL" 열이 없다');
  const out: string[] = [];
  for (const r of rows.slice(1)) {
    const m = (r[col] ?? "").trim().match(/^PMID\s+(\d+)$/);
    if (m && !out.includes(m[1])) out.push(m[1]);
  }
  return out;
}
