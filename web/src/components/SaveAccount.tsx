// 「저장해 두기」: 이 브라우저의 익명 기록을 구글 계정에 묶는다(linkIdentity).
// 다른 기기에서 구글로 로그인해 이어 쓰는 길은 아직 없다(계획 5 판정: 뒤로 미룸). 그래서 문구도 그 약속을 하지 않는다
import { useAccountLink } from "../lib/link";

export function SaveAccount() {
  const { state, message, busy, link } = useAccountLink();
  if (state === "linked") {
    return (
      <div className="callout" role="status">
        <b>구글 계정으로 저장됨</b>
        이 브라우저 기록이 구글 계정에 묶여 있어요.
      </div>
    );
  }
  if (state === null && !message) return null;
  // 사용자를 못 읽었으면(null) 오류 문장만 보이고, 익명이면 버튼도 보인다
  return (
    <div className="callout">
      {state === "anonymous"
        ? (
          <>
            <b>저장해 두기</b>
            지금 기록은 이 브라우저에만 있어요. 버튼을 누르면 이 브라우저 기록을 구글 계정에 묶어 둬요.
            <button type="button" className="btn-line" disabled={busy} onClick={() => void link()} style={{ marginTop: 10 }}>
              {busy ? "구글로 이동하는 중이에요" : "구글 계정으로 저장하기"}
            </button>
          </>
        )
        : null}
      {message ? <p className="note" role="alert" style={{ margin: "8px 0 0" }}>{message}</p> : null}
    </div>
  );
}
