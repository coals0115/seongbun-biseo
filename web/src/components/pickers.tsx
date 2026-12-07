// 고민 고르기·피할 성분 묶음 (프로토타입 concernSeg·concernPicker·avoidPicker)
import { useState, type CSSProperties } from "react";
import { activeRules, AVOID, CONCERN, concernsFromText, RULES, type ConcernId, type RuleId } from "@core/mod.ts";
import { openAsk } from "../ask/open";
import { useAppData, type AppData } from "../state";

export const CONCERN_IDS = Object.keys(CONCERN) as ConcernId[];
export const SAVE_FAIL = "저장하지 못했어요. 다시 눌러 주세요.";

export function concernName(c: ConcernId, refs: AppData["refs"]): string {
  return CONCERN[c].t + (refs[c] ? ` · ${refs[c]}` : "");
}

/** 받침에 맞춰 「로/으로」를 붙인다(ㄹ 받침과 받침 없는 말은 「로」) */
export function withRo(word: string): string {
  const code = word.charCodeAt(word.length - 1) - 0xac00;
  if (code < 0 || code > 11171) return word + "(으)로";
  const jong = code % 28;
  return word + (jong === 0 || jong === 8 ? "로" : "으로");
}

/** 받침에 맞춰 「은/는」을 고른다 */
function eunNeun(word: string): string {
  const code = word.charCodeAt(word.length - 1) - 0xac00;
  if (code < 0 || code > 11171) return "은(는)";
  return code % 28 === 0 ? "는" : "은";
}

/** 긴 입력은 앞 20자만 되읽는다 */
const head = (t: string) => (t.length > 20 ? t.slice(0, 20) + "…" : t);

/**
 * 고민을 켤 때 같이 켜는 기준. 여드름은 면포 유발 감점, 붉은기·민감은 향 피하기(향료·에센셜오일은 자극·알레르기를 일으킬 수 있는 성분이라).
 * 고민 칩이 이 기준을 켰다는 것을 화면이 알린다
 */
export const CONCERN_RULE: Partial<Record<ConcernId, RuleId>> = { acne: "come", red: "frag", sens: "frag" };

/** 기준 이름(내 피부의 스위치와 같은 낱말) */
export const ruleLabel = (id: RuleId) => RULES.find((r) => r.id === id)?.label ?? id;

/** 이 고민들을 켤 때 새로 같이 켜야 하는 기준(이미 켜져 있으면 뺀다) */
export function rulesToAdd(ids: ConcernId[], rules: ReadonlySet<RuleId>): RuleId[] {
  const out = new Set<RuleId>();
  for (const c of ids) {
    const r = CONCERN_RULE[c];
    if (r && !rules.has(r)) out.add(r);
  }
  return [...out];
}

/**
 * 고민 켜고 끄기. 여드름을 켜면 면포 유발 감점, 붉은기·민감을 켜면 향 피하기를 같이 켠다(이미 켜져 있으면 그대로).
 * 끌 때는 규칙을 건드리지 않는다: 「트러블이 덜 나게 고르고 싶어요」를 직접 켠 사람의 선택까지 꺼지면 안 된다
 */
export function useConcernToggle() {
  const { concerns, rules, setConcerns, setRule, setRef } = useAppData();
  /** 돌려주는 값: 이번에 같이 켠 기준의 이름(없으면 null). 고민 칩이 내 기준을 말없이 바꾸지 않게 화면이 알린다 */
  return async (c: ConcernId, on: boolean, base: ConcernId[] = concerns): Promise<string | null> => {
    const next = on ? [...new Set([...base, c])] : base.filter((x) => x !== c);
    const jobs: Promise<void>[] = [setConcerns(CONCERN_IDS.filter((x) => next.includes(x)))];
    if (!on) jobs.push(setRef(c, null));
    const add = on ? rulesToAdd([c], rules) : [];
    for (const r of add) jobs.push(setRule(r, true));
    await Promise.all(jobs);
    return add.length ? add.map(ruleLabel).join(", ") : null;
  };
}
/** 고민을 골라서 기준이 같이 켜졌을 때 알리는 말 */
export const ruleAddedText = (label: string) => `${label}도 같이 켰어요. 내 피부에서 끌 수 있어요.`;

/** 고민 칩 8개. 홈·「내 피부에 맞춰 보기」·내 피부가 같이 쓴다. 누르는 즉시 저장한다 */
export function ConcernChips({ onError, onRule }: { onError?: () => void; /** 고민과 함께 기준이 켜졌을 때 */ onRule?: (label: string) => void }) {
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
            onClick={() => void toggle(c, !on).then((label) => label && onRule?.(label), () => onError?.())}
          >
            {CONCERN[c].t}
          </button>
        );
      })}
    </div>
  );
}

/** 옛 이름. 새 코드는 ConcernChips 를 쓴다 */
export const ConcernSeg = ConcernChips;

/** 칩 + 되묻기: 칩을 고르면 그 고민만 한 번 더 좁히고, 칩에 없는 고민은 직접 적는다 */
export function ConcernPicker({ style }: { style?: CSSProperties }) {
  const { concerns, refs, rules, setRef, setConcerns, setRule } = useAppData();
  // ask: 못 알아들은 말. 있으면 물어보기로 그대로 넘기는 버튼을 붙인다
  const [msg, setMsgState] = useState<{ text: string; ask?: string }>({ text: "" });
  const setMsg = (text: string, ask?: string) => setMsgState({ text, ask });
  const [v, setV] = useState("");
  const fail = () => setMsg(SAVE_FAIL);
  return (
    <div className="cpick" style={style}>
      <ConcernChips onError={fail} onRule={(label) => setMsg(ruleAddedText(label))} />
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
            // 잘라 읽은 글은 끝 글자가 낱말 중간이라 조사를 맞출 수 없어 「…」 뒤에는 「는」으로 둔다
            setMsg(`‘${head(t)}’${t.length > 20 ? "는" : eunNeun(t)} 아직 이해하지 못했어요. 어디가 어떤지 적어 주세요. 예: 볼이 자주 빨개져요`, t);
            return;
          }
          const ids = got.map((g) => g.id);
          const next = CONCERN_IDS.filter((x) => concerns.includes(x) || ids.includes(x));
          const jobs = [setConcerns(next)];
          for (const g of got) {
            if (g.ref) jobs.push(setRef(g.id, g.ref));
          }
          const add = rulesToAdd(ids, rules);
          for (const r of add) jobs.push(setRule(r, true));
          // 이번 문장에서 읽은 갈래만 말한다(앞서 저장된 갈래를 지금 읽은 것처럼 보이지 않게).
          // 문장의 일부만 알아들었어도 무엇을 놓쳤는지는 알 수 없어, 더 있으면 따로 적어 달라고 한다
          const names = got.map((g) => CONCERN[g.id].t + (g.ref ? ` · ${g.ref}` : "")).join(", ");
          setMsg(`${withRo(names)} 이해했어요. 다른 고민이 더 있으면 따로 적어 주세요.${add.length ? " " + ruleAddedText(add.map(ruleLabel).join(", ")) : ""}`);
          setV("");
          Promise.all(jobs).catch(fail);
        }}
      >
        <input
          placeholder="다른 고민 직접 적기"
          aria-label="다른 고민 적기"
          autoComplete="off"
          value={v}
          onChange={(e) => setV(e.target.value)}
        />
        <button type="submit">고민 넣기</button>
      </form>
      {msg.text
        ? (
          <p className="live" aria-live="polite">
            {msg.text}
            {msg.ask
              ? (
                <button type="button" className="linkbtn askit" onClick={() => openAsk(msg.ask)}>
                  이대로 물어보기
                </button>
              )
              : null}
          </p>
        )
        : null}
    </div>
  );
}

/** 고민이 켜 둔 기준이면 왜 켜져 있는지 적는 말. 그 기준을 켜는 고민 가운데 지금 고른 것의 이름을 댄다 */
function concernHint(rule: RuleId, concerns: ConcernId[]): string | null {
  const by = CONCERN_IDS.filter((c) => CONCERN_RULE[c] === rule && concerns.includes(c));
  if (!by.length) return null;
  const names = by.map((c) => CONCERN[c].t).join("·");
  return `${names}${eulReul(names)} 골라서 켜 뒀어요`;
}

/** 받침에 맞춰 「을/를」을 고른다 */
function eulReul(word: string): string {
  const code = word.charCodeAt(word.length - 1) - 0xac00;
  if (code < 0 || code > 11171) return "을(를)";
  return code % 28 === 0 ? "를" : "을";
}

/**
 * 피하고 싶은 것 4개를 내 말투 문구로 고른다. 누르는 즉시 저장한다.
 * rows: 한 줄이 누르는 칸 하나(첫 진입 `/start`). chips: 칩(「내 피부에 맞춰 보기」)
 */
export function AvoidList({ variant, onChange }: { variant: "rows" | "chips"; /** 저장을 부른 뒤 */ onChange?: (rule: RuleId, on: boolean) => void }) {
  const { rules, concerns, setRule } = useAppData();
  const [err, setErr] = useState(false);
  const toggle = (rule: RuleId, has: boolean) => {
    setErr(false);
    setRule(rule, !has).then(() => onChange?.(rule, !has), () => setErr(true));
  };
  const fail = err ? <p className="live" aria-live="polite">{SAVE_FAIL}</p> : null;
  if (variant === "chips") {
    return (
      <>
        <div className="seg" role="group" aria-label="피하고 싶은 것">
          {AVOID.map(({ rule, text }) => {
            const has = rules.has(rule);
            return <button key={rule} type="button" aria-pressed={has} onClick={() => toggle(rule, has)}>{text}</button>;
          })}
        </div>
        {fail}
      </>
    );
  }
  return (
    <>
      <div className="taps" role="group" aria-label="피하고 싶은 것">
        {AVOID.map(({ rule, text }) => {
          const has = rules.has(rule);
          // 고민(여드름·트러블, 붉은기·민감)이 켜 둔 기준이면 왜 켜져 있는지 적는다
          const hint = has ? concernHint(rule, concerns) : null;
          return (
            <button key={rule} type="button" className="tap" aria-pressed={has} onClick={() => toggle(rule, has)}>
              <span className="tap-tx">
                {text}
                {hint ? <small>{hint}</small> : null}
              </span>
              <span className="tap-dot" aria-hidden="true" />
            </button>
          );
        })}
      </div>
      {fail}
    </>
  );
}

/** 옛 「내 화장대」 빈 화면이 쓰는 묶음. 새 코드는 AvoidList 를 쓴다 */
export function AvoidPicker() {
  const { rules } = useAppData();
  const on = activeRules(rules).filter((r) => !r.locked);
  return (
    <div className="cpick">
      <AvoidList variant="chips" />
      <p className="note" style={{ margin: 0 }}>
        {on.length
          ? `내가 고른 것: ${on.map((r) => (r.id.startsWith("x:") ? r.sub : r.label)).join(" · ")}. 성분 목록은 내 피부에서 볼 수 있어요.`
          : "성분 이름을 몰라도 괜찮아요. 고른 대로 제품을 걸러 줘요."}
      </p>
    </div>
  );
}
