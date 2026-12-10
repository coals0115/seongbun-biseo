// 톤 고민 답에 붙는 것: 되묻기 선택지, 근거 한 줄과 「근거 보기」, 「제품 가성비로 보기」
import { ToolRowCard, type ToolRow } from "./parts";

export interface ToneData {
  options: string[];
  card?: {
    strength?: string;
    caveat?: string;
    detail: string[];
    links: { label: string; url: string }[];
    products?: {
      confirmed: Omit<ToolRow, "match">[];
      functional: Omit<ToolRow, "match">[];
      confirmedTotal: number;
      functionalTotal: number;
    };
  };
}

function List({ label, rows, total }: { label: string; rows: Omit<ToolRow, "match">[]; total: number }) {
  if (!rows.length) return null;
  const head = total > rows.length ? `${label} (${total}개 중 ${rows.length}개)` : label;
  return (
    <div className="tool-block">
      <div className="tool-h">{head}</div>
      <div className="list" aria-label={head}>
        {rows.map((r) => <ToolRowCard key={r.id} r={{ ...r, match: [] }} onOpen={() => {}} avoid={[]} />)}
      </div>
    </div>
  );
}

export function TonePart({ d, onPick, disabled }: { d: ToneData; onPick: (label: string) => void; disabled: boolean }) {
  const { options = [], card } = d;
  const p = card?.products;
  return (
    <>
      {options.length
        ? (
          <div className="sugg" role="group" aria-label="답 고르기">
            {options.map((o) => <button key={o} type="button" disabled={disabled} onClick={() => onPick(o)}>{o}</button>)}
          </div>
        )
        : null}
      {card
        ? (
          <div className="tone-card">
            {card.strength ? <p className="note">근거 {card.strength} · {card.caveat}</p> : null}
            <details>
              <summary>근거 보기</summary>
              <div className="msg bot">
                {card.detail.map((x, i) => <p key={i}>{x}</p>)}
                {card.links.map((l) => (
                  <p key={l.url + l.label}><a className="src" href={l.url} target="_blank" rel="noopener noreferrer">{l.label}</a></p>
                ))}
              </div>
            </details>
            {p
              ? (
                <details>
                  <summary>제품 가성비로 보기</summary>
                  <div className="tool-card">
                    <p className="note">세럼·에센스·앰플 중에서 ml당 가격이 싼 순서로 보여 드려요.</p>
                    <List label="5% 이상이 적힌 제품 · 연구와 같은 5% 먼저" rows={p.confirmed} total={p.confirmedTotal} />
                    <List label="기능성 표시만 있는 제품 · 정확한 함량 모름" rows={p.functional} total={p.functionalTotal} />
                    {p.confirmed.some((r) => r.outOfRange) ? <p className="note">* 이 함량으로 한 연구 없음</p> : null}
                    {!p.confirmed.length && !p.functional.length ? <p className="note">내 기준에 맞는 제품을 찾지 못했어요.</p> : null}
                  </div>
                </details>
              )
              : null}
          </div>
        )
        : null}
    </>
  );
}
