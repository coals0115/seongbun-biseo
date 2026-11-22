// 물어보기 답의 파트별 그리기. 제품·판정은 도구 결과 파트에서만 카드로 만든다
// (LLM 글 속 제품 이름은 카드로 만들지 않는다)
import { useNavigate } from "react-router-dom";
import { RULES, SAFETY, type Combo } from "@core/mod.ts";
import { useAppData, useProductMap } from "../state";
import { Art } from "../components/Art";
import { ComboCard } from "../components/ComboCard";
import { perMlText, Stamp, won, type Level } from "../components/verdict";
import type { ShownText } from "./ground";

export function TextBubble({ t }: { t: ShownText }) {
  const lines = t.text.split(/\n+/).filter((l) => l.trim());
  return (
    <div className={"msg bot" + (t.state === "checking" ? " checking" : "")} aria-busy={t.state === "checking"}>
      {lines.length ? lines.map((l, i) => <p key={i}>{l}</p>) : <p>…</p>}
      {t.state === "checking" ? <span className="chk-tag">근거 확인 중</span> : null}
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

/** 처치 판정표 카드. 자세한 내용은 처치 화면으로 */
export function CarePart({ d, onOpen }: { d: CareData; onOpen: () => void }) {
  const navigate = useNavigate();
  return (
    <div className="msg bot care-card" aria-label={`처치 · ${d.title}`}>
      <p>
        <b>{d.title}</b>
      </p>
      {d.doctor
        ? (
          <div className="doctor">
            <b>피부과로 가세요</b>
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
          처치 화면에서 자세히 보기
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
}

const RULE_LABEL = new Map([...SAFETY, ...RULES].map((r) => [r.id as string, r.label]));

function ToolRowCard({ r, onOpen }: { r: ToolRow; onOpen: () => void }) {
  const navigate = useNavigate();
  const { markRecent } = useAppData();
  const p = useProductMap().get(r.id);
  const why = r.found.length
    ? r.found.map((f) => RULE_LABEL.get(f) ?? f).join(" · ")
    : [r.amount ? r.amount + (r.outOfRange ? "*" : "") : null, r.perMl != null ? perMlText(r.perMl) : null]
      .filter(Boolean).join(" · ") || "걸리는 성분 없음";
  return (
    <button
      type="button"
      className={"row" + (r.level === "out" ? " dim" : "")}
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
          <Stamp level={r.level} />
          <span>{why}</span>
        </span>
      </span>
      <span className="pr">{won(r.price)}</span>
    </button>
  );
}

function Rows({ label, rows, onOpen }: { label: string; rows: ToolRow[]; onOpen: () => void }) {
  if (!rows.length) return null;
  return (
    <div className="tool-block">
      <div className="tool-h">{label}</div>
      <div className="list" aria-label={label}>
        {rows.map((r) => <ToolRowCard key={r.id} r={r} onOpen={onOpen} />)}
      </div>
    </div>
  );
}

const MAX_ROWS = 5;
const cap = (rows: ToolRow[]) => rows.slice(0, MAX_ROWS);
const more = (rows: ToolRow[]) => (rows.length > MAX_ROWS ? ` (${rows.length}개 중 ${MAX_ROWS}개)` : "");

interface RoutineItem {
  id: string;
  name: string;
  why: string;
  days: string;
}

/** 도구 이름과 output(JSON 글)을 받아 제품 카드·표로. 그릴 것이 없는 도구(근거 찾기 등)는 null */
export function ToolPart({ name, output, onOpen }: { name: string; output: unknown; onOpen: () => void }) {
  const map = useProductMap();
  let v: Record<string, unknown>;
  try {
    v = typeof output === "string" ? JSON.parse(output) : output as Record<string, unknown>;
  } catch {
    return null;
  }
  if (!v || typeof v !== "object") return null;
  if (typeof v.error === "string") return <p className="note">{v.error}</p>;

  if (name === "findProducts") {
    const groups = (v.groups ?? []) as { cat: string; form: string | null; known: ToolRow[]; unknown: ToolRow[] }[];
    const others = (v.others ?? []) as ToolRow[];
    if (!groups.length && !others.length) return <p className="note">이 성분이 든 제품을 찾지 못했어요.</p>;
    return (
      <div className="tool-card">
        {groups.map((g) => (
          <div key={`${g.cat}-${g.form}`}>
            <Rows label={`${g.cat}${g.form ? ` · ${g.form}` : ""}${more(g.known)}`} rows={cap(g.known)} onOpen={onOpen} />
            <Rows label={`${g.cat} · 함량 모름${more(g.unknown)}`} rows={cap(g.unknown)} onOpen={onOpen} />
          </div>
        ))}
        <Rows label={`이 성분이 든 제품${more(others)}`} rows={cap(others)} onOpen={onOpen} />
        {groups.some((g) => g.known.some((r) => r.outOfRange))
          ? <p className="note">* 이 함량 연구 없음</p>
          : null}
      </div>
    );
  }
  if (name === "findCategory") {
    const cat = String(v.cat ?? "");
    const [pass, cut, out] = (["pass", "cut", "out"] as const).map((k) => (v[k] ?? []) as ToolRow[]);
    return (
      <div className="tool-card">
        <Rows label={`${cat} · 통과${more(pass)}`} rows={cap(pass)} onOpen={onOpen} />
        <Rows label={`${cat} · 감점${more(cut)}`} rows={cap(cut)} onOpen={onOpen} />
        <Rows label={`${cat} · 제외${more(out)}`} rows={cap(out)} onOpen={onOpen} />
      </div>
    );
  }
  if (name === "getProduct") {
    if (v.notFound) return <p className="note">그 제품을 모아 둔 목록에서 찾지 못했어요.</p>;
    const p = v.product as ToolRow | undefined;
    return p ? <div className="tool-card"><Rows label="제품" rows={[p]} onOpen={onOpen} /></div> : null;
  }
  if (name === "checkRoutine") {
    const am = (v.am ?? []) as RoutineItem[];
    const pm = (v.pm ?? []) as RoutineItem[];
    const combos = (v.combos ?? []) as (Combo & { productIds: string[] })[];
    if (!am.length && !pm.length) return <p className="note">화장대가 비어 있어 루틴을 짤 제품이 없어요.</p>;
    return (
      <div className="tool-card">
        <table className="rt-table">
          <thead>
            <tr>
              <th scope="col">때</th>
              <th scope="col">제품</th>
              <th scope="col">왜</th>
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
  return null;
}
