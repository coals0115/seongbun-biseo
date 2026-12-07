// 화면 틀: 위 막대, 구역 제목, 검색 칸, 시트, 알림 (프로토타입 setTop·sec·searchBox·sheet·toast)
import { useEffect, useRef, useState, type KeyboardEvent as ReactKeyboardEvent, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { useNavigate } from "react-router-dom";

const BACK = (
  <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M15 5 8 12l7 7" />
  </svg>
);

/** title 이 있으면 뒤로 + 제목(+ 오른쪽 글자 버튼), 없으면 홈은 로고, 다른 화면은 숨긴다. 제목 없이 뒤로만 두려면 title="" 과 back 을 준다 */
export function TopBar(
  { title, home, back, action }: { title?: string; home?: boolean; /** 제목이 비어도 뒤로 가기를 둔다 */ back?: boolean; /** 오른쪽 글자 버튼: [글자, 누르면] */ action?: [string, () => void] },
) {
  const navigate = useNavigate();
  if (title || back) {
    return (
      <div className="top">
        <button
          className="back"
          type="button"
          aria-label="뒤로"
          onClick={() => (window.history.length > 1 ? navigate(-1) : navigate("/"))}
        >
          {BACK}
        </button>
        <div className="ttl">{title}</div>
        {action ? <button type="button" className="topact" onClick={action[1]}>{action[0]}</button> : null}
      </div>
    );
  }
  return (
    <div className="top" hidden={!home}>
      {home ? <button type="button" className="logo" aria-label="성분 비서">성분 비서</button> : null}
      {home ? <span className="logo-tag">화장품 전성분을 내 기준으로 확인해요</span> : null}
    </div>
  );
}

/** 구역 제목. 끝의 숫자는 흐리게 */
export function Sec({ label, btn }: { label: string; btn?: [string, () => void] }) {
  const m = label.match(/^(.*) (\d+)$/);
  return (
    <div className="eyebrow">
      <span>{m ? <>{m[1]} <em>{m[2]}</em></> : label}</span>
      {btn ? <button type="button" onClick={btn[1]}>{btn[0]}</button> : null}
    </div>
  );
}

export function SearchBox(
  { value, onQuery, onType, placeholder = "제품, 성분, 올리브영 링크, 고민" }: {
    value?: string;
    onQuery: (q: string) => void;
    /** 치는 중인 글(바로 가기용) */
    onType?: (v: string) => void;
    /** 안내 글자. 홈은 「제품 이름, 올리브영 링크」 */
    placeholder?: string;
  },
) {
  const [v, setV] = useState(value ?? "");
  useEffect(() => setV(value ?? ""), [value]);
  return (
    <form
      className="search"
      onSubmit={(e) => {
        e.preventDefault();
        onQuery(v.trim());
      }}
    >
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
        <circle cx="11" cy="11" r="6.5" />
        <path d="m16 16 4 4" />
      </svg>
      <input
        placeholder={placeholder}
        aria-label="검색"
        value={v}
        autoComplete="off"
        enterKeyHint="search"
        onChange={(e) => {
          setV(e.target.value);
          onType?.(e.target.value);
        }}
      />
      {v
        ? (
          <button
            type="button"
            className="clear"
            aria-label="검색어 지우기"
            onClick={() => {
              setV("");
              onType?.("");
            }}
          >
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18" /></svg>
          </button>
        )
        : null}
      <button type="submit">검색</button>
    </form>
  );
}

/**
 * 접는 구역: 제목 줄을 누르면 펼쳐진다(전성분, 더 골라서 피하기, 성분 사전).
 * `summary` 는 접혀 있을 때 제목 아래에 미리 보이는 것(걸리는 성분 이름처럼 펼치지 않아도 알아야 할 것)
 */
export function Fold(
  { title, summary, defaultOpen = false, children }: { title: string; summary?: ReactNode; defaultOpen?: boolean; children: ReactNode },
) {
  const [open, setOpen] = useState(defaultOpen);
  const m = title.match(/^(.*) (\d+개?)$/);
  return (
    <div className="fold">
      <button type="button" className="fold-h" aria-expanded={open} onClick={() => setOpen(!open)}>
        <span>{m ? <>{m[1]} <em>{m[2]}</em></> : title}</span>
        <span className="fold-x">{open ? "접기" : "펼치기"}</span>
      </button>
      {open ? <div className="fold-b">{children}</div> : summary ? <div className="fold-s">{summary}</div> : null}
    </div>
  );
}

let sheetSeq = 0;

/** 초점을 돌려줄 자리가 사라졌을 때 화면 본문으로 보낸다(초점이 body 로 떨어지면 키보드·화면 낭독기가 맨 위부터 다시 간다) */
export function focusScreen() {
  const main = phoneEl().querySelector<HTMLElement>("main");
  if (!main) return;
  if (!main.hasAttribute("tabindex")) main.setAttribute("tabindex", "-1");
  main.focus({ preventScroll: true });
}

const FOCUSABLE = 'a[href],button,input,select,textarea,[tabindex]:not([tabindex="-1"])';
const phoneEl = () => document.querySelector(".phone") ?? document.body;

export function Sheet(
  { title, onClose, children, footer }: {
    title: string;
    onClose: () => void;
    children: ReactNode;
    footer?: ReactNode;
  },
) {
  const close = useRef<HTMLButtonElement>(null);
  const box = useRef<HTMLDivElement>(null);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;
  useEffect(() => {
    // 연 자리로 초점을 돌려준다
    const opener = document.activeElement as HTMLElement | null;
    close.current?.focus();
    return () => {
      if (opener?.isConnected && opener !== document.body) return opener.focus();
      // 시트를 연 버튼이 사라졌으면(빈 화장대 → 담은 화장대처럼 화면이 바뀜) 화면 본문으로 보낸다
      focusScreen();
    };
  }, []);
  useEffect(() => {
    const esc = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    document.addEventListener("keydown", esc);
    return () => document.removeEventListener("keydown", esc);
  }, [onClose]);
  // 브라우저 뒤로 가기: 시트를 열 때 방문 기록에 한 칸을 넣어, 뒤로를 누르면 화면을 떠나지 않고 시트만 닫힌다.
  // 닫기 버튼·Esc·바깥 누르기로 닫으면 넣어 둔 칸을 되돌린다
  const mark = useRef(`sheet-${++sheetSeq}`);
  const backTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  useEffect(() => {
    const id = mark.current;
    const mine = () => (window.history.state as { sheet?: string } | null)?.sheet === id;
    // 개발 모드(StrictMode)는 효과를 한 번 더 돌린다. 그때 예약된 되돌리기를 취소하고 칸을 다시 넣지 않는다
    clearTimeout(backTimer.current);
    if (!mine()) window.history.pushState({ ...(window.history.state as object | null), sheet: id }, "");
    const pop = () => {
      if (!mine()) onCloseRef.current();
    };
    window.addEventListener("popstate", pop);
    return () => {
      window.removeEventListener("popstate", pop);
      // 시트 안에서 다른 화면으로 넘어갔으면 맨 위 칸이 내 칸이 아니므로 되돌리지 않는다
      backTimer.current = setTimeout(() => {
        if (mine()) window.history.back();
      }, 0);
    };
  }, []);
  /** Tab 이 시트 밖으로 나가지 않게 처음과 끝을 잇는다 */
  const trap = (e: ReactKeyboardEvent<HTMLDivElement>) => {
    if (e.key !== "Tab" || !box.current) return;
    const items = [...box.current.querySelectorAll<HTMLElement>(FOCUSABLE)].filter((x) => !x.hasAttribute("disabled"));
    if (!items.length) return;
    const first = items[0], last = items[items.length - 1];
    const at = document.activeElement;
    if (e.shiftKey && (at === first || !box.current.contains(at))) {
      e.preventDefault();
      last.focus();
    } else if (!e.shiftKey && (at === last || !box.current.contains(at))) {
      e.preventDefault();
      first.focus();
    }
  };
  return createPortal(
    <>
      <div className="shade" onClick={onClose} />
      <div className="sheet" role="dialog" aria-modal="true" aria-label={title} ref={box} onKeyDown={trap}>
        <div className="grab" />
        <div className="sh">
          <b>{title}</b>
          <button type="button" className="close" aria-label="닫기" onClick={onClose} ref={close}>
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" aria-hidden="true">
              <path d="M6 6l12 12M18 6 6 18" />
            </svg>
          </button>
        </div>
        <div className="sb">{children}</div>
        {footer}
      </div>
    </>,
    phoneEl(),
  );
}

/** 잠깐 뜨는 알림. undo 가 있으면 8초, 없으면 2.6초. 초점이 안에 있거나 마우스가 올라가 있으면 사라지지 않는다 */
export function Toast({ msg, undo, onDone }: { msg: string; undo?: () => void; onDone: () => void }) {
  const [hold, setHold] = useState(false);
  // 붙일 자리는 처음 한 번만 정한다. 다시 그릴 때 자리가 바뀌면 알림이 새로 만들어져 초점을 잃는다
  const [host] = useState(phoneEl);
  useEffect(() => {
    if (hold) return;
    const t = setTimeout(onDone, undo ? 8000 : 2600);
    return () => clearTimeout(t);
  }, [msg, undo, onDone, hold]);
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
      {undo
        ? (
          <button
            type="button"
            onClick={() => {
              onDone();
              undo();
            }}
          >
            되돌리기
          </button>
        )
        : null}
    </div>,
    host,
  );
}
