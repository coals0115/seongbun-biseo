// 요약 한 장(설계서 4.0): 결론 한 문장 → 걸리는 점 → 맞는 점 → 모르는 점. 계산은 lib/fit.ts 의 fitOf 가 한다.
// 제품 화면과 전성분 확인 결과가 같이 쓴다. 판정은 색만으로 말하지 않고 문장과 배지 글자를 같이 쓴다
import { type ReactNode, useState } from "react";
import { commonNameOf } from "@core/mod.ts";
import type { Fit, FitPoint } from "../lib/fit";
import { ingLabel } from "../lib/words";
import { HowLink } from "./HowSheet";
import { FitMark, GR, Grade, Stamp } from "./verdict";

/** 「여드름·트러블」이 「·」 앞뒤에서 꺾이지 않게 「·」가 든 낱말을 한 덩어리로 묶는다(글자는 그대로) */
export function keepDots(t: string): ReactNode {
  return t.split(/(\S*·\S*)/).map((part, i) => (i % 2 ? <span key={i} style={{ whiteSpace: "nowrap" }}>{part}</span> : part));
}

/** 구역마다 처음 보이는 줄 수. 넘치면 「N개 더 보기」로 펼친다 */
const SHOWN = 3;

/** 「같이 쓸 때 지킬 것」 줄을 누르면 내려갈 구역에 붙이는 표시: `<div data-fit-jump="routine">` */
export const FIT_JUMP_ATTR = "data-fit-jump";

function jumpTo(from: HTMLElement, to: NonNullable<FitPoint["jump"]>) {
  const el = (from.closest("main") ?? document).querySelector<HTMLElement>(`[${FIT_JUMP_ATTR}="${to}"]`);
  if (!el) return;
  el.scrollIntoView?.({ block: "start", behavior: "smooth" });
  if (!el.hasAttribute("tabindex")) el.setAttribute("tabindex", "-1");
  el.focus({ preventScroll: true });
}

function Point(
  { pt, level, onIngredient, onJump }: {
    pt: FitPoint;
    level: Fit["level"];
    onIngredient?: (name: string) => void;
    onJump?: (to: NonNullable<FitPoint["jump"]>) => void;
  },
) {
  const body = (
    <>
      <span className="fit-t">{pt.text}</span>
      {pt.sub ? <span className="fit-s">{pt.sub}</span> : null}
      {pt.grade ? <Grade n={pt.grade} text={GR[pt.grade]} /> : null}
    </>
  );
  const mark = <FitMark kind={pt.kind} level={level} />;
  const one = pt.ings?.length === 1 && onIngredient ? pt.ings[0] : null;
  if (pt.jump) {
    return (
      <li>
        <button
          type="button"
          className="fit-p go"
          onClick={(e) => (onJump ? onJump(pt.jump!) : jumpTo(e.currentTarget, pt.jump!))}
        >
          {mark}
          <span className="fit-b">{body}</span>
        </button>
      </li>
    );
  }
  // 성분이 하나면 줄 전체가 그 성분 설명을 여는 버튼이다
  if (one) {
    return (
      <li>
        <button type="button" className="fit-p go" aria-label={`${pt.text}, ${one} 설명 보기`} onClick={() => onIngredient!(one)}>
          {mark}
          <span className="fit-b">{body}</span>
        </button>
      </li>
    );
  }
  return (
    <li>
      <div className="fit-p">
        {mark}
        <span className="fit-b">
          {body}
          {pt.ings?.length
            ? (
              <span className="fit-ings">
                {pt.ings.map((i) =>
                  onIngredient
                    ? <button key={i} type="button" aria-label={`${i} 설명 보기`} onClick={() => onIngredient(i)}>{ingLabel(i, commonNameOf(i))}</button>
                    : <span key={i}>{ingLabel(i, commonNameOf(i))}</span>
                )}
              </span>
            )
            : null}
        </span>
      </div>
    </li>
  );
}

function Section(
  { title, points, ...rest }: { title: string; points: FitPoint[] } & Omit<Parameters<typeof Point>[0], "pt">,
) {
  const [open, setOpen] = useState(false);
  if (!points.length) return null;
  const shown = open ? points : points.slice(0, SHOWN);
  return (
    <div className="fit-sec">
      <h3>{title}</h3>
      <ul>
        {shown.map((pt, i) => <Point key={`${pt.text}-${i}`} pt={pt} {...rest} />)}
      </ul>
      {points.length > SHOWN && !open
        ? <button type="button" className="fit-more" onClick={() => setOpen(true)}>{points.length - SHOWN}개 더 보기</button>
        : null}
    </div>
  );
}

export function FitCard(
  { fit, onIngredient, onHow, onJump }: {
    fit: Fit;
    /** 성분 이름을 눌렀을 때(성분 설명 시트를 연다) */
    onIngredient?: (name: string) => void;
    /** 「이 결과를 어떻게 찾았나요」. 안 주면 그리지 않는다 */
    onHow?: () => void;
    /** 「같이 쓸 때 지킬 것」 줄. 안 주면 `data-fit-jump="routine"` 이 붙은 구역으로 내려간다 */
    onJump?: (to: NonNullable<FitPoint["jump"]>) => void;
  },
) {
  const rest = { level: fit.level, onIngredient, onJump };
  return (
    <section className="fit" aria-label="나한테 맞는지 요약">
      <div className="fit-top">
        <h2 className={`fit-h ${fit.tone}`}>{keepDots(fit.headline)}</h2>
        {fit.level === "pass" ? null : <Stamp level={fit.level} />}
      </div>
      <Section title="걸리는 점" points={fit.bad} {...rest} />
      <Section title="맞는 점" points={fit.good} {...rest} />
      {/* 모르는 점은 한 줄로만: 같은 성분 칩이 맞는 점과 두 번 나오지 않게 성분 칩을 빼고 문장만 둔다 */}
      <Section title="모르는 점" points={fit.unknown.map(({ ings: _ings, ...pt }) => pt)} {...rest} />
      {onHow ? <HowLink onClick={onHow} /> : null}
    </section>
  );
}
