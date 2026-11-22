import { useEffect, useState } from "react";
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

/** 세션이 준비되기 전에는 null. */
export function useSession(): AppSession | null {
  const [session, setSession] = useState<AppSession | null>(null);
  useEffect(() => {
    let alive = true;
    ensureSession().then((s) => alive && setSession(s)).catch(() => {});
    return () => {
      alive = false;
    };
  }, []);
  return session;
}
