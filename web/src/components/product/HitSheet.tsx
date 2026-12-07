// 걸린 성분을 눌렀을 때: 왜 걸렸는지(내가 고른 것 또는 안전 규칙)와, 그 성분을 왜 피하는지의 설명·출처.
// 설명 글과 출처는 코어의 성분 설명(ING)에 있는 것만 쓴다. 없으면 기준의 설명만 보여 준다
import { AVOID, ING, type Judgement } from "@core/mod.ts";
import { Sheet } from "../layout";
import { GR, Grade, Stamp } from "../verdict";

const AVOID_TEXT = new Map(AVOID.map((a) => [a.rule, a.text]));

/** 이 성분이 걸린 기준들. 걸린 성분이 아니면 빈 배열 */
export function hitsOf(j: Judgement, name: string): Judgement["found"] {
  return j.found.filter((f) => f.items.includes(name));
}

export function HitSheet(
  { name, found, onMore, onClose }: {
    name: string;
    found: Judgement["found"];
    /** 성분 설명 시트로 넘어간다 */
    onMore: () => void;
    onClose: () => void;
  },
) {
  // 띄어 쓴 이름(「변성 알코올」)도 설명을 찾는다
  const d = ING[name] ?? ING[name.replace(/\s+/g, "")];
  return (
    <Sheet title={name} onClose={onClose}>
      <div className="hit-why">
        {found.map((f) => (
          <div className="hit-rule" key={f.rule.id}>
            <Stamp level={f.rule.kind} />
            <p>
              <b>{f.rule.locked ? "항상 보는 안전 규칙에 걸려요" : `내가 고른 것: ${AVOID_TEXT.get(f.rule.id) ?? f.rule.label}`}</b>
              <span>{f.rule.locked ? f.rule.sub : AVOID_TEXT.has(f.rule.id) ? `${f.rule.label} · ${f.rule.sub}` : f.rule.sub}</span>
            </p>
          </div>
        ))}
      </div>
      {d
        ? (
          <div className="hit-note">
            <p>{d.text}</p>
            <div>
              <span className="cite">{d.source}</span>
              {d.grade ? <Grade n={d.grade} text={GR[d.grade]} /> : null}
            </div>
          </div>
        )
        : null}
      <button type="button" className="btn-line hit-more" onClick={onMore}>성분 설명 보기</button>
    </Sheet>
  );
}
