// 내 피부 화면 맨 위의 계정 줄.
// - 구글로 로그인한 사람: 계정 이름(없으면 메일 앞부분)과 「로그아웃」. 로그아웃하면 시작 화면으로 간다
// - 익명이고 고민·피하고 싶은 것·담은 제품이 있다: 「구글로 저장해 두면 다른 기기에서도 이어 써요」 + 저장 버튼.
//   이 익명 사용자에 구글을 붙이므로(linkIdentity) 사용자 id 가 그대로이고 기록이 이어진다
// - 익명이고 아무것도 없다: 「로그인하기」(구글 로그인. 붙일 기록이 없다)
// 붙이려는 구글 계정에 이미 기록이 있으면 돌아온 뒤 AccountReturn 이 그 계정으로 로그인할지 묻는다
import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { accountInfo, signOut, startGoogle, type AccountInfo } from "../lib/link";
import { eraseMine } from "../lib/erase";
import { forgetWelcomed } from "../lib/welcome";
import { useAppData } from "../state";

export function PrivacyLink() {
  return (
    <p className="note privacy-link">
      <Link to="/privacy">개인정보 처리 안내</Link>
    </p>
  );
}

/** 로그아웃: 세션을 지우고 시작 화면을 처음부터 연다(앱 데이터를 새로 읽게 주소를 새로 연다) */
export async function logoutToWelcome(go: (url: string) => void = (u) => location.assign(u)) {
  await signOut();
  forgetWelcomed();
  go("/welcome");
}

export function SaveAccount() {
  const { concerns, rules, shelf } = useAppData();
  const [me, setMe] = useState<AccountInfo | null>(null);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  useEffect(() => {
    let alive = true;
    void accountInfo().then((x) => alive && setMe(x));
    return () => {
      alive = false;
    };
  }, []);
  if (!me || me.state === null) return null;

  if (me.state === "linked") {
    return (
      <section className="acct" aria-label="내 계정">
        <span className="acct-tx">
          <b>{me.name ?? "구글 계정"}</b>
          <small>구글 계정에 저장하고 있어요</small>
        </span>
        <button
          type="button"
          className="acct-btn"
          disabled={busy}
          onClick={() => {
            setBusy(true);
            void logoutToWelcome();
          }}
        >
          로그아웃
        </button>
      </section>
    );
  }

  const hasRecord = concerns.length > 0 || rules.size > 0 || shelf.length > 0;
  const go = async () => {
    setBusy(true);
    setMsg(null);
    const r = await startGoogle(hasRecord);
    if (!r.ok) {
      setMsg(r.message);
      setBusy(false);
    }
  };
  return (
    <section className={"acct" + (hasRecord ? " keep" : "")} aria-label="내 계정">
      <span className="acct-tx">
        <b>{hasRecord ? "구글로 저장해 두면 다른 기기에서도 이어 써요" : "로그인하지 않고 쓰는 중이에요"}</b>
        <small>{hasRecord ? "지금은 이 브라우저에서만 내 기록을 다시 볼 수 있어요." : "고른 것은 이 브라우저에 남아요."}</small>
      </span>
      <button type="button" className={"acct-btn" + (hasRecord ? " main" : "")} disabled={busy} onClick={() => void go()}>
        {busy ? "이동하는 중" : hasRecord ? "구글로 저장" : "로그인하기"}
      </button>
      {msg ? <p className="note acct-msg" role="alert">{msg}</p> : null}
    </section>
  );
}

/**
 * 내 기록 모두 지우기. 한 번 더 묻고(브라우저 확인 창은 쓰지 않는다) 지운 뒤 로그아웃해 시작 화면으로 간다.
 * 구글 계정 자체는 지우지 않는다(구글 쪽 연결은 남고, 다시 로그인하면 빈 기록으로 시작한다)
 */
export function EraseMine() {
  const [ask, setAsk] = useState(false);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const run = async () => {
    setBusy(true);
    setMsg(null);
    const r = await eraseMine();
    if (!r.ok) {
      setMsg(r.message);
      setBusy(false);
      return;
    }
    await logoutToWelcome();
  };
  return (
    <section className="erase" aria-label="내 기록 지우기">
      {ask
        ? (
          <>
            <p className="note">내 피부, 담은 제품, 물어보기 대화를 모두 지워요. 지우면 되돌릴 수 없어요.</p>
            <div className="erase-btns">
              <button type="button" className="btn-line" disabled={busy} onClick={() => setAsk(false)}>그대로 두기</button>
              <button type="button" className="btn-line danger" disabled={busy} onClick={() => void run()}>
                {busy ? "지우는 중" : "모두 지우기"}
              </button>
            </div>
          </>
        )
        : <button type="button" className="textbtn" onClick={() => setAsk(true)}>내 기록 모두 지우기</button>}
      {msg ? <p className="note" role="alert">{msg}</p> : null}
    </section>
  );
}
