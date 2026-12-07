// 내 기준 (프로토타입 vCrit). 스위치를 바꾸면 같은 화면의 판정이 그 자리에서 다시 계산된다
import { useCallback, useState } from "react";
import {
  AVOID,
  CONCERN,
  customRule,
  customRuleId,
  EXTRA_RULES,
  isCustomRuleId,
  judge,
  RULES,
  SAFETY,
  type Product,
  type Rule,
  type RuleId,
} from "@core/mod.ts";
import { ingIndex, ingKey, suggestIngredients } from "../data/ingIndex";
import { useAppData, useProductMap } from "../state";
import { Sec, Toast, TopBar } from "../components/layout";
import { SaveAccount } from "../components/SaveAccount";
import { CONCERN_IDS, SAVE_FAIL, useConcernToggle } from "../components/pickers";
import { ProductList } from "../components/ProductRow";
import { Grade, Stamp } from "../components/verdict";

const SKINS = ["건성", "중성", "복합성", "지성"];
const AVOID_TEXT = new Map(AVOID.map((a) => [a.rule, a.text]));

export default function Criteria() {
  const { products, rules, setRule, setConcerns, concerns, skin, setSkin, recent } = useAppData();
  const byId = useProductMap();
  const toggleConcern = useConcernToggle();
  const [toast, setToast] = useState<string | null>(null);
  const clearToast = useCallback(() => setToast(null), []);

  /**
   * 프로토타입 withDiff: 바꾼 뒤 판정이 달라진 제품 수를 알린다.
   * 제품 전체를 두 번 판정하는 일이라, 스위치가 먼저 움직이게 저장을 먼저 부르고 세는 일은 다음 틱으로 미룬다
   */
  const withDiff = (next: ReadonlySet<RuleId>, run: () => Promise<unknown>) => {
    const before = rules;
    run().then(
      () =>
        setTimeout(() => {
          const n = products.filter((p) => judge(p, before).level !== judge(p, next).level).length;
          setToast(n ? `판정이 바뀐 제품이 ${n}개 있어요` : "판정이 바뀐 제품은 없어요");
        }, 0),
      () => setToast(SAVE_FAIL),
    );
  };
  const toggled = (id: RuleId, on: boolean) => {
    const s = new Set(rules);
    if (on) s.add(id);
    else s.delete(id);
    return s;
  };

  const acne = concerns.includes("acne");
  const [ingQ, setIngQ] = useState("");

  const sw = (x: Rule) => {
    const on = rules.has(x.id);
    return (
      <button
        key={x.id}
        type="button"
        className="sw"
        role="switch"
        aria-checked={on}
        onClick={() =>
          withDiff(toggled(x.id, !on), () => {
            const jobs: Promise<void>[] = [setRule(x.id, !on)];
            // 면포 유발 감점은 여드름 고민과 묶여 있다
            if (x.id === "come" && acne === on) {
              jobs.push(setConcerns(on ? concerns.filter((c) => c !== "acne") : CONCERN_IDS.filter((c) => c === "acne" || concerns.includes(c))));
            }
            return Promise.all(jobs);
          })}
      >
        <span>
          {AVOID_TEXT.get(x.id) ?? x.label}
          <small>{AVOID_TEXT.has(x.id) ? `${x.label} · ${x.sub}` : x.sub}</small>
        </span>
        <span className="knob"></span>
      </button>
    );
  };

  // 내가 고른 성분
  const mine = [...rules].filter(isCustomRuleId).map((id) => customRule(id)!).filter(Boolean);
  const sugg = suggestIngredients(ingIndex(products), ingQ).filter((e) => !mine.some((m) => m.hits.includes(e.name)));
  const addMine = (name: string, kind: "out" | "cut") => {
    setIngQ("");
    // 표기만 다른 같은 성분(디메치콘·다이메티콘)도 이미 넣은 것으로 본다
    const names = customRule(customRuleId(name, kind))?.hits ?? [name];
    if (mine.some((m) => names.some((x) => m.hits.includes(x)))) {
      setToast("이미 넣어 둔 성분이에요");
      return;
    }
    const id = customRuleId(name, kind);
    withDiff(toggled(id, true), () => setRule(id, true));
  };
  /** 「추가」: 입력한 글과 같은 이름(띄어쓰기만 다른 것 포함)이 제품 전성분에 있으면 그 이름을, 없으면 입력한 글 그대로 넣는다 */
  const addTyped = () => {
    const t = ingQ.trim();
    if (!t) return;
    const k = ingKey(t);
    addMine(ingIndex(products).find((e) => e.key === k)?.name ?? t, "out");
  };
  const typedIsExact = sugg.some((e) => e.key === ingKey(ingQ));
  const removeMine = (id: RuleId) => withDiff(toggled(id, false), () => setRule(id, false));
  const flipMine = (r: Rule) => {
    const next = customRuleId(r.sub, r.kind === "out" ? "cut" : "out");
    const s = toggled(r.id, false);
    s.add(next);
    withDiff(s, () => setRule(r.id, false).then(() => setRule(next, true)));
  };

  const recentPs = recent.slice(0, 3).map((id) => byId.get(id)).filter((p): p is Product => !!p);

  return (
    <>
      <TopBar />
      <main className="screen">
        <h1 className="hello">내 기준</h1>
        <p className="note">한 번 정하면 모든 화면에서 이 기준으로 판정해요. 바꾸면 바로 다시 계산해요.</p>

        <div>
          <Sec label="피부 타입" />
          <div className="seg">
            {SKINS.map((t) => (
              <button key={t} type="button" aria-pressed={skin === t} onClick={() => void setSkin(skin === t ? null : t).catch(() => setToast(SAVE_FAIL))}>{t}</button>
            ))}
          </div>
        </div>

        <div>
          <Sec label="고민" />
          <div className="seg">
            <button
              type="button"
              aria-pressed={acne}
              onClick={() => withDiff(toggled("come", !acne), () => toggleConcern("acne", !acne))}
            >
              여드름
            </button>
            {CONCERN_IDS.filter((c) => c !== "acne").map((c) => {
              const on = concerns.includes(c);
              return (
                <button
                  key={c}
                  type="button"
                  aria-pressed={on}
                  onClick={() => void toggleConcern(c, !on).catch(() => setToast(SAVE_FAIL))}
                >
                  {CONCERN[c].t}
                </button>
              );
            })}
          </div>
          <p className="note" style={{ marginTop: 8 }}>
            여드름을 고르면 모공 막는 성분 감점도 같이 켜져요. 고른 고민은 내 화장대에서 맞는 성분을 찾을 때도 써요.
          </p>
        </div>

        <div>
          <Sec label="피할 것" />
          <div className="sw-list">
            {RULES.map((x) => sw(x))}
            {SAFETY.map((x) => (
              <div className="sw locked" key={x.id}>
                <span>
                  {x.label}
                  <small>항상 적용 · {x.sub}</small>
                </span>
                <svg className="lk" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" aria-hidden="true">
                  <rect x="5" y="11" width="14" height="9" rx="2" />
                  <path d="M8 11V8a4 4 0 0 1 8 0v3" />
                </svg>
              </div>
            ))}
          </div>
        </div>

        <div>
          <Sec label="더 골라서 피하기" />
          <p className="note" style={{ marginBottom: 8 }}>
            해로운 성분이라는 뜻이 아니에요. 피하고 싶은 사람만 켜면, 그 성분이 든 제품을 감점으로 보여 줘요.
          </p>
          <div className="sw-list">{EXTRA_RULES.map((x) => sw(x))}</div>
        </div>

        <div>
          <Sec label={`내가 고른 성분 ${mine.length}`} />
          <p className="note" style={{ marginBottom: 8 }}>
            나한테 안 맞았던 성분을 직접 넣어 두면, 그 성분이 든 제품을 알려 줘요.
          </p>
          <form
            className="freeform"
            onSubmit={(e) => {
              e.preventDefault();
              addTyped();
            }}
          >
            <input
              placeholder="성분 이름 (예: 부틸렌글라이콜)"
              aria-label="피할 성분 이름"
              autoComplete="off"
              value={ingQ}
              onChange={(e) => setIngQ(e.target.value)}
            />
            <button type="submit">추가</button>
          </form>
          {ingQ.trim()
            ? (
              <div className="sugg" style={{ marginTop: 8 }}>
                {sugg.map((e) => (
                  <button key={e.name} type="button" onClick={() => addMine(e.name, "out")}>
                    {e.name} · <span style={{ color: "var(--t3)" }}>제품 {e.n}개</span>
                  </button>
                ))}
                {!sugg.length ? <p className="note">제품 전성분에서 못 찾은 이름이에요. 그래도 「추가」를 누르면 넣어 둘게요.</p> : null}
                {sugg.length && !typedIsExact
                  ? <p className="note">「추가」를 누르면 입력한 이름 그대로 넣어요. 위에서 고르면 그 성분을 넣어요.</p>
                  : null}
              </div>
            )
            : null}
          {mine.length
            ? (
              <div className="sw-list" style={{ marginTop: 10 }}>
                {mine.map((r) => (
                  <div className="sw mine" key={r.id}>
                    <span>
                      {r.sub}
                      <small>{r.kind === "out" ? "있으면 제외" : "있으면 감점"}</small>
                    </span>
                    <span className="mine-btns">
                      <button type="button" onClick={() => flipMine(r)}>{r.kind === "out" ? "감점으로" : "제외로"}</button>
                      <button type="button" aria-label={`${r.sub} 빼기`} onClick={() => removeMine(r.id)}>빼기</button>
                    </span>
                  </div>
                ))}
              </div>
            )
            : null}
        </div>

        <div>
          <Sec label="판정 보는 법" />
          <div className="legend2">
            <div><Stamp level="pass" /><span>내 기준에 걸리는 성분이 없어요</span></div>
            <div><Stamp level="cut" /><span>감점 기준에 걸린 성분이 있어요</span></div>
            <div><Stamp level="out" /><span>제외 기준이나 안전 규칙에 걸렸어요</span></div>
            <div><Grade n={3} text="" /><span>칸이 많을수록 연구 근거가 탄탄해요</span></div>
          </div>
        </div>

        <SaveAccount />

        {recentPs.length
          ? (
            <div>
              <Sec label="바뀐 기준으로 본 최근 제품" />
              <ProductList products={recentPs} label="최근 제품" />
            </div>
          )
          : null}
      </main>
      {toast ? <Toast msg={toast} onDone={clearToast} /> : null}
    </>
  );
}
