// 익명 사용자에게 구글 계정을 연결한다(linkIdentity). 연결해도 사용자 id 가 그대로라 기록이 이어진다
import { useCallback, useEffect, useState } from "react";
import { supabase } from "./supabase";

export type LinkResult = { ok: true } | { ok: false; message: string };

export const ALREADY_LINKED = "이 구글 계정에는 이미 저장한 기록이 있어요. 그 계정으로 로그인하면, 이 기기에서 고른 것을 더할지 물어볼게요.";
export const LINK_FAIL = "구글 계정을 연결하지 못했어요. 잠시 뒤 다시 눌러 주세요.";
export const SIGNIN_FAIL = "구글로 로그인하지 못했어요. 잠시 뒤 다시 눌러 주세요.";

/** 테스트에서 가짜로 바꿔 끼우는 부분만 적은 클라이언트 모양 */
export interface LinkClient {
  auth: {
    linkIdentity(
      c: { provider: "google"; options?: { redirectTo?: string } },
    ): Promise<{ error: { code?: string; message?: string } | null }>;
    getUser(): Promise<{ data: { user: { is_anonymous?: boolean } | null } }>;
    signInWithOAuth?(
      c: { provider: "google"; options?: { redirectTo?: string } },
    ): Promise<{ error: { code?: string; message?: string } | null }>;
  };
}

const isAlreadyLinked = (e: { code?: string; message?: string }) =>
  e.code === "identity_already_exists" || /already (been )?linked|already exists/i.test(e.message ?? "");

/** 구글 로그인 화면으로 보낸다. 성공하면 브라우저가 이동하므로 이 함수는 사실상 돌아오지 않는다 */
export async function linkGoogle(
  client: LinkClient = supabase as unknown as LinkClient,
  loc: { origin: string; pathname: string } = location,
): Promise<LinkResult> {
  try {
    const { error } = await client.auth.linkIdentity({
      provider: "google",
      options: { redirectTo: loc.origin + loc.pathname },
    });
    if (!error) return { ok: true };
    return { ok: false, message: isAlreadyLinked(error) ? ALREADY_LINKED : LINK_FAIL };
  } catch {
    return { ok: false, message: LINK_FAIL };
  }
}

/**
 * 이미 구글 계정에 저장해 둔 사람이 다른 기기·새 브라우저에서 이어 쓰는 길(signInWithOAuth).
 * linkIdentity 와 달리 지금의 익명 사용자를 그 구글 계정의 사용자로 바꾼다. 그래서 이 브라우저의 익명 기록은
 * 화면에서 안 보이게 된다(지워지지는 않지만 다시 들어갈 길이 없다). 부르기 전에 화면이 그 점을 알린다.
 * 성공하면 브라우저가 구글로 이동하고, 돌아오면 Supabase 클라이언트가 주소의 토큰으로 세션을 바꾼다.
 * 그 뒤는 연결 때와 같다(state.tsx 가 isOAuthReturn 을 보고 내 기준·화장대를 다시 읽는다)
 */
export async function signInGoogle(
  client: LinkClient = supabase as unknown as LinkClient,
  loc: { origin: string; pathname: string } = location,
): Promise<LinkResult> {
  try {
    if (!client.auth.signInWithOAuth) return { ok: false, message: SIGNIN_FAIL };
    const { error } = await client.auth.signInWithOAuth({
      provider: "google",
      options: { redirectTo: loc.origin + loc.pathname },
    });
    return error ? { ok: false, message: SIGNIN_FAIL } : { ok: true };
  } catch {
    return { ok: false, message: SIGNIN_FAIL };
  }
}

/** 익명이면 "anonymous", 계정이 연결돼 있으면 "linked", 사용자를 못 읽으면 null */
export async function accountState(
  client: LinkClient = supabase as unknown as LinkClient,
): Promise<"anonymous" | "linked" | null> {
  return (await accountInfo(client)).state;
}

export interface AccountInfo {
  state: "anonymous" | "linked" | null;
  /** 구글 계정 이름. 없으면 메일 앞부분 */
  name: string | null;
  id: string | null;
}

type UserLike = {
  id?: string;
  is_anonymous?: boolean;
  email?: string | null;
  user_metadata?: { full_name?: unknown; name?: unknown; email?: unknown } | null;
};

/** 화면에 부를 이름: 구글 이름 → 메일 앞부분 */
export function displayName(u: UserLike | null | undefined): string | null {
  if (!u) return null;
  const m = u.user_metadata ?? {};
  for (const v of [m.full_name, m.name]) if (typeof v === "string" && v.trim()) return v.trim();
  const mail = u.email || (typeof m.email === "string" ? m.email : "");
  return mail ? mail.split("@")[0] : null;
}

/** 사용자 상태와 이름을 한 번에 읽는다. 못 읽으면 state 가 null */
export async function accountInfo(client: LinkClient = supabase as unknown as LinkClient): Promise<AccountInfo> {
  try {
    const { data } = await client.auth.getUser();
    const u = data.user as UserLike | null;
    if (!u) return { state: null, name: null, id: null };
    return { state: u.is_anonymous ? "anonymous" : "linked", name: u.is_anonymous ? null : displayName(u), id: u.id ?? null };
  } catch {
    return { state: null, name: null, id: null };
  }
}

/** 구글에서 돌아올 자리. 허용 목록(`origin/**`) 안의 앱 주소다 */
const home = (loc: { origin: string }) => ({ origin: loc.origin, pathname: "/" });

/**
 * 「구글로 시작하기」·「로그인하기」. 기록을 잃지 않는 길을 고른다.
 * - 세션이 없다(처음 온 사람, 로그아웃한 사람): 구글 로그인(signInWithOAuth). 익명 기록이 아예 없다
 * - 익명이고 이 기기에 기록이 있다: 그 익명 사용자에 구글을 붙인다(linkIdentity). 사용자 id 가 그대로라 기록이 이어진다.
 *   그 구글 계정에 이미 기록이 있으면 돌아온 주소에 오류가 붙고, 앱이 「그 계정으로 로그인 + 이 기기 것 더하기」를 묻는다
 * - 익명이고 기록이 없다: 구글 로그인. 붙일 것이 없으니 이미 쓰던 구글 계정이어도 한 번에 들어간다
 * 돌아오는 곳은 홈이다. 처음 온 사람은 홈의 고민 질문(첫 진입)으로 이어진다
 */
export async function startGoogle(
  hasRecord: boolean,
  client: LinkClient & { auth: { getSession?: () => Promise<{ data: { session: { user?: { is_anonymous?: boolean } } | null } }> } } =
    supabase as unknown as LinkClient,
  loc: { origin: string } = location,
): Promise<LinkResult> {
  let anon = false;
  try {
    const s = await client.auth.getSession?.();
    anon = !!s?.data.session?.user?.is_anonymous;
  } catch {
    anon = false;
  }
  return anon && hasRecord ? linkGoogle(client, home(loc)) : signInGoogle(client, home(loc));
}

/** 로그아웃. 실패해도 이 브라우저의 세션은 지운다(scope local 이 기본) */
export async function signOut(client: { auth: { signOut(): Promise<unknown> } } = supabase): Promise<void> {
  try {
    await client.auth.signOut();
  } catch {
    // 서버에 못 알려도 화면은 시작 화면으로 간다
  }
}

/* ── 이미 기록이 있는 구글 계정으로 들어갈 때 이 기기 것을 들고 가기 ─────────────────── */

export interface Carry {
  /** 들고 온 익명 사용자 id(같은 사용자로 돌아오면 더할 것이 없다) */
  from: string | null;
  concerns: string[];
  rules: string[];
  refs: Record<string, string>;
  shelf: string[];
}
const CARRY_KEY = "seongbun.carry";

export function stashCarry(c: Carry): void {
  try {
    localStorage.setItem(CARRY_KEY, JSON.stringify(c));
  } catch {
    // 저장이 막히면 들고 가지 못한다(로그인은 그대로 한다)
  }
}
export function readCarry(): Carry | null {
  try {
    const v = JSON.parse(localStorage.getItem(CARRY_KEY) ?? "null");
    if (!v || typeof v !== "object") return null;
    const arr = (x: unknown) => (Array.isArray(x) ? x.filter((y) => typeof y === "string") : []);
    return {
      from: typeof v.from === "string" ? v.from : null,
      concerns: arr(v.concerns),
      rules: arr(v.rules),
      refs: v.refs && typeof v.refs === "object" ? v.refs : {},
      shelf: arr(v.shelf),
    };
  } catch {
    return null;
  }
}
export function clearCarry(): void {
  try {
    localStorage.removeItem(CARRY_KEY);
  } catch {
    // 지우지 못해도 다음에 같은 사용자면 더할 것이 없다고 본다
  }
}

type Loc = { search: string; hash: string };

const params = (loc: Loc) => [new URLSearchParams(loc.search), new URLSearchParams(loc.hash.replace(/^#/, ""))];

/** 구글 로그인 화면에서 돌아왔나: 주소에 코드·토큰·오류가 붙어 있다 */
export function isOAuthReturn(loc: Loc): boolean {
  return params(loc).some((p) => p.has("code") || p.has("access_token") || p.has("error_code") || p.has("error_description"));
}

/** 돌아온 주소에 연결 실패가 붙어 있으면 보여 줄 문장. 없으면 null */
export function linkReturnError(loc: Loc): string | null {
  for (const p of params(loc)) {
    const code = p.get("error_code");
    const desc = p.get("error_description");
    if (!code && !desc && !p.get("error")) continue;
    return isAlreadyLinked({ code: code ?? undefined, message: desc ?? undefined }) ? ALREADY_LINKED : LINK_FAIL;
  }
  return null;
}

/** 돌아온 뒤 주소에서 코드·토큰·오류를 지운다(새로고침해도 같은 오류가 다시 안 뜨게) */
function stripReturnParams() {
  try {
    history.replaceState(null, "", location.pathname);
  } catch {
    // 주소를 못 고쳐도 화면은 그대로 쓴다
  }
}

/** 화면 맨 위 한 번 읽는 값: 돌아왔을 때의 오류 문장. 읽으면서 주소를 정리한다 */
let returnError: string | null | undefined;
export function takeReturnError(loc: Loc = location): string | null {
  if (returnError === undefined) {
    returnError = linkReturnError(loc);
    if (isOAuthReturn(loc)) stripReturnParams();
  }
  return returnError;
}

/** 「저장해 두기」 줄이 쓰는 상태 */
export function useAccountLink(): {
  state: "anonymous" | "linked" | null;
  message: string | null;
  busy: boolean;
  link(): Promise<void>;
  /** 이미 저장해 둔 구글 계정으로 로그인한다(이 브라우저의 익명 기록 대신 그 계정의 기록을 본다) */
  signIn(): Promise<void>;
} {
  const [state, setState] = useState<"anonymous" | "linked" | null>(null);
  const [message, setMessage] = useState<string | null>(() => takeReturnError());
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    let alive = true;
    void accountState().then((s) => {
      if (alive) setState(s);
    });
    return () => {
      alive = false;
    };
  }, []);
  const link = useCallback(async () => {
    setBusy(true);
    setMessage(null);
    const r = await linkGoogle();
    if (!r.ok) {
      setMessage(r.message);
      setBusy(false);
    }
  }, []);
  const signIn = useCallback(async () => {
    setBusy(true);
    setMessage(null);
    const r = await signInGoogle();
    if (!r.ok) {
      setMessage(r.message);
      setBusy(false);
    }
  }, []);
  return { state, message, busy, link, signIn };
}
