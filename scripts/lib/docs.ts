export type DocKind = "paper" | "law" | "service";

export interface SourceDoc {
  id: string;
  kind: DocKind;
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
  kind: DocKind;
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

/** 서비스 근거 정리를 만들 때 읽는 앱 데이터(prototype.json)의 부분. */
export interface ServiceData {
  TOPIC: Record<string, {
    name: string;
    alias: string;
    line: string;
    home: [number, string];
    rows: [string, number, string, string][];
    sum: string;
    range?: { min: number; max: number; unit: string; note: string } | null;
    caution?: string | null;
  }>;
  COMBO: { id: string; a: string; b: string; claim: string; act: string; type: string; ev: string; say: string; src: string }[];
  ACTN: Record<string, string>;
  CARE: Record<string, { t: string; d: string; steps: [string, string][]; dont: string; asks: [string, string, string][]; doctor?: string }>;
  ING: Record<string, [string, string, number?]>;
  EV: Record<string, string>;
}

const SITE = "https://seongbun-biseo.vercel.app";
const GRADE = ["", "근거 거의 없음", "근거 약함", "근거 있음"];
/** 자리만 채운 예시 문구는 근거로 넣지 않는다(모델이 「예시」를 출처로 인용하지 않게). */
const isPlaceholder = (...s: string[]) => s.some((x) => /예시/.test(x));

/**
 * 판정표·주제 카드·같이 쓰기·처치 화면의 근거 설명을 서비스 문서로 바꾼다(설계 「ingest-docs」의 서비스 근거 정리).
 * 출처는 문장마다 원래 표기(논문 저자·연도, 고시)를 그대로 단다.
 */
export function serviceFrom(d: ServiceData): SourceDoc[] {
  const docs: SourceDoc[] = [];
  for (const [id, t] of Object.entries(d.TOPIC)) {
    const rows = t.rows.filter(([what, , result, src]) => !isPlaceholder(what, result, src))
      .map(([what, g, result, src]) => `- ${what}: ${GRADE[g] ?? ""}. ${result} (출처: ${src})`);
    docs.push({
      id: `svc-topic-${id}`,
      kind: "service",
      title: `${t.name} 근거 정리 (성분 비서)`,
      url: `${SITE}/topic/${id}`,
      pmid: null,
      text: `${t.name} (${t.alias})\n\n${t.line} 한 줄 판정: ${t.home[1]}.\n\n${rows.join("\n")}\n\n${t.sum}` +
        (t.range ? `\n연구로 확인된 농도: ${t.range.min === t.range.max ? t.range.min : `${t.range.min}-${t.range.max}`}${t.range.unit}. ${t.range.note}` : "") +
        (t.caution ? `\n쓸 때 지킬 것: ${t.caution}` : ""),
    });
  }
  for (const c of d.COMBO) {
    docs.push({
      id: `svc-combo-${c.id}`,
      kind: "service",
      // 제목에 주장(「같이 쓰면 안 된다」)을 그대로 쓰면 출처 줄이 답과 반대 말처럼 읽혀서 성분 이름만 둔다
      title: `같이 쓰기 근거: ${d.ACTN[c.a] ?? c.a} + ${d.ACTN[c.b] ?? c.b} (성분 비서)`,
      // 같이 쓰기 근거는 화장대 화면의 같이 쓰기 카드가 보여 준다. 첫 화면 주소는 출처 링크로 쓸모가 없었다
      url: `${SITE}/shelf`,
      pmid: null,
      text: `주장: ${c.claim}\n\n판정: ${d.EV[c.ev] ?? c.ev}. 걱정하는 것: ${c.type}. 권하는 사용법: ${c.act}.\n\n${c.say} (출처: ${c.src})`,
    });
  }
  for (const [id, c] of Object.entries(d.CARE)) {
    const steps = c.steps.map(([s, why]) => `- ${s}: ${why}`).join("\n");
    const asks = c.asks.map(([name, how, src]) => `- ${name}: ${how} (출처: ${src})`).join("\n");
    docs.push({
      id: `svc-care-${id}`,
      kind: "service",
      title: `트러블 처치: ${c.t} (성분 비서)`,
      url: `${SITE}/care/${id}`,
      pmid: null,
      text: [`${c.t}: ${c.d}`, `할 일\n${steps}`, `하지 말 것: ${c.dont}`, asks && `약국·병원에 물어볼 것\n${asks}`, c.doctor]
        .filter(Boolean).join("\n\n"),
    });
  }
  for (const [name, [desc, src, g]] of Object.entries(d.ING)) {
    docs.push({
      id: `svc-ing-${name}`,
      kind: "service",
      title: `성분 설명: ${name} (성분 비서)`,
      url: `${SITE}/search?q=${encodeURIComponent(name)}`,
      pmid: null,
      text: `${name}: ${desc}${g ? ` 근거 수준: ${GRADE[g]}.` : ""} (출처: ${src})`,
    });
  }
  return docs;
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

/** 이미 있는 조각 중 이번에 넣지 않은 id(paper·law·service 모두 이 스크립트가 만든다). */
export function staleIds(existing: { id: string; kind: string }[], ingested: Set<string>): string[] {
  return existing.filter((r) => (r.kind === "paper" || r.kind === "law" || r.kind === "service") && !ingested.has(r.id))
    .map((r) => r.id);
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
