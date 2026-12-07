// 근거 검사 약속(계획 3 supabase/functions/chat/graph.ts 맨 위 주석)을 화면에 적용한다.
// - 글 파트는 providerMetadata.seongbun = { id, kind } 를 단다. kind "fixed" 는 바로 보이고,
//   kind "draft" 는 같은 id 를 draftId 로 가진 data-ground 가 올 때까지 「근거 확인 중」이다
// - data-ground 의 값은 part.data.data 에 있다. pass=false 면 숨기고, replaces 가 가리킨 초안도 숨긴다.
//   scrubbed 와 text 가 있으면 글 파트 대신 text 를 보인다
// - 고정 글의 data-ground 는 글 파트보다 먼저 올 수 있어 메시지 전체에서 먼저 모은다
import type { UIMessage } from "ai";

export interface GroundData {
  draftId: string;
  pass: boolean;
  unsupported?: string[];
  replaces?: string;
  scrubbed?: string[];
  text?: string;
  fallback?: boolean;
  preamble?: boolean;
  empty?: boolean;
  fixed?: boolean;
  error?: boolean;
}

export interface Seal {
  id: string;
  kind: "draft" | "fixed";
}

export interface ShownText {
  id: string;
  text: string;
  state: "checking" | "ok";
}

type Part = UIMessage["parts"][number];

/** 글 파트의 표시. 없거나 모양이 다르면 null(화면에 안 보이는 글) */
export function sealOf(part: Part): Seal | null {
  if (part.type !== "text") return null;
  const s = (part.providerMetadata as { seongbun?: { id?: unknown; kind?: unknown } } | undefined)?.seongbun;
  if (!s || typeof s.id !== "string") return null;
  if (s.kind !== "draft" && s.kind !== "fixed") return null;
  return { id: s.id, kind: s.kind };
}

/** data-* 파트의 값(part.data.data). 모양이 아니면 undefined */
export function dataOf<T>(part: Part, type: string): T | undefined {
  if (part.type !== `data-${type}`) return undefined;
  const d = (part as { data?: { data?: unknown } }).data?.data;
  return d && typeof d === "object" ? d as T : undefined;
}

/** draftId → 근거 검사 결과. 같은 draftId 가 여러 번 오면 나중 것 */
export function groundsOf(message: UIMessage): Map<string, GroundData> {
  const m = new Map<string, GroundData>();
  for (const p of message.parts) {
    const g = dataOf<GroundData>(p, "ground");
    if (g && typeof g.draftId === "string") m.set(g.draftId, g);
  }
  return m;
}

/** 숨길 글 id: pass=false 인 draftId, 그리고 replaces 로 바뀐 초안 */
function hiddenOf(grounds: Map<string, GroundData>): Set<string> {
  const hidden = new Set<string>();
  for (const g of grounds.values()) {
    if (g.pass !== true) hidden.add(g.draftId);
    if (typeof g.replaces === "string") hidden.add(g.replaces);
  }
  return hidden;
}

/** 끝난 답에 보일 글이 하나도 남지 않았을 때 보이는 고정 문장 */
export const UNCONFIRMED_TEXT = "출처로 확인할 수 없는 답이라 보여 드리지 않았어요. 성분 이름이나 제품 이름을 넣어 다시 물어봐 주세요.";

/**
 * 화면에 보일 글 파트. 숨긴 초안은 빠지고, 확정 전 초안은 state "checking".
 * final(스트림이 끝난 메시지): ground 를 끝내 받지 못한 초안은 확정하지 않고 숨긴다. 그래서 보일 글이 없으면
 * 고정 문장(UNCONFIRMED_TEXT) 하나를 보인다
 */
export function visibleText(message: UIMessage, opts: { final?: boolean } = {}): ShownText[] {
  if (message.role === "user") {
    return message.parts.flatMap((p, i) =>
      p.type === "text" ? [{ id: `${message.id}-${i}`, text: p.text, state: "ok" as const }] : []
    );
  }
  const grounds = groundsOf(message);
  const hidden = hiddenOf(grounds);
  const out: ShownText[] = [];
  for (const p of message.parts) {
    const seal = sealOf(p);
    if (!seal || p.type !== "text" || hidden.has(seal.id)) continue;
    if (seal.kind === "fixed") {
      out.push({ id: seal.id, text: p.text, state: "ok" });
      continue;
    }
    const g = grounds.get(seal.id);
    if (!g) {
      if (!opts.final) out.push({ id: seal.id, text: p.text, state: "checking" });
      continue;
    }
    const scrubbed = Array.isArray(g.scrubbed) && typeof g.text === "string";
    out.push({ id: seal.id, text: scrubbed ? g.text! : p.text, state: "ok" });
  }
  if (opts.final && !out.length) return [{ id: `${message.id}-unconfirmed`, text: UNCONFIRMED_TEXT, state: "ok" }];
  return out;
}

/** 확정돼 보이는 글 id(보내기·저장에서 남길 글) */
export function confirmedIds(message: UIMessage): Set<string> {
  return new Set(visibleText(message).filter((t) => t.state === "ok").map((t) => t.id));
}
