// 트러블 상태 고르기 (프로토타입 stateList·skin). 누르면 처치 화면 /care/:state
import { useNavigate } from "react-router-dom";
import { CARE, type CareState } from "@core/mod.ts";

// 프로토타입 CARE 의 sk(그림 색). 코어 데이터에는 그림 값이 없어 여기에 둔다
const SK: Record<CareState, [string, number, string?]> = {
  white: ["#f6efe6", 10],
  red: ["#e58b78", 14],
  pus: ["#e58b78", 14, "#f3e3a6"],
  deep: ["#c96a5a", 18],
  popped: ["#d9806c", 12, "#b04a3a"],
};

export function Skin({ state }: { state: CareState }) {
  const [bg, r, head] = SK[state];
  return (
    <span className="sk">
      <i
        style={{
          width: r * 2,
          height: r * 2,
          background: bg,
          boxShadow: head ? `inset 0 0 0 ${Math.max(3, r - 8)}px ${bg},inset 0 0 0 ${r}px ${head}` : undefined,
        }}
      />
    </span>
  );
}

export function StateList() {
  const navigate = useNavigate();
  return (
    <div className="states">
      {(Object.keys(CARE) as CareState[]).map((k) => (
        <button key={k} type="button" className="state" onClick={() => navigate(`/care/${k}`)}>
          <Skin state={k} />
          <b>{CARE[k].t}</b>
          <span className="go">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="m9 5 7 7-7 7" />
            </svg>
          </span>
          <small>{CARE[k].d}</small>
        </button>
      ))}
    </div>
  );
}
