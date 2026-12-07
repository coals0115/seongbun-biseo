// 전성분(설계서 4.3의 7번, 4.8의 5번): 제품 화면에서는 접어 두고 걸리는 성분·맞는 성분 이름만 미리 보인다.
// 펼치면 전성분 글(걸린 것은 색, 눈여겨볼 것은 굵게), 범례, 성분 구성이 나온다. 전성분 확인에서는 펼쳐 둔다
import { Fragment } from "react";
import type { RuleId } from "@core/mod.ts";
import { Fold } from "../layout";
import { PurposeSummary } from "../PurposeSummary";
import { ingKind } from "../verdict";

/** 접힌 줄에 이름으로 적는 수. 넘으면 「외 N개」 */
const PEEK = 4;

const SUFFIX = { out: ", 제외 기준", cut: ", 감점 기준", good: ", 눈여겨볼 성분", "": "" } as const;

function peek(names: string[]): string {
  return names.length > PEEK ? `${names.slice(0, PEEK).join(", ")} 외 ${names.length - PEEK}개` : names.join(", ");
}

export function InciPanel(
  { inci, rules, mine, dim, pct, defaultOpen, onPick }: {
    inci: string[];
    rules: ReadonlySet<RuleId>;
    /** 내 고민에 쓰는 성분(전성분에 적힌 이름) */
    mine?: ReadonlySet<string>;
    /** 흐리게 둘 이름(전성분 확인에서 한글 이름을 못 찾은 영문 이름) */
    dim?: ReadonlySet<string>;
    /** 글에 적혀 있던 함량(전성분 확인) */
    pct?: Record<string, number>;
    defaultOpen?: boolean;
    onPick: (name: string) => void;
  },
) {
  const kinds = inci.map((i) => ingKind(i, rules) || (mine?.has(i) ? "good" : ""));
  const bad = [...new Set(inci.filter((_, ix) => kinds[ix] === "out" || kinds[ix] === "cut"))];
  const worst = kinds.includes("out") ? "out" : "cut";
  const good = [...new Set(inci.filter((i) => mine?.has(i)))];
  const summary = bad.length || good.length
    ? (
      <>
        {bad.length ? <span className="inci-peek">걸리는 것 <b className={worst}>{peek(bad)}</b></span> : null}
        {good.length ? <span className="inci-peek">맞는 것 <b>{peek(good)}</b></span> : null}
      </>
    )
    : "펼치면 성분마다 설명을 볼 수 있어요";
  return (
    <Fold title={`전성분 ${inci.length}개`} summary={summary} defaultOpen={defaultOpen}>
      <p className="note inci-hint">성분을 누르면 설명을 볼 수 있어요</p>
      <div className="inci">
        {inci.map((i, ix) => {
          const k = kinds[ix];
          const faint = dim?.has(i);
          const amount = pct?.[i];
          return (
            <Fragment key={`${i}-${ix}`}>
              <button
                type="button"
                className={k}
                style={faint ? { opacity: .5 } : undefined}
                aria-label={i + (amount == null ? "" : ` ${amount}%`) + SUFFIX[k] + (faint ? ", 한글 이름을 못 찾았어요" : "")}
                onClick={() => onPick(i)}
              >
                {i}
                {amount == null ? null : <small> {amount}%</small>}
              </button>{" "}
            </Fragment>
          );
        })}
      </div>
      <div className="legend">
        <span><i style={{ color: "var(--out)" }}>빨강</i> 제외 기준</span>
        <span><i style={{ color: "var(--cut)" }}>주황</i> 감점 기준</span>
        <span><i style={{ color: "var(--mine)" }}>파랑</i> 눈여겨볼 성분</span>
      </div>
      <PurposeSummary inci={inci} onPick={onPick} />
    </Fold>
  );
}
