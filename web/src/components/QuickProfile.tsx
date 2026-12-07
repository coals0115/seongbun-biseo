// 「내 피부에 맞춰 보기」(설계서 4.0): 기준도 고민도 없는 사람에게 요약 한 장 바로 아래에서 고민과 피하고 싶은 것을 고르게 한다.
// 누르는 즉시 저장하므로 위의 요약이 그 자리에서 바뀐다. 스스로 useAppData 를 읽고 쓴다
import { useState } from "react";
import { useAppData } from "../state";
import { AvoidList, ConcernChips, ruleAddedText, SAVE_FAIL } from "./pickers";

// 이번 방문 동안은 고른 뒤에도 남겨 둔다(되돌릴 수 있게). 새로 열면 다시 기준·고민이 없는 사람에게만 보인다
let keep = false;
/** 시험용: 「이번 방문에 보였다」는 기억을 지운다 */
export function resetQuickProfile() {
  keep = false;
}

export function QuickProfile() {
  const { rules, concerns, profileReady } = useAppData();
  const [msg, setMsg] = useState("");
  // 내 피부를 아직 읽는 중이면 「기준도 고민도 없는 사람」으로 보지 않는다
  const blank = profileReady !== false && rules.size === 0 && concerns.length === 0;
  if (blank) keep = true;
  if (!blank && !keep) return null;
  return (
    <section className="quick" aria-label="내 피부에 맞춰 보기">
      <h2>내 피부에 맞춰 보기</h2>
      <p className="note">고르면 위 내용이 바로 바뀌어요</p>
      <h3>고민</h3>
      <ConcernChips onError={() => setMsg(SAVE_FAIL)} onRule={(label) => setMsg(ruleAddedText(label))} />
      <h3>피하고 싶은 것</h3>
      <AvoidList variant="chips" onChange={() => setMsg("")} />
      {msg ? <p className="live" aria-live="polite">{msg}</p> : null}
    </section>
  );
}
