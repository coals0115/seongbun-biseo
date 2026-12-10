// render 단계(코드): 조회 결과에서 제품과 출처를 읽고, 확인을 마친 답을 화면 글과 제품 카드로 조립한다
import type { Answer } from "./answer.ts";
import { asksOrder, ORDER_CONVENTION } from "./read.ts";
import type { Read } from "./read.ts";
import { toHaeyo } from "../lib/haeyo.ts";
import { OUT_OF_SCOPE_TEXT } from "../prompts.ts";
import { josa } from "../tools.ts";

/** 도구 결과의 제품 한 줄(tools.ts Row) */
export interface ProductRow {
  id: string;
  name: string;
  price: number;
  level: "pass" | "cut" | "out";
  perMl?: number | null;
  match?: string[];
  [key: string]: unknown;
}

const isRow = (x: unknown): x is ProductRow => {
  const r = x as ProductRow;
  return !!r && typeof r.id === "string" && typeof r.name === "string" && typeof r.price === "number" &&
    ["pass", "cut", "out"].includes(r.level);
};

/** JSON 글들 안의 모든 객체를 훑는다 */
function* objectsIn(results: string[]): Generator<Record<string, unknown>> {
  function* walk(x: unknown): Generator<Record<string, unknown>> {
    if (!x || typeof x !== "object") return;
    if (!Array.isArray(x)) yield x as Record<string, unknown>;
    for (const v of Object.values(x)) yield* walk(v);
  }
  for (const raw of results) {
    try {
      yield* walk(JSON.parse(raw));
    } catch {
      continue; // 없는 도구 오류처럼 JSON 이 아닌 결과
    }
  }
}

/** 이번 질문에서 조회한 제품(id → 줄). 답의 제품은 이 안에서만 고를 수 있다 */
export function productRows(results: string[]): Map<string, ProductRow> {
  const rows = new Map<string, ProductRow>();
  for (const x of objectsIn(results)) if (isRow(x)) rows.set(x.id, x);
  return rows;
}

/** 조회한 문서·기본 지식·성분 사용 규칙(src)의 주소 → 제목. 답의 출처는 이 안의 주소만 단다 */
export function sourceLinks(results: string[]): Map<string, string> {
  const links = new Map<string, string>();
  for (const x of objectsIn(results)) {
    const title = x.title ?? x.src;
    if (typeof x.url === "string" && x.url && typeof title === "string") links.set(x.url, title);
  }
  return links;
}

/** 모델에 줄 조회 결과: 제품 목록은 8개까지, 주소·브랜드를 빼서 줄이고, 실패한 조회는 실패했다고만 적는다 */
export function evidenceText(results: string[]): string {
  return results.map((raw) => {
    try {
      const j = JSON.parse(raw);
      if (j?.error) return "(조회 하나가 실패했다. 이 부분은 모른다)";
      return JSON.stringify(j, (_k, v) => {
        if (Array.isArray(v) && v.some(isRow)) return v.slice(0, 8);
        if (isRow(v)) {
          const { url: _url, brand: _brand, ...rest } = v;
          return rest;
        }
        return v;
      });
    } catch {
      return raw;
    }
  }).join("\n") || "(없음)";
}

const won = (n: number) => `${n.toLocaleString("ko-KR")}원`;

/** 모델의 제품 이유를 못 쓸 때 코드가 조회 결과로 만드는 이유 */
export function reasonFromRow(r: ProductRow | undefined): string {
  if (r?.match?.length) return `${josa(r.match.slice(0, 3).join(", "), "이", "가")} 들었어요.`;
  return r?.perMl ? `ml당 ${won(r.perMl)}이에요.` : "찾은 제품이에요.";
}

/** 화면은 마크다운을 그리지 않지만 **굵게** 는 그린다(web ask/parts.tsx). 물결표는 취소선으로 읽힐 수 있어 바꾼다 */
// 모델이 가끔 일본어·한자를 섞는다(2026-12-11 실측 「見て」)
const clean = (s: string) => toHaeyo(s.replace(/[぀-ヿ一-鿿]+/g, "").trim()).replaceAll("~", "-");

export function renderText(a: Answer, read: Read, rows: ReadonlyMap<string, ProductRow>, links: ReadonlyMap<string, string>): string {
  const blocks: string[] = [clean(a.understood)];
  const many = a.answers.length > 1;
  for (const x of a.answers.filter((y) => y.verdict.trim() || y.why.trim())) {
    blocks.push([many && clean(x.ask) ? `**${clean(x.ask)}**` : "", [clean(x.verdict), clean(x.why)].filter(Boolean).join(" ")].filter(Boolean).join("\n"));
  }
  if (asksOrder(read) && !blocks.join("\n").includes("연구로 정해진 순서")) blocks.push(ORDER_CONVENTION);
  if (a.skip.trim()) blocks.push(`**안 사도 되는 것·빼도 되는 것**\n${clean(a.skip)}`);
  if (a.todo.trim()) blocks.push(`**지금 할 일**\n${clean(a.todo)}`);
  if (a.products.length) {
    const lines = a.products.map((p) => {
      const r = rows.get(p.id)!;
      return `- ${r.name} ${won(r.price)}: ${clean(p.reason)}`;
    });
    blocks.push(["**고른 제품**", ...lines].join("\n"));
  }
  // 범위 밖이 섞였는데 모델이 안내를 비웠으면 코드가 붙인다
  if (read.outOfScope.length) blocks.push(clean(a.outOfScopeNote) || OUT_OF_SCOPE_TEXT);
  const sources = [...new Set(a.sources)].filter((u) => links.has(u)).slice(0, 3);
  if (sources.length) blocks.push(sources.map((u) => `출처: ${links.get(u)} ${u}`).join("\n"));
  return blocks.filter(Boolean).join("\n\n");
}

/** 고른 제품만 담은 카드. 화면의 findCategory 카드 모양(web ask/parts.tsx ToolBody)을 그대로 쓴다 */
export function productCard(a: Answer, rows: ReadonlyMap<string, ProductRow>, avoid: string[]) {
  const picked = a.products.map((p) => rows.get(p.id)!);
  const pass = picked.filter((r) => r.level === "pass");
  const cut = picked.filter((r) => r.level === "cut");
  return { cat: "고른 제품", avoid, applied: [], pass, cut, out: [], passTotal: pass.length, cutTotal: cut.length, outTotal: 0 };
}

/** 도구 결과에 적힌 「이번 질문에서 뺀 기준 id」(카드가 같은 기준으로 판정하게) */
export function avoidIn(results: string[]): string[] {
  const ids = new Set<string>();
  for (const x of objectsIn(results)) if (Array.isArray(x.avoid)) for (const id of x.avoid) ids.add(String(id));
  return [...ids];
}
