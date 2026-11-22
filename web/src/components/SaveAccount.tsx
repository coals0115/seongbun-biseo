// 「저장해 두기」: 익명 기록을 구글 계정에 묶어 다른 기기·브라우저에서도 이어 쓰게 한다
import { useAccountLink } from "../lib/link";

export function SaveAccount() {
  const { state, message, busy, link } = useAccountLink();
  if (state === "linked") {
    return (
      <div className="callout" role="status">
        <b>구글 계정으로 저장됨</b>
        다른 기기에서도 같은 구글 계정으로 이어서 쓸 수 있어요.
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
            지금 기록은 이 브라우저에만 있어요. 구글 계정에 연결해 두면 기기를 바꿔도 이어 쓸 수 있어요.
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
