// 「저장해 두기」: 이 브라우저의 익명 기록을 구글 계정에 묶는다(linkIdentity).
// 기록은 서버에 익명 계정으로 저장돼 있고, 그 계정에 들어가는 열쇠가 이 브라우저에만 있다.
// 이미 구글 계정에 저장해 둔 사람은 다른 기기·새 브라우저에서 「구글로 로그인」으로 이어 쓴다(signInWithOAuth).
// 화면 맨 아래에 놓이는 줄이라 개인정보 처리 안내 링크도 여기에 둔다(내 루틴·내 피부 화면이 같이 쓴다)
import { useState } from "react";
import { Link } from "react-router-dom";
import { useAccountLink } from "../lib/link";

const PRIVACY = (
  <p className="note privacy-link">
    <Link to="/privacy">개인정보 처리 안내</Link>
  </p>
);

export function SaveAccount() {
  const { state, message, busy, link, signIn } = useAccountLink();
  // 로그인은 이 브라우저에 담아 둔 것을 안 보이게 하므로 한 번 더 묻는다
  const [asking, setAsking] = useState(false);
  if (state === "linked") {
    return (
      <>
        <div className="callout" role="status">
          <b>구글 계정에 저장했어요</b>
          이 브라우저 기록을 구글 계정에 연결했어요.
        </div>
        {PRIVACY}
      </>
    );
  }
  if (state === null && !message) return PRIVACY;
  // 사용자를 못 읽었으면(null) 오류 문장만 보이고, 익명이면 버튼도 보인다
  return (
    <>
      <div className="callout">
        {state === "anonymous"
          ? (
            <>
              <b>저장해 두기</b>
              지금은 이 브라우저에서만 내 기록을 다시 볼 수 있어요. 구글 계정에 연결해 두면 브라우저를 바꾸거나 기록을 지워도 이어서 쓸 수 있어요.
              <button type="button" className="btn-line" disabled={busy} onClick={() => void link()} style={{ marginTop: 10 }}>
                {busy && !asking ? "구글로 이동하는 중이에요" : "구글 계정으로 저장하기"}
              </button>
              {asking
                ? (
                  <div className="signin-ask" role="group" aria-label="구글로 로그인">
                    <p className="note">
                      지금 이 브라우저에 담아 둔 것은 구글 계정의 기록으로 바뀌어요. 여기서 담은 제품과 고른 고민, 피하고 싶은 것은 다시 볼 수 없어요.
                    </p>
                    <div className="mine-btns">
                      <button type="button" disabled={busy} onClick={() => void signIn()}>
                        {busy ? "구글로 이동하는 중이에요" : "구글로 로그인하기"}
                      </button>
                      <button type="button" disabled={busy} onClick={() => setAsking(false)}>취소</button>
                    </div>
                  </div>
                )
                : (
                  <p className="note signin-line">
                    이미 구글 계정에 저장해 뒀나요?{" "}
                    <button type="button" className="linkbtn" disabled={busy} onClick={() => setAsking(true)}>구글로 로그인</button>
                  </p>
                )}
            </>
          )
          : null}
        {message ? <p className="note" role="alert" style={{ margin: "8px 0 0" }}>{message}</p> : null}
      </div>
      {PRIVACY}
    </>
  );
}
