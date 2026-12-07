// 성분 설명 시트. 맨 위에 쉬운 한 줄을 크게 보여 주고, 성분 사전 원문(정의·사전에 적힌 「하는 일」·출처)은 「자세히」로 접어 둔다.
// 쉬운 한 줄은 성분 설명(ING)이 있으면 그것, 없으면 사전의 「하는 일」을 쉬운 말로 바꾼 것(purposeEasy), 그것도 없으면 이름 끝말에서 알 수 있는 것.
// 근거 정리가 있는 성분은 그 한 줄과 근거 세기를 바로 아래에 붙인다(성분 화면 머리와 같은 글)
import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { activeRules, AVOID, commonNameOf, formIndex, ING, ruleMatches, RULES, TOPIC, topicOfInci, type Rule } from "@core/mod.ts";
import { useIngInfo } from "../data/ingInfo";
import { easyFromName, easyPurposes } from "../data/purposeEasy";
import { useAppData } from "../state";
import { glosser, ingLabel } from "../lib/words";
import { Sheet } from "./layout";
import { GR, Grade } from "./verdict";

const FRAG = RULES.find((r) => r.id === "frag");

/**
 * 이 전성분 표기의 근거 정리 주제 id. 주제의 `inci` 에 든 표기이거나, 가성비 주제(비타민C·레티놀·나이아신아마이드)의 한 형태일 때.
 * 유도체(에틸아스코빌에텔)와 다른 형태(레티날)도 그 주제의 근거 표가 따로 다루므로 같은 주제로 본다
 */
export function topicIdFor(name: string): string | null {
  const direct = topicOfInci(name);
  if (direct) return direct;
  const f = formIndex(name);
  return f ? Object.keys(TOPIC).find((k) => TOPIC[k].act === f.act) ?? null : null;
}

/** 걸린 기준을 내 말로: 제외 기준은 「피하기로 한」, 감점 기준은 「피하고 싶은」, 끌 수 없는 안전 규칙은 따로 */
export function ruleHitText(rule: Rule): string {
  if (rule.locked) return `항상 보는 안전 규칙에 걸리는 성분이에요(${rule.label})`;
  // 「(향료·착향제·에센셜오일 제외)」처럼 기준 이름을 괄호에 넣으면 「이것들은 빼고」로 읽힌다. 내가 고른 문구로 적는다
  const mine = AVOID.find((a) => a.rule === rule.id)?.text;
  const head = `${rule.kind === "out" ? "내가 피하기로 한" : "내가 피하고 싶은"} 성분이에요`;
  // 내가 직접 넣은 성분이면 덧붙일 말이 없다
  return rule.id.startsWith("x:") ? head : `${head} · ${mine ?? rule.label}`;
}

/**
 * 사전의 「하는 일」에서 뽑은 쉬운 한 줄. 성분 화면 머리와 이 시트가 같이 쓴다.
 * `rest` 는 그 밖의 일(묶음 이름), `hair` 는 머리카락용 제품에서 하는 일
 */
export function easyLead(name: string, purpose: string | null | undefined) {
  const ps = easyPurposes(purpose);
  const lead = ps.main[0] ?? null;
  return {
    line: lead ? lead.easy : ps.hair.length ? `머리카락용 제품에서 ${ps.hair[0].easy}` : easyFromName(name, !!FRAG && ruleMatches(FRAG, name)),
    /** 한 줄이 「하는 일」에서 왔나(이름 끝말로 만든 것이면 false) */
    fromPurpose: !!lead || ps.hair.length > 0,
    lead,
    main: ps.main,
    hair: ps.hair,
  };
}

export function IngredientSheet({ name, onClose }: { name: string; onClose: () => void }) {
  const { rules } = useAppData();
  const navigate = useNavigate();
  const { info, loading, failed } = useIngInfo(name);
  const [more, setMore] = useState(false);
  const d = ING[name];
  const hit = activeRules(rules).find((r) => ruleMatches(r, name));
  const topicId = topicIdFor(name);
  const T = topicId ? TOPIC[topicId] : null;
  const e = easyLead(name, info?.purpose);
  // 맨 위 한 줄에 쓴 「하는 일」은 아래 「이런 일로도 넣어요」에서 뺀다
  const lead = d ? null : e.lead;
  // 얼굴·몸에 바르는 제품에서는 뜻이 적은 일(변성제의 맛 없애기, 치약·스프레이용)은 요약 줄에서 뺀다. 원문은 「자세히」에 남는다
  const faceMain = e.main.filter((p) => !p.etc);
  const rest = [...new Set(faceMain.filter((p) => p !== lead).map((p) => p.group))].filter((g) => g !== lead?.group);
  // 「자세히」 안에서 원문보다 먼저 보여 줄 쉬운 말(사전의 「하는 일」을 바꾼 것)
  const easyAll = [...faceMain.map((p) => p.easy), ...e.hair.map((p) => `머리카락용 제품에서 ${p.easy}`)];
  const hair = e.hair.map((p) => p.group);
  const hasDict = !!info && !!(info.en || info.purpose || info.definition || info.source);
  const g = glosser();
  return (
    <Sheet title={ingLabel(name, commonNameOf(name))} onClose={onClose}>
      {d
        ? (
          <>
            <p className="ing-big">{d.text}</p>
            <div className="ing-src">
              <span className="cite">{d.source}</span>
              {d.grade ? <Grade n={d.grade} text={GR[d.grade]} /> : null}
            </div>
          </>
        )
        : lead
        ? <p className="ing-big">{lead.easy}</p>
        : e.hair.length
        ? <p className="ing-big">{e.line}</p>
        : loading
        ? <p className="ing-plain">성분 사전에서 찾는 중이에요.</p>
        : e.line
        ? (
          <>
            <p className="ing-big">{e.line}</p>
            <p className="ing-small">
              {failed ? "성분 사전을 불러오지 못했어요. 잠시 뒤 다시 눌러 주세요." : "왜 넣는지는 성분 사전에 아직 설명이 없어요."}
            </p>
          </>
        )
        : (
          <p className="ing-plain">
            {failed
              ? "성분 사전을 불러오지 못했어요. 잠시 뒤 다시 눌러 주세요."
              : info
              ? "쉬운 설명이 아직 없어요. 성분 사전에 적힌 내용은 「자세히」에서 볼 수 있어요."
              : "성분 사전에 아직 설명이 없는 성분이에요."}
          </p>
        )}
      {(d ? faceMain.length : rest.length)
        ? <p className="ing-small">{d ? "제품에서 하는 일" : "이런 일로도 넣어요"}: {(d ? [...new Set(faceMain.map((p) => p.group))] : rest).join(", ")}</p>
        : null}
      {hair.length && (d || lead) ? <p className="ing-small">머리카락용 제품에서는: {hair.join(", ")}</p> : null}
      {d && failed ? <p className="note" style={{ margin: 0 }}>성분 사전을 불러오지 못했어요. 잠시 뒤 다시 눌러 주세요.</p> : null}
      {/* 성분 설명이 근거 세기까지 말했으면(나이아신아마이드) 같은 말을 되풀이하지 않는다 */}
      {T && !d?.grade
        ? (
          <div className="callout">
            <span>{g(T.line)}</span>
            <Grade n={T.home[0]} text={T.home[1]} />
          </div>
        )
        : null}
      {hit
        ? (
          <div className="callout">
            <span>{ruleHitText(hit)}</span>
          </div>
        )
        : null}
      {hasDict
        ? (
          <>
            <button type="button" className="how" aria-expanded={more} onClick={() => setMore(!more)}>
              {more ? "자세히 접기" : "자세히"}
            </button>
            {more
              ? (
                <>
                  {/* 쉬운 말 먼저, 성분 사전 원문(영어 기능 이름을 옮긴 말)은 그 뒤에 */}
                  {easyAll.length ? <p className="ing-small">하는 일: {easyAll.map((x) => x + ".").join(" ")}</p> : null}
                  {info?.en ? <p className="ing-small">영문 이름: {info.en}</p> : null}
                  {info?.purpose || info?.definition ? <p className="ing-small">아래는 성분 사전 원문이에요.</p> : null}
                  {info?.purpose ? <p className="ing-small">사전에 적힌 하는 일(원문): {info.purpose}</p> : null}
                  {info?.definition ? <p className="ing-small">사전의 정의(원문): {info.definition}</p> : null}
                  {info?.source ? <span className="cite" style={{ whiteSpace: "normal" }}>{info.source}</span> : null}
                </>
              )
              : null}
          </>
        )
        : null}
      <button
        type="button"
        className="btn-line ing-go"
        onClick={() => {
          onClose();
          navigate(`/ing/${encodeURIComponent(name)}`);
        }}
      >
        {T ? "근거와 이 성분이 든 제품 보기" : "이 성분이 든 제품 보기"}
      </button>
    </Sheet>
  );
}
