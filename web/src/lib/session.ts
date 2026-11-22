import { useCallback, useEffect, useRef, useState } from "react";
import { supabase } from "./supabase";

export type AppSession = { userId: string; accessToken: string };

let pending: Promise<AppSession> | null = null;

async function load(): Promise<AppSession> {
  const { data } = await supabase.auth.getSession();
  let session = data.session;
  if (!session) {
    const res = await supabase.auth.signInAnonymously();
    if (res.error || !res.data.session) {
      throw res.error ?? new Error("익명 로그인에 실패했다");
    }
    session = res.data.session;
  }
  return { userId: session.user.id, accessToken: session.access_token };
}

/** 세션이 없으면 익명 로그인을 한다. 동시에 불러도 진행 중인 로그인은 하나만 쓴다. */
export function ensureSession(): Promise<AppSession> {
  if (!pending) {
    pending = load().finally(() => {
      pending = null;
    });
  }
  return pending;
}

/** session 은 준비되기 전에는 null. 로그인이 실패하면 error 에 이유를 두고, retry 로 다시 한다 */
export function useSession(): {
  session: AppSession | null;
  error: string | null;
  retry(): Promise<void>;
} {
  const [session, setSession] = useState<AppSession | null>(null);
  const [error, setError] = useState<string | null>(null);
  const alive = useRef(true);
  const start = useCallback(async () => {
    setError(null);
    try {
      const s = await ensureSession();
      if (alive.current) setSession(s);
    } catch (e) {
      if (alive.current) setError(e instanceof Error ? e.message : String(e));
    }
  }, []);
  useEffect(() => {
    alive.current = true;
    void start();
    return () => {
      alive.current = false;
    };
  }, [start]);
  return { session, error, retry: start };
}
