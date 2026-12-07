// 화면 틀: 위 막대, 구역 제목, 검색 칸, 시트, 알림 (프로토타입 setTop·sec·searchBox·sheet·toast)
import { useEffect, useRef, useState, type KeyboardEvent as ReactKeyboardEvent, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { useNavigate } from "react-router-dom";

const BACK = (
  <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M15 5 8 12l7 7" />
  </svg>
);

/** title 이 있으면 뒤로 + 제목, 없으면 홈은 로고, 다른 화면은 숨긴다 */
export function TopBar({ title, home }: { title?: string; home?: boolean }) {
  const navigate = useNavigate();
  if (title) {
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
      </div>
    );
  }
  return (
    <div className="top" hidden={!home}>
      {home ? <button type="button" className="logo" aria-label="성분 비서">성분 비서</button> : null}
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
  { value, onQuery, onType }: { value?: string; onQuery: (q: string) => void; /** 치는 중인 글(바로 가기용) */ onType?: (v: string) => void },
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
        placeholder="제품, 성분, 올리브영 링크, 고민"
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
      <button type="submit">찾기</button>
    </form>
  );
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
  useEffect(() => {
    // 연 자리로 초점을 돌려준다
    const opener = document.activeElement as HTMLElement | null;
    close.current?.focus();
    return () => opener?.focus?.();
  }, []);
  useEffect(() => {
    const esc = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    document.addEventListener("keydown", esc);
    return () => document.removeEventListener("keydown", esc);
  }, [onClose]);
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
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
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

/** 잠깐 뜨는 알림. undo 가 있으면 6초, 없으면 2.6초 */
export function Toast({ msg, undo, onDone }: { msg: string; undo?: () => void; onDone: () => void }) {
  useEffect(() => {
    const t = setTimeout(onDone, undo ? 6000 : 2600);
    return () => clearTimeout(t);
  }, [msg, undo, onDone]);
  return createPortal(
    <div className="toast" role="status">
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
    phoneEl(),
  );
}
