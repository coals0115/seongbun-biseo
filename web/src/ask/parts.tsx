// 물어보기 답의 파트별 그리기. 제품과 그 결과(통과·감점·제외)는 도구 결과 파트에서만 카드로 만든다
// (LLM 글 속 제품 이름은 카드로 만들지 않는다)
import { Component, type ReactNode } from "react";
import { useNavigate } from "react-router-dom";
import { CONCERN, customRule, isRuleId, judge, PRESET_RULES, SAFETY, TOPIC, type Combo, type ConcernId, type RuleId } from "@core/mod.ts";
import { useAppData, useProductMap } from "../state";
import { Art } from "../components/Art";
import { ComboCard } from "../components/ComboCard";
import { perMlText, Stamp, won, type Level } from "../components/verdict";
import type { ShownText } from "./ground";
import type { AskContext } from "./transport";

/** 받침에 맞춰 조사를 고른다. 한글로 끝나지 않는 이름(PDRN, 비타민C)은 소리 나는 대로 정해 둔다 */
const NO_JONG_END = /[aeiouyc]$/i; // 비타민C(씨)처럼 받침 없이 읽는 끝 글자
const NASAL_END = /[lmn]$/i; // PDRN(엔)처럼 받침으로 읽는 끝 글자
function hasJong(word: string): boolean {
  const code = word.charCodeAt(word.length - 1) - 0xac00;
  if (code >= 0 && code <= 11171) return code % 28 !== 0;
  if (NASAL_END.test(word)) return true;
  return !NO_JONG_END.test(word);
}
const eun = (w: string) => w + (hasJong(w) ? "은" : "는");
const gwa = (w: string) => w + (hasJong(w) ? "과" : "와");

/**
 * 시트를 처음 열었을 때의 예시 질문(설계서 4.9). 서버 맥락이 있는 두 화면(제품·성분)만 그 화면의 질문을 보인다.
 * flagged: 지금 보는 제품에 걸리는 성분이 있나(없는 제품에 「왜 피하나요」를 권하지 않는다).
 * concerns: 내 고민. 그 밖의 화면에서는 고른 고민의 질문을 앞에 둔다(건조·붉은기 사람에게 「턱에 뭐가 났는데」를 먼저 권하지 않게)
 */
export function suggestions(ctx: AskContext, flagged: boolean, concerns: readonly ConcernId[] = []): string[] {
  if (ctx.productId) {
    return [
      "이 제품, 지금 쓰는 것과 같이 써도 돼요?",
      ...(flagged ? ["이 제품에서 걸리는 성분은 왜 피하나요?"] : []),
      "같은 성분인데 더 싼 제품이 있나요?",
    ];
  }
  if (ctx.topic && Object.hasOwn(TOPIC, ctx.topic)) {
    const name = TOPIC[ctx.topic].name;
    return [`${eun(name)} 아침에 써도 되나요?`, `${eun(name)} 얼마나 들어야 효과가 있나요?`, `${gwa(name)} 같이 쓰면 안 되는 성분이 있나요?`];
  }
  if (!concerns.length) return GENERAL;
  // 고른 고민(앞의 둘)의 질문을 먼저, 나머지는 고민과 상관없는 두루 묻는 질문으로 채운다
  const mine = CONCERN_IDS_ORDER.filter((c) => concerns.includes(c)).slice(0, 2).map((c) => CONCERN_Q[c]);
  return [...mine, ...GENERAL.filter((q) => !GENERAL_FOR.has(q) && !mine.includes(q))].slice(0, 4);
}

const GENERAL = ["턱에 뭐가 났는데 뭐 발라?", "여드름 자국 지울 수 있어?", "칙칙한 피부톤 개선하고 싶어", "PDRN 진짜 효과 있어?"];
/** 두루 묻는 질문 가운데 특정 고민의 질문(고민을 골랐으면 그 고민일 때만 보인다) */
const GENERAL_FOR = new Set(["턱에 뭐가 났는데 뭐 발라?", "여드름 자국 지울 수 있어?"]);
/**
 * 고민마다의 예시 질문. 서버가 고민을 읽는 낱말(코어 CONCERN.kw: 건조·예민·번들·빨개·모공·주름)을 넣어 쓴다
 */
const CONCERN_Q: Record<ConcernId, string> = {
  acne: "턱에 뭐가 자꾸 나는데 뭐 발라?",
  dry: "건조하고 당길 때 뭐 발라?",
  sens: "피부가 예민할 때 뭐 발라?",
  tone: "여드름 자국 지울 수 있어?",
  oil: "번들거릴 때 뭐 발라?",
  red: "볼이 자주 빨개지는데 뭐 발라?",
  pore: "모공이 신경 쓰이는데 뭐 발라?",
  wrinkle: "주름에 뭐 발라?",
};
const CONCERN_IDS_ORDER = Object.keys(CONCERN) as ConcernId[];

/** 서버가 근거 정리의 출처로 주는 우리 서비스 주소(운영 주소 또는 지금 열린 주소) */
const OWN_HOST = /^seongbun-biseo[.-]/;
/** 출처 링크에 보일 글자: 주소 전체 대신 사이트 이름(pubmed.ncbi.nlm.nih.gov). 우리 서비스의 근거 정리는 「스킨디깅에서 보기」 */
function linkLabel(url: string): string {
  try {
    const host = new URL(url).hostname.replace(/^www\./, "");
    return OWN_HOST.test(host) || host === window.location.hostname ? "스킨디깅에서 보기" : host;
  } catch {
    return url;
  }
}

/**
 * 모델 글 한 줄을 그린다. `**굵게**` 는 굵은 글씨로, https 주소는 사이트 이름만 보이는 새 창 링크로 바꾸고,
 * 줄 머리의 `#` 제목 기호는 뗀다. 나머지는 글자 그대로(HTML 로 해석하지 않는다).
 */
export function InlineText({ line }: { line: string }) {
  // 이전 대화를 불러왔을 때도 저장된 비서 답변의 서비스명은 현재 이름으로 표시한다.
  const text = line.replace(/^\s*#{1,6}\s+/, "")
    .replace(/성분 비서가/g, "스킨디깅이")
    .replace(/성분 비서는/g, "스킨디깅은")
    .replace(/성분 비서를/g, "스킨디깅을")
    .replace(/성분 비서/g, "스킨디깅");
  const out: ReactNode[] = [];
  const re = /\*\*([^*]+)\*\*|(https:\/\/[^\s)）]+)/g;
  let last = 0;
  for (const m of text.matchAll(re)) {
    const i = m.index ?? 0;
    if (i > last) out.push(text.slice(last, i));
    if (m[1] !== undefined) out.push(<strong key={i}>{m[1]}</strong>);
    else {
      const url = m[2].replace(/[.,]+$/, "");
      const label = linkLabel(url);
      out.push(
        <a key={i} className="src" href={url} target="_blank" rel="noopener noreferrer" title={url} aria-label={`${label}, 새 창에서 열기`}>
          {label}
        </a>,
      );
      if (url.length < m[2].length) out.push(m[2].slice(url.length));
    }
    last = i + m[0].length;
  }
  if (last < text.length) out.push(text.slice(last));
  return <>{out}</>;
}

export function TextBubble({ t }: { t: ShownText }) {
  const lines = t.text.split(/\n+/).filter((l) => l.trim());
  return (
    <div className={"msg bot" + (t.state === "checking" ? " checking" : "")} aria-busy={t.state === "checking"}>
      {lines.length ? lines.map((l, i) => <p key={i}><InlineText line={l} /></p>) : <p>…</p>}
      {t.state === "checking" ? <span className="chk-tag">근거 확인중</span> : null}
    </div>
  );
}

export interface AskData {
  question: string;
  options: string[];
}

export function AskPart({ d, onPick, disabled }: { d: AskData; onPick: (label: string) => void; disabled: boolean }) {
  return (
    <div className="msg bot">
      <p>{d.question}</p>
      <div className="pick" role="group" aria-label={d.question}>
        {d.options.map((o) => (
          <button key={o} type="button" disabled={disabled} onClick={() => onPick(o)}>
            {o}
          </button>
        ))}
      </div>
    </div>
  );
}

export interface CareData {
  state: string;
  title: string;
  steps: [string, string][];
  dont: string;
  asks: [string, string, string][];
  doctor?: string;
}

/** 트러블 안내 카드. 자세한 내용은 「트러블 났을 때」 화면으로 */
export function CarePart({ d, onOpen }: { d: CareData; onOpen: () => void }) {
  const navigate = useNavigate();
  return (
    <div className="msg bot care-card" aria-label={`트러블 났을 때 · ${d.title}`}>
      <p>
        <b>{d.title}</b>
      </p>
      {d.doctor
        ? (
          <div className="doctor">
            <b>피부과 진료를 받아 보세요</b>
            <span>{d.doctor}</span>
          </div>
        )
        : null}
      <div className="plan">
        <ol>
          {d.steps.map(([t, s]) => (
            <li key={t}>
              <div>
                <b>{t}</b>
                <p>{s}</p>
              </div>
            </li>
          ))}
        </ol>
      </div>
      <div className="dont">
        <b>하지 마세요</b>
        <span>{d.dont}</span>
      </div>
      <div className="pick">
        <button
          type="button"
          onClick={() => {
            onOpen();
            navigate(`/care/${d.state}`);
          }}
        >
          할 일 자세히 보기
        </button>
      </div>
    </div>
  );
}

/** 도구 결과의 제품 한 줄(tools.ts Row). 판정은 함수가 사용자 기준으로 낸 값 그대로 */
export interface ToolRow {
  id: string;
  name: string;
  brand: string;
  price: number;
  ml: number | null;
  perMl: number | null;
  amount: string | null;
  outOfRange: boolean;
  level: Level;
  found: string[];
  url: string;
  /** 고민으로 골랐을 때 이 제품에 든 고민 성분 */
  match: string[];
}

const RULE_LABEL = new Map([...SAFETY, ...PRESET_RULES].map((r) => [r.id as string, r.label]));
/** 기준 id → 화면 이름. 내가 넣은 피할 성분은 그 성분 이름 */
const ruleLabel = (id: string): string => RULE_LABEL.get(id) ?? customRule(id)?.sub ?? id;

export const TOOL_BROKEN = "결과를 보여 드리지 못했어요. 다시 물어봐 주세요.";
export const TOOL_FAILED = "제품 정보를 불러오지 못했어요. 잠시 뒤 다시 물어봐 주세요.";
const OUT_OF_RANGE_NOTE = "* 이 함량으로 한 연구 없음";

// ---- 모양 검사: 함수가 보낸 도구 결과도 모양이 다를 수 있다고 보고 걸러 낸다 ----
const LEVELS = new Set(["pass", "cut", "out"]);
const arr = (x: unknown): unknown[] => (Array.isArray(x) ? x : []);
const str = (x: unknown): string | null => (typeof x === "string" ? x : null);
const num = (x: unknown): number | null => (typeof x === "number" && Number.isFinite(x) ? x : null);

function rowOf(x: unknown): ToolRow | null {
  if (!x || typeof x !== "object") return null;
  const r = x as Record<string, unknown>;
  const id = str(r.id), name = str(r.name), price = num(r.price), level = str(r.level);
  if (!id || !name || price === null || !level || !LEVELS.has(level)) return null;
  return {
    id,
    name,
    brand: str(r.brand) ?? "",
    price,
    ml: num(r.ml),
    perMl: num(r.perMl),
    amount: str(r.amount),
    outOfRange: r.outOfRange === true,
    level: level as Level,
    found: arr(r.found).filter((f): f is string => typeof f === "string"),
    url: str(r.url) ?? "",
    match: arr(r.match).filter((f): f is string => typeof f === "string"),
  };
}
const rowsOf = (x: unknown): ToolRow[] => arr(x).map(rowOf).filter((r): r is ToolRow => r !== null);

export function ToolRowCard({ r, onOpen, avoid }: { r: ToolRow; onOpen: () => void; avoid: RuleId[] }) {
  const navigate = useNavigate();
  const { markRecent, rules } = useAppData();
  const p = useProductMap().get(r.id);
  // 화면이 가진 제품이면 지금 켠 내 기준으로 다시 판정한다(답을 받은 뒤 기준을 바꿨을 수 있다).
  // 그 질문에서만 뺀 조건(avoid: 「향료 없는 토너」)은 답의 글과 카드가 어긋나지 않게 같이 얹는다
  const j = p ? judge(p, avoid.length ? new Set<RuleId>([...rules, ...avoid]) : rules) : null;
  const level: Level = j ? j.level : r.level;
  const found = j ? j.found.map((f) => f.rule.label) : r.found.map(ruleLabel);
  // 연구로 확인된 함량 밖이면 순위를 내리지 않고 * 만 붙인다
  const why = [
    ...found,
    r.match.length ? `${r.match.slice(0, 3).join(", ")} 들어 있음` : null,
    r.amount ? r.amount + (r.outOfRange ? "*" : "") : null,
    r.perMl != null ? perMlText(r.perMl) : null,
  ].filter(Boolean).join(" · ") || "걸리는 성분 없음";
  return (
    <button
      type="button"
      className={"row" + (level === "out" ? " dim" : "")}
      onClick={() => {
        markRecent(r.id);
        onOpen();
        navigate(`/product/${r.id}`);
      }}
    >
      {p ? <Art p={p} /> : <span className="art" aria-hidden="true" />}
      <span className="tx">
        <span className="nm">{r.name}</span>
        <span className="meta">
          <Stamp level={level} />
          <span>{why}</span>
        </span>
      </span>
      <span className="pr">{won(r.price)}</span>
    </button>
  );
}

/** 도구 결과의 avoid(이번 질문에서만 뺀 조건의 기준 id). 아는 기준만 */
const avoidOf = (x: unknown): RuleId[] => arr(x).filter((id): id is RuleId => typeof id === "string" && isRuleId(id));
const NO_AVOID: RuleId[] = [];

function Rows({ label, rows, onOpen, avoid = NO_AVOID }: { label: string; rows: ToolRow[]; onOpen: () => void; avoid?: RuleId[] }) {
  if (!rows.length) return null;
  return (
    <div className="tool-block">
      <div className="tool-h">{label}</div>
      <div className="list" aria-label={label}>
        {rows.map((r) => <ToolRowCard key={r.id} r={r} onOpen={onOpen} avoid={avoid} />)}
      </div>
    </div>
  );
}

const MAX_ROWS = 5;
const cap = (rows: ToolRow[]) => rows.slice(0, MAX_ROWS);
/** 머리의 「○개 중 5개」. 전체 개수(total)는 도구가 준 값을 쓴다: 목록에는 12개까지만 실려서 줄 수로 세면 답의 글과 숫자가 달라진다 */
const more = (rows: ToolRow[], total?: number | null) => {
  const all = Math.max(total ?? 0, rows.length);
  return all > MAX_ROWS ? ` (${all}개 중 ${MAX_ROWS}개)` : "";
};
/** 보인 줄 가운데 연구로 확인된 함량 밖인 것이 있으면 * 설명 */
const rangeNote = (shown: ToolRow[]) => (shown.some((r) => r.outOfRange) ? <p className="note">{OUT_OF_RANGE_NOTE}</p> : null);

interface RoutineItem {
  id: string;
  name: string;
  why: string;
  days: string;
}
function itemOf(x: unknown): RoutineItem | null {
  if (!x || typeof x !== "object") return null;
  const r = x as Record<string, unknown>;
  const id = str(r.id), name = str(r.name);
  return id && name ? { id, name, why: str(r.why) ?? "", days: str(r.days) ?? "" } : null;
}
const isCombo = (x: unknown): x is Combo & { productIds: string[] } => {
  if (!x || typeof x !== "object") return false;
  const c = x as Record<string, unknown>;
  return typeof c.id === "string" && typeof c.a === "string" && Array.isArray(c.productIds) &&
    c.productIds.every((i) => typeof i === "string");
};

/** 도구 카드 하나가 그리다 실패해도 시트·앱이 죽지 않게 */
export class ToolBoundary extends Component<{ children: ReactNode }, { broken: boolean }> {
  state = { broken: false };
  static getDerivedStateFromError() {
    return { broken: true };
  }
  render() {
    return this.state.broken ? <p className="note">{TOOL_BROKEN}</p> : this.props.children;
  }
}

/** 도구 이름과 output(JSON 글)을 받아 제품 카드·표로. 그릴 것이 없는 도구(근거 찾기 등)는 null */
export function ToolPart(props: { name: string; output: unknown; onOpen: () => void }) {
  return (
    <ToolBoundary>
      <ToolBody {...props} />
    </ToolBoundary>
  );
}

function ToolBody({ name, output, onOpen }: { name: string; output: unknown; onOpen: () => void }) {
  const map = useProductMap();
  if (!["findProducts", "findCategory", "getProduct", "checkRoutine"].includes(name)) return null;
  let v: unknown;
  try {
    v = typeof output === "string" ? JSON.parse(output) : output;
  } catch {
    return <p className="note">{TOOL_BROKEN}</p>;
  }
  if (!v || typeof v !== "object" || Array.isArray(v)) return <p className="note">{TOOL_BROKEN}</p>;
  const o = v as Record<string, unknown>;
  // 도구가 실패하면 { error } 를 준다. 서버 글을 그대로 쓰지 않고 다음에 할 일을 말한다
  if (typeof o.error === "string") return <p className="note">{TOOL_FAILED}</p>;

  if (name === "findProducts") {
    const groups = arr(o.groups).flatMap((g) => {
      if (!g || typeof g !== "object") return [];
      const x = g as Record<string, unknown>;
      return [{
        cat: str(x.cat) ?? "",
        form: str(x.form),
        known: rowsOf(x.known),
        unknown: rowsOf(x.unknown),
        knownTotal: num(x.knownTotal),
        unknownTotal: num(x.unknownTotal),
      }];
    });
    const others = rowsOf(o.others);
    if (!groups.some((g) => g.known.length || g.unknown.length) && !others.length) {
      return <p className="note">이 성분이 든 제품을 찾지 못했어요. 성분 이름을 다르게 적어 다시 물어봐 주세요.</p>;
    }
    const shown = [...groups.flatMap((g) => [...cap(g.known), ...cap(g.unknown)]), ...cap(others)];
    const avoid = avoidOf(o.avoid);
    return (
      <div className="tool-card">
        {groups.map((g, i) => (
          <div key={`${g.cat}-${g.form}-${i}`}>
            <Rows label={`${g.cat}${g.form ? ` · ${g.form}` : ""}${more(g.known, g.knownTotal)}`} rows={cap(g.known)} onOpen={onOpen} avoid={avoid} />
            <Rows label={`${g.cat} · 함량 모름${more(g.unknown, g.unknownTotal)}`} rows={cap(g.unknown)} onOpen={onOpen} avoid={avoid} />
          </div>
        ))}
        <Rows label={`이 성분이 든 제품${more(others, num(o.othersTotal))}`} rows={cap(others)} onOpen={onOpen} avoid={avoid} />
        {rangeNote(shown)}
      </div>
    );
  }
  if (name === "findCategory") {
    const cat = str(o.cat) ?? "";
    const [pass, cut, out] = (["pass", "cut", "out"] as const).map((k) => rowsOf(o[k]));
    if (!pass.length && !cut.length && !out.length) return <p className="note">이 종류의 제품을 찾지 못했어요. 토너, 세럼, 크림처럼 종류 이름으로 다시 물어봐 주세요.</p>;
    const avoid = avoidOf(o.avoid);
    // 이번 질문에서 뺀 조건이 있으면 머리에 적는다(「토너 · 향료·착향제·에센셜오일 없음 · 통과」)
    const cond = arr(o.applied).filter((x): x is string => typeof x === "string" && x.length > 0);
    // 고민으로 고른 목록이면 그 고민을 적는다(「얼굴에 바르는 제품 · 건조·붉은기 고민 성분」)
    const concern = o.concern && typeof o.concern === "object"
      ? arr((o.concern as Record<string, unknown>).names).filter((x): x is string => typeof x === "string")
      : [];
    const avoided = cond.filter((x) => !x.includes("고민에 쓰는 성분"));
    const head = [cat, concern.length ? `${concern.join("·")} 고민 성분` : "", avoided.length ? `${avoided.join("·")} 없음` : ""]
      .filter(Boolean).join(" · ");
    return (
      <div className="tool-card">
        <Rows label={`${head} · 통과${more(pass, num(o.passTotal))}`} rows={cap(pass)} onOpen={onOpen} avoid={avoid} />
        <Rows label={`${cat} · 감점${more(cut, num(o.cutTotal))}`} rows={cap(cut)} onOpen={onOpen} avoid={avoid} />
        <Rows label={`${cat} · 제외${more(out, num(o.outTotal))}`} rows={cap(out)} onOpen={onOpen} avoid={avoid} />
        {rangeNote([...cap(pass), ...cap(cut), ...cap(out)])}
      </div>
    );
  }
  if (name === "getProduct") {
    if (o.notFound) return <p className="note">그 제품은 아직 스킨디깅에 없어요. 전성분을 붙여 넣으면 바로 확인해요.</p>;
    const p = rowOf(o.product);
    if (!p) return <p className="note">{TOOL_BROKEN}</p>;
    return (
      <div className="tool-card">
        <Rows label="제품" rows={[p]} onOpen={onOpen} />
        {rangeNote([p])}
      </div>
    );
  }
  // checkRoutine
  const am = arr(o.am).map(itemOf).filter((x): x is RoutineItem => x !== null);
  const pm = arr(o.pm).map(itemOf).filter((x): x is RoutineItem => x !== null);
  const combos = arr(o.combos).filter(isCombo);
  if (!am.length && !pm.length) return <p className="note">내 루틴에 제품을 담으면 아침·저녁 순서를 짜 줘요.</p>;
  return (
    <div className="tool-card">
      <table className="rt-table">
        <thead>
          <tr>
            <th scope="col">시간</th>
            <th scope="col">제품</th>
            <th scope="col">이유</th>
          </tr>
        </thead>
        <tbody>
          {([["아침", am], ["저녁", pm]] as const).flatMap(([slot, items]) =>
            items.map((it, i) => (
              <tr key={`${slot}-${it.id}`}>
                <td>{i === 0 ? slot : ""}</td>
                <td>{it.name}</td>
                <td>{[it.why, it.days].filter(Boolean).join(" · ")}</td>
              </tr>
            ))
          )}
        </tbody>
      </table>
      {combos.map((c) => (
        <ComboCard
          key={c.id}
          c={c}
          keys={c.productIds.map((id) => map.get(id)).filter((p) => p !== undefined)}
          names={map}
        />
      ))}
    </div>
  );
}
