// 익명 사용자에게 구글 계정을 연결한다(linkIdentity). 연결해도 사용자 id 가 그대로라 기록이 이어진다
import { useCallback, useEffect, useState } from "react";
import { supabase } from "./supabase";

export type LinkResult = { ok: true } | { ok: false; message: string };

export const ALREADY_LINKED = "이 구글 계정은 이미 다른 기록에 연결돼 있어요";
export const LINK_FAIL = "구글 계정을 연결하지 못했어요. 잠시 뒤 다시 눌러 주세요";

/** 테스트에서 가짜로 바꿔 끼우는 부분만 적은 클라이언트 모양 */
export interface LinkClient {
  auth: {
    linkIdentity(
      c: { provider: "google"; options?: { redirectTo?: string } },
    ): Promise<{ error: { code?: string; message?: string } | null }>;
    getUser(): Promise<{ data: { user: { is_anonymous?: boolean } | null } }>;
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

/** 익명이면 "anonymous", 계정이 연결돼 있으면 "linked", 사용자를 못 읽으면 null */
export async function accountState(
  client: LinkClient = supabase as unknown as LinkClient,
): Promise<"anonymous" | "linked" | null> {
  try {
    const { data } = await client.auth.getUser();
    if (!data.user) return null;
    return data.user.is_anonymous ? "anonymous" : "linked";
  } catch {
    return null;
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
  return { state, message, busy, link };
}
