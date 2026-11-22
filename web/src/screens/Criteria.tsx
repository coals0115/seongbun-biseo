// 내 기준 (프로토타입 vCrit). 스위치를 바꾸면 같은 화면의 판정이 그 자리에서 다시 계산된다
import { useCallback, useState } from "react";
import { AVOID, CONCERN, judge, RULES, SAFETY, type Product, type RuleId } from "@core/mod.ts";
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

  /** 프로토타입 withDiff: 바꾼 뒤 판정이 달라진 제품 수를 알린다 */
  const withDiff = (next: ReadonlySet<RuleId>, run: () => Promise<unknown>) => {
    const n = products.filter((p) => judge(p, rules).level !== judge(p, next).level).length;
    run().then(
      () => setToast(n ? `판정이 바뀐 제품 ${n}개` : "판정이 바뀐 제품은 없어요"),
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
  const recentPs = recent.slice(0, 3).map((id) => byId.get(id)).filter((p): p is Product => !!p);

  return (
    <>
      <TopBar />
      <main className="screen">
        <h1 className="hello">내 기준</h1>
        <p className="note">한 번 정하면 검색, 제품, 물어보기 어디서나 이 기준으로 판정해요. 바꾸면 모든 판정이 바로 다시 계산돼요.</p>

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
            여드름을 켜면 면포 유발 성분 감점도 같이 켜져요. 고민은 내 화장대에서 루틴에 맞는 성분이 있는지 볼 때도 써요.
          </p>
        </div>

        <div>
          <Sec label="피할 것" />
          <div className="sw-list">
            {RULES.map((x) => {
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
                    <small>{x.label} · {x.sub}</small>
                  </span>
                  <span className="knob"></span>
                </button>
              );
            })}
            {SAFETY.map((x) => (
              <div className="sw locked" key={x.id}>
                <span>
                  {x.label}
                  <small>늘 켜 둠 · {x.sub}</small>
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
          <Sec label="판정 표시 읽는 법" />
          <div className="legend2">
            <div><Stamp level="pass" /><span>켜 둔 기준에 걸리는 성분이 없어요</span></div>
            <div><Stamp level="cut" /><span>감점 기준에 걸린 성분이 있어요</span></div>
            <div><Stamp level="out" /><span>제외 기준이나 안전 규칙에 걸렸어요</span></div>
            <div><Grade n={3} text="" /><span>칸이 많을수록 연구 근거가 탄탄해요</span></div>
          </div>
        </div>

        <SaveAccount />

        {recentPs.length
          ? (
            <div>
              <Sec label="지금 기준으로 다시 본 최근 제품" />
              <ProductList products={recentPs} label="최근 제품" />
            </div>
          )
          : null}
      </main>
      {toast ? <Toast msg={toast} onDone={clearToast} /> : null}
    </>
  );
}
