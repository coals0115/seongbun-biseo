// 고민 고르기·피하고 싶은 것 (프로토타입 concernSeg·concernPicker·avoidPicker)
import { useState, type CSSProperties } from "react";
import { activeRules, AVOID, CONCERN, concernsFromText, type ConcernId } from "@core/mod.ts";
import { useAppData, type AppData } from "../state";

export const CONCERN_IDS = Object.keys(CONCERN) as ConcernId[];
export const SAVE_FAIL = "저장하지 못했어요. 다시 눌러 주세요";

export function concernName(c: ConcernId, refs: AppData["refs"]): string {
  return CONCERN[c].t + (refs[c] ? ` · ${refs[c]}` : "");
}

/** 고민 켜고 끄기. 여드름은 면포 유발 감점 규칙과 묶여 있다(프로토타입 setConcern) */
export function useConcernToggle() {
  const { concerns, setConcerns, setRule, setRef } = useAppData();
  return async (c: ConcernId, on: boolean, base: ConcernId[] = concerns) => {
    const next = on ? [...new Set([...base, c])] : base.filter((x) => x !== c);
    const jobs: Promise<void>[] = [setConcerns(CONCERN_IDS.filter((x) => next.includes(x)))];
    if (!on) jobs.push(setRef(c, null));
    if (c === "acne") jobs.push(setRule("come", on));
    await Promise.all(jobs);
  };
}

export function ConcernSeg({ onError }: { onError?: () => void }) {
  const { concerns } = useAppData();
  const toggle = useConcernToggle();
  return (
    <div className="seg" role="group" aria-label="내 고민">
      {CONCERN_IDS.map((c) => {
        const on = concerns.includes(c);
        return (
          <button
            key={c}
            type="button"
            aria-pressed={on}
            onClick={() => void toggle(c, !on).catch(() => onError?.())}
          >
            {CONCERN[c].t}
          </button>
        );
      })}
    </div>
  );
}

/** 칩 + 되묻기: 칩을 고르면 그 고민만 한 번 더 좁히고, 칩에 없는 고민은 직접 적는다 */
export function ConcernPicker({ style }: { style?: CSSProperties }) {
  const { concerns, refs, setRef, setConcerns, setRule } = useAppData();
  const [msg, setMsg] = useState("");
  const [v, setV] = useState("");
  const fail = () => setMsg(SAVE_FAIL);
  return (
    <div className="cpick" style={style}>
      <ConcernSeg onError={fail} />
      {CONCERN_IDS.filter((c) => concerns.includes(c) && CONCERN[c].q).map((c) => {
        const C = CONCERN[c];
        return (
          <div className="refine" key={c}>
            <span>{C.t} · {C.q}</span>
            <div className="seg">
              {(C.ref ?? []).map((lab) => (
                <button
                  key={lab}
                  type="button"
                  aria-pressed={refs[c] === lab}
                  onClick={() => void setRef(c, refs[c] === lab ? null : lab).catch(fail)}
                >
                  {lab}
                </button>
              ))}
            </div>
          </div>
        );
      })}
      <form
        className="freeform"
        onSubmit={(e) => {
          e.preventDefault();
          const t = v.trim();
          if (!t) return;
          const got = concernsFromText(t);
          if (!got.length) {
            setMsg(`‘${t}’는 아직 이해하지 못했어요. 어디가 어떤지 적어 주세요. 예: 볼이 자주 빨개져요`);
            return;
          }
          const ids = got.map((g) => g.id);
          const nextRefs = { ...refs };
          const next = CONCERN_IDS.filter((x) => concerns.includes(x) || ids.includes(x));
          const jobs = [setConcerns(next)];
          for (const g of got) {
            if (g.ref) {
              nextRefs[g.id] = g.ref;
              jobs.push(setRef(g.id, g.ref));
            }
          }
          if (ids.includes("acne")) jobs.push(setRule("come", true));
          setMsg(`‘${t}’를 ${ids.map((c) => concernName(c, nextRefs)).join(", ")}(으)로 이해했어요.`);
          setV("");
          Promise.all(jobs).catch(fail);
        }}
      >
        <input
          placeholder="다른 고민 직접 적기 (예: 턱에 자꾸 나요)"
          aria-label="다른 고민 적기"
          autoComplete="off"
          value={v}
          onChange={(e) => setV(e.target.value)}
        />
        <button type="submit">추가</button>
      </form>
      {msg ? <p className="live" aria-live="polite">{msg}</p> : null}
    </div>
  );
}

/** 피하고 싶은 것: 성분 이름 대신 사용자 말로 고르고, 고르면 실제 규칙으로 바뀐 걸 보여 준다 */
export function AvoidPicker() {
  const { rules, setRule } = useAppData();
  const [err, setErr] = useState(false);
  const on = activeRules(rules).filter((r) => !r.locked);
  return (
    <div className="cpick">
      <div className="seg" role="group" aria-label="피하고 싶은 것">
        {AVOID.map(({ rule, text }) => {
          const has = rules.has(rule);
          return (
            <button
              key={rule}
              type="button"
              aria-pressed={has}
              onClick={() => {
                setErr(false);
                setRule(rule, !has).catch(() => setErr(true));
              }}
            >
              {text}
            </button>
          );
        })}
      </div>
      <p className="note" style={{ margin: 0 }}>
        {on.length
          ? `내 기준: ${on.map((r) => (r.id.startsWith("x:") ? r.sub : r.label)).join(" · ")}. 성분 목록은 내 기준 탭에서 볼 수 있어요.`
          : "성분 이름을 몰라도 괜찮아요. 고르면 피할 성분 목록으로 저장해요. 없으면 건너뛰세요."}
      </p>
      {err ? <p className="live" aria-live="polite">{SAVE_FAIL}</p> : null}
    </div>
  );
}
