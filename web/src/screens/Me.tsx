// 내 피부 `/me`(설계서 4.7): 내 고민 → 피하고 싶은 것 → 더 골라서 피하기(접어 둠) → 내가 고른 성분 → 항상 보는 안전 규칙
// → 판정 보는 법 → 저장해 두기 → 방금 판정이 바뀐 제품. 스위치를 바꾸면 판정이 바뀐 제품 수를 바로 알린다
import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Link } from "react-router-dom";
import {
  AVOID,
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
import { Fold, Sec, Toast, TopBar } from "../components/layout";
import { EraseMine, PrivacyLink, SaveAccount } from "../components/SaveAccount";
import { CONCERN_IDS, ConcernPicker, SAVE_FAIL } from "../components/pickers";
import { ProductList } from "../components/ProductRow";
import { Grade, Stamp } from "../components/verdict";

/** 「방금 판정이 바뀐 제품」에 보여 주는 수 */
const CHANGED_TOP = 5;
const AVOID_TEXT = new Map(AVOID.map((a) => [a.rule, a.text]));

/**
 * 글자를 눌러 펼쳤을 때 보여 주는 설명: 어떤 이름을 찾는지와, 공식 자료에서 확인한 사실.
 * 해롭다고 단정하지 않는다. 출처(2026-12-07 확인):
 * - 파라벤: EU SCCS 의견(메틸파라벤 2023년 0.4%, 프로필파라벤 2021년 0.14%. health.ec.europa.eu 의 SCCS 의견 요약)
 * - 페녹시에탄올: EU SCCS/1575/16(2016-10-06) 「보존제로 최대 1.0%까지 안전」
 * - 국내 한도: 화장품 안전기준 등에 관한 규정(식약처 고시 제2026-19호, 2026-03-18 시행) [별표 2]. 파라벤류(p-하이드록시벤조익애씨드 에스텔류) 단일 0.4%·혼합 0.8%(산으로서), 페녹시에탄올 1.0%
 * - 설페이트: 미국 CIR 소듐·암모늄라우릴설페이트 최종 보고서(JACT 2(7), 1983)
 * - PEG: 미국 CIR 의 PEG 계열 보고서가 1,4-다이옥세인·에틸렌옥사이드 불순물 정제를 강조
 * - 향 알레르기 유발 성분 25종: 식약처 고시 별표 2(core/data/rules.ts FRAG_ALLERGENS)
 */
const MORE: Record<string, string> = {
  frag: "향료, 에센셜오일, 그리고 따로 표시하게 돼 있는 향 알레르기 유발 성분 25종(리모넨·리날룰 등)을 찾아요. 하나라도 있으면 제외로 보여 줘요.",
  come: "아이소프로필미리스테이트·라놀린처럼 모공을 막을 수 있다고 알려진 성분을 찾아요. 근거가 약해서 제외하지 않고 감점만 해요.",
  alc: "전성분에 「변성알코올」로 적힌 것만 찾아요. 에탄올까지 넓게 보려면 아래 「에탄올 감점」을 켜세요.",
  talc: "전성분에 「탤크」가 있으면 감점해요. 탤크는 파우더·쿠션에 쓰는 광물 가루예요.",
  etoh: "에탄올·알코올·아이소프로필알코올·변성알코올을 찾아요. 세틸알코올·세테아릴알코올은 이름만 비슷한 다른 성분이라 걸리지 않아요.",
  paraben: "메틸파라벤·프로필파라벤처럼 이름이 「파라벤」으로 끝나는 성분을 찾아요. 국내 화장품에는 한 가지만 쓰면 0.4%, 섞어 쓰면 0.8%까지 넣을 수 있어요(식약처 화장품 안전기준). EU 과학위원회(SCCS)도 정해진 함량 안에서는 안전하다고 봤어요.",
  silicone: "다이메티콘·사이클로펜타실록세인처럼 이름에 「메티콘」, 「실록세인」이 든 성분을 찾아요.",
  sulfate: "소듐라우릴설페이트·소듐라우레스설페이트 같은 성분을 찾아요. 미국 화장품 원료 검토 위원회(CIR)는 소듐라우릴설페이트를 씻어 내는 제품에는 써도 되고, 오래 바르는 제품에는 1%를 넘기지 말라고 했어요.",
  peg: "이름에 「피이지-숫자」가 든 성분을 찾아요. 불순물은 1,4-다이옥세인을 말하고, 미국 화장품 원료 검토 위원회(CIR)는 정제해서 없애야 한다고 했어요.",
  mineral: "미네랄오일·페트롤라툼(바세린)·파라핀 같은 성분을 찾아요.",
  dye: "적색202호·황색4호처럼 색 이름에 번호가 붙은 성분을 찾아요.",
  phenoxy: "전성분에 「페녹시에탄올」이 있으면 감점해요. 국내 화장품에는 1%까지 넣을 수 있고(식약처 화장품 안전기준), EU 과학위원회(SCCS)도 1%까지는 안전하다고 봤어요.",
};

/** 골라 켜는 기준의 설명(sub)은 「무엇인가. 누가 왜 피하나」 두 문장이다. 접힌 줄에는 앞 문장만 보여 준다 */
function splitSub(sub: string): [string, string] {
  const i = sub.indexOf(". ");
  return i < 0 ? [sub, ""] : [sub.slice(0, i + 1), sub.slice(i + 2)];
}

const sameSet = (a: ReadonlySet<RuleId>, b: ReadonlySet<RuleId>) => a.size === b.size && [...a].every((x) => b.has(x));

/** 판정이 바뀐 제품 수 알림. 「보기」를 누르면 그 제품 목록으로 간다(layout 의 Toast 는 되돌리기 버튼만 있어서 따로 둔다) */
function DiffToast({ msg, onView, onDone }: { msg: string; onView: () => void; onDone: () => void }) {
  const [host] = useState(() => document.querySelector(".phone") ?? document.body);
  const [hold, setHold] = useState(false);
  useEffect(() => {
    if (hold) return;
    const t = setTimeout(onDone, 8000);
    return () => clearTimeout(t);
  }, [msg, onDone, hold]);
  return createPortal(
    <div
      className="toast"
      role="status"
      onMouseEnter={() => setHold(true)}
      onMouseLeave={() => setHold(false)}
      onFocus={() => setHold(true)}
      onBlur={() => setHold(false)}
    >
      <span>{msg}</span>
      <button
        type="button"
        onClick={() => {
          onDone();
          onView();
        }}
      >
        보기
      </button>
    </div>,
    host,
  );
}

export default function Me() {
  const { products, rules, setRule, setConcerns, concerns } = useAppData();
  const byId = useProductMap();
  const [toast, setToast] = useState<string | null>(null);
  const clearToast = useCallback(() => setToast(null), []);
  /** 방금 바꾼 기준 때문에 판정이 달라진 제품 */
  const [changed, setChanged] = useState<string[]>([]);
  const [diffToast, setDiffToast] = useState<string | null>(null);
  const clearDiff = useCallback(() => setDiffToast(null), []);
  const changedRef = useRef<HTMLDivElement>(null);
  /** 설명을 펼친 기준 */
  const [openId, setOpenId] = useState<string | null>(null);

  /** 기준이 바뀌기 앞뒤로 판정이 달라진 제품을 세어 알린다 */
  const report = (before: ReadonlySet<RuleId>, next: ReadonlySet<RuleId>) => {
    const ids = products.filter((p) => judge(p, before).level !== judge(p, next).level).map((p) => p.id);
    setChanged(ids);
    if (ids.length) {
      setToast(null);
      setDiffToast(`판정이 바뀐 제품이 ${ids.length}개 있어요`);
    } else {
      setDiffToast(null);
      setToast("판정이 바뀐 제품은 없어요");
    }
  };
  /** 이 화면의 스위치·버튼이 기준을 바꾸는 중인 수. 그동안은 아래 효과가 같은 변화를 두 번 알리지 않는다 */
  const own = useRef(0);
  /**
   * 제품 전체를 두 번 판정하는 일이라, 스위치가 먼저 움직이게 저장을 먼저 부르고 세는 일은 다음 틱으로 미룬다
   */
  const withDiff = (next: ReadonlySet<RuleId>, run: () => Promise<unknown>) => {
    const before = rules;
    own.current += 1;
    run().then(
      () =>
        setTimeout(() => {
          own.current -= 1;
          report(before, next);
        }, 0),
      () => {
        own.current -= 1;
        setToast(SAVE_FAIL);
      },
    );
  };
  /**
   * 이 화면에서 사용자가 무언가를 눌렀나. 화면을 열기만 했을 때 저장된 기준을 늦게 읽어 와 rules 가 바뀌어도
   * 「판정이 바뀐 제품」을 알리지 않는다(바꾼 것이 없는데 알림이 뜬다)
   */
  const touched = useRef(false);
  // 스위치 밖에서 기준이 바뀐 때(고민 칩이 「모공 막는 성분 감점」을 같이 켰을 때)도 바뀐 제품을 알린다
  const prevRules = useRef(rules);
  useEffect(() => {
    const before = prevRules.current;
    prevRules.current = rules;
    if (!touched.current || own.current > 0 || sameSet(before, rules)) return;
    report(before, rules);
    // 기준이 바뀐 때만 본다
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [rules]);
  const toggled = (id: RuleId, on: boolean) => {
    const s = new Set(rules);
    if (on) s.add(id);
    else s.delete(id);
    return s;
  };

  const acne = concerns.includes("acne");
  const [ingQ, setIngQ] = useState("");

  /** 기준 한 줄: 글자를 누르면 설명이 펼쳐지고, 스위치만 켜고 끈다 */
  const sw = (x: Rule) => {
    const on = rules.has(x.id);
    const open = openId === x.id;
    const title = AVOID_TEXT.get(x.id) ?? x.label;
    const [what, who] = AVOID_TEXT.has(x.id) ? [`${x.label} · ${x.sub}`, ""] : splitSub(x.sub);
    return (
      <div key={x.id}>
        <div className="sw">
          <button type="button" className="sw-txt" aria-expanded={open} onClick={() => setOpenId(open ? null : x.id)}>
            {title}
            <small>{what}</small>
          </button>
          <button
            type="button"
            className="sw-knob"
            role="switch"
            aria-checked={on}
            aria-label={title}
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
            <span className="knob"></span>
          </button>
        </div>
        {open
          ? (
            <p className="note flat sw-more">
              {[who ? who.replace(/\.?$/, ".") : "", MORE[x.id]].filter(Boolean).join(" ")}
            </p>
          )
          : null}
      </div>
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
  /** 「넣기」: 입력한 글과 같은 이름(띄어쓰기만 다른 것 포함)이 제품 전성분에 있으면 그 이름을, 없으면 입력한 글 그대로 넣는다 */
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

  // 인기 순위가 있는 제품을 앞에
  const changedPs = changed.map((id) => byId.get(id)).filter((p): p is Product => !!p)
    .sort((a, b) => (a.rank ?? Infinity) - (b.rank ?? Infinity));
  const viewChanged = () => {
    changedRef.current?.scrollIntoView?.({ block: "start" });
    changedRef.current?.focus({ preventScroll: true });
  };

  const extraOn = EXTRA_RULES.filter((x) => rules.has(x.id)).length;

  return (
    <>
      <TopBar />
      <main
        className="screen"
        onClickCapture={() => {
          touched.current = true;
        }}
        onSubmitCapture={() => {
          touched.current = true;
        }}
      >
        <h1 className="hello">내 피부</h1>
        <p className="note">여기서 고른 대로 모든 화면의 제품을 다시 판정해요</p>
        <SaveAccount />

        <div data-sec="concerns">
          <Sec label="내 고민" />
          <ConcernPicker />
        </div>

        <div data-sec="avoid">
          <Sec label="피하고 싶은 것" />
          <div className="sw-list">{RULES.map((x) => sw(x))}</div>
        </div>

        <Fold title={`더 골라서 피하기 · ${extraOn}개 켬`}>
          <p className="note flat">
            해로운 성분이라는 뜻이 아니에요. 피하고 싶은 사람만 켜면 그 성분이 든 제품을 감점으로 보여 줘요.
          </p>
          <p className="note flat">
            위의 「변성알코올 감점」은 변성알코올만 보고, 여기 「에탄올 감점」은 에탄올·아이소프로필알코올까지 넓게 봐요.
          </p>
          <div className="sw-list">{EXTRA_RULES.map((x) => sw(x))}</div>
        </Fold>

        <div data-sec="mine">
          <Sec label={`내가 고른 성분 ${mine.length}`} />
          <p className="note flat gap">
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
            <button type="submit">넣기</button>
          </form>
          {ingQ.trim()
            ? (
              <div className="sugg typed">
                {sugg.map((e) => (
                  <button key={e.name} type="button" onClick={() => addMine(e.name, "out")}>
                    {e.name} · <span className="n">제품 {e.n}개</span>
                  </button>
                ))}
                {!sugg.length ? <p className="note flat">제품 전성분에서 못 찾은 이름이에요. 그래도 「넣기」를 누르면 넣어 둘게요.</p> : null}
                {sugg.length && !typedIsExact
                  ? <p className="note flat">「넣기」를 누르면 입력한 이름 그대로 넣어요. 위에서 고르면 그 성분을 넣어요.</p>
                  : null}
              </div>
            )
            : null}
          {mine.length
            ? (
              <div className="sw-list mine-list">
                {mine.map((r) => (
                  <div className="sw mine" key={r.id}>
                    <span>
                      {r.sub}
                      <small>{r.kind === "out" ? "있으면 제외" : "있으면 감점"}</small>
                    </span>
                    <span className="mine-btns">
                      <button type="button" onClick={() => flipMine(r)}>{r.kind === "out" ? "감점으로 바꾸기" : "제외로 바꾸기"}</button>
                      <button type="button" aria-label={`${r.sub} 빼기`} onClick={() => removeMine(r.id)}>빼기</button>
                    </span>
                  </div>
                ))}
              </div>
            )
            : null}
        </div>

        <div data-sec="safety">
          <Sec label="항상 보는 안전 규칙" />
          <div className="sw-list">
            {SAFETY.map((x) => (
              <div className="sw locked" key={x.id}>
                <span>
                  {x.label}
                  <small>항상 켜져 있어요 · {x.sub}</small>
                </span>
                <svg className="lk" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" aria-hidden="true">
                  <rect x="5" y="11" width="14" height="9" rx="2" />
                  <path d="M8 11V8a4 4 0 0 1 8 0v3" />
                </svg>
              </div>
            ))}
          </div>
        </div>

        <div data-sec="legend">
          <Sec label="판정 보는 법" />
          <dl className="howread">
            <div><dt><span className="stamp pass">걸리는 성분 없음</span></dt><dd>내가 피하는 성분이 없어요</dd></div>
            <div><dt><Stamp level="cut" /></dt><dd>피하고 싶은 성분이 들었어요</dd></div>
            <div><dt><Stamp level="out" /></dt><dd>피하기로 한 성분이나 안전 규칙에 걸렸어요</dd></div>
            <div><dt><Grade n={3} text="" /></dt><dd>칸이 많을수록 연구 근거가 탄탄해요</dd></div>
          </dl>
        </div>

        <EraseMine />
        <PrivacyLink />

        {changedPs.length
          ? (
            <div ref={changedRef} tabIndex={-1} data-sec="changed">
              <Sec label={`방금 판정이 바뀐 제품 ${changed.length}`} />
              <ProductList products={changedPs.slice(0, CHANGED_TOP)} label="판정이 바뀐 제품" />
              {changedPs.length > CHANGED_TOP
                ? <p className="note flat gap-top">인기 있는 순서로 {CHANGED_TOP}개만 보여 줘요. 나머지 {changedPs.length - CHANGED_TOP}개도 검색에서 바뀐 판정으로 나와요.</p>
                : null}
            </div>
          )
          : null}
        <p className="note privacy-link">
          <Link to="/ops">운영 현황</Link>
        </p>
      </main>
      {toast ? <Toast msg={toast} onDone={clearToast} /> : null}
      {diffToast ? <DiffToast msg={diffToast} onView={viewChanged} onDone={clearDiff} /> : null}
    </>
  );
}
