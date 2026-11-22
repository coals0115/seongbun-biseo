import { useCallback, useEffect, useRef, useState } from "react";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { ConcernId, RuleId } from "@core/mod.ts";
import { supabase } from "../lib/supabase";
import { ensureSession } from "../lib/session";

export const RULE_IDS: readonly RuleId[] = ["frag", "come", "alc", "talc", "ster"];
const CONCERN_IDS: readonly string[] = [
  "acne", "dry", "sens", "tone", "oil", "red", "pore", "wrinkle",
];

export interface ProfileDeps {
  client: SupabaseClient;
  getUserId: () => Promise<string>;
}

export const defaultDeps: ProfileDeps = {
  client: supabase,
  getUserId: async () => (await ensureSession()).userId,
};

/** 아는 규칙만, 정해진 순서로, 중복 없이 */
const cleanRules = (xs: readonly string[] | null | undefined): RuleId[] =>
  RULE_IDS.filter((r) => (xs ?? []).includes(r));
const cleanConcerns = (xs: readonly string[] | null | undefined): ConcernId[] =>
  [...new Set(xs ?? [])].filter((c) => CONCERN_IDS.includes(c)) as ConcernId[];

export interface ProfileData {
  rules: RuleId[];
  concerns: ConcernId[];
}

/** 훅 없이 쓰는 읽기·쓰기(테스트·화면 밖 코드용). 행이 없으면 규칙 모두 꺼짐 */
export function profileApi(deps: ProfileDeps = defaultDeps) {
  return {
    async read(): Promise<ProfileData> {
      await deps.getUserId(); // 세션이 있어야 RLS 가 본인 행만 돌려준다
      const { data, error } = await deps.client.from("profiles").select("rules,concerns")
        .maybeSingle();
      if (error) throw new Error(`profiles 읽기 실패: ${error.message}`);
      const row = data as { rules: string[]; concerns: string[] } | null;
      return { rules: cleanRules(row?.rules), concerns: cleanConcerns(row?.concerns) };
    },
    /** 두 칸을 한 번에 저장한다(가장 최근 전체 상태) */
    async save(p: ProfileData): Promise<void> {
      const user_id = await deps.getUserId();
      const { error } = await deps.client.from("profiles").upsert({
        user_id,
        rules: p.rules,
        concerns: p.concerns,
        updated_at: new Date().toISOString(),
      });
      if (error) throw new Error(`profiles 저장 실패: ${error.message}`);
    },
    async saveRules(rules: RuleId[]): Promise<void> {
      const user_id = await deps.getUserId();
      const { error } = await deps.client.from("profiles").upsert({
        user_id,
        rules,
        updated_at: new Date().toISOString(),
      });
      if (error) throw new Error(`profiles 저장 실패: ${error.message}`);
    },
    async saveConcerns(concerns: ConcernId[]): Promise<void> {
      const user_id = await deps.getUserId();
      const { error } = await deps.client.from("profiles").upsert({
        user_id,
        concerns,
        updated_at: new Date().toISOString(),
      });
      if (error) throw new Error(`profiles 저장 실패: ${error.message}`);
    },
  };
}

export function useProfile(deps: ProfileDeps = defaultDeps): {
  rules: Set<RuleId>;
  concerns: ConcernId[];
  ready: boolean;
  error: string | null;
  setRule(id: RuleId, on: boolean): Promise<void>;
  setConcerns(ids: ConcernId[]): Promise<void>;
} {
  const [state, setState] = useState<ProfileData>({ rules: [], concerns: [] });
  const [ready, setReady] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const latest = useRef(state); // 화면에 보이는(낙관적) 값
  const confirmed = useRef<ProfileData>({ rules: [], concerns: [] }); // 서버가 받은 마지막 값
  const loaded = useRef(false);
  const failed = useRef<string | null>(null);
  const queue = useRef<Promise<unknown>>(Promise.resolve());
  const pending = useRef(0);
  const api = useRef(profileApi(deps));

  const commit = (next: ProfileData) => {
    latest.current = next;
    setState(next);
  };

  const readP = useRef<Promise<void>>(undefined as unknown as Promise<void>);
  useEffect(() => {
    let alive = true;
    readP.current = api.current.read().then((p) => {
      loaded.current = true;
      confirmed.current = p;
      if (alive) {
        commit(p);
        setReady(true);
      }
    }).catch((e: Error) => {
      failed.current = e.message;
      if (alive) {
        setError(e.message);
        setReady(true);
      }
    });
    return () => {
      alive = false;
    };
  }, []);

  /** 첫 읽기를 기다린다. 못 읽었으면 던진다(빈 상태로 덮어쓰지 않는다) */
  const guard = async () => {
    if (!loaded.current && !failed.current) await readP.current;
    if (failed.current) throw new Error(failed.current);
  };

  const mutate = async (field: "rules" | "concerns", value: RuleId[] | ConcernId[]) => {
    commit({ ...latest.current, [field]: value } as ProfileData);
    pending.current += 1;
    const run = queue.current.then(async () => {
      const snapshot = latest.current; // 저장 시점의 가장 최근 전체 상태
      await api.current.save(snapshot);
      confirmed.current = snapshot;
    });
    queue.current = run.catch(() => {});
    try {
      await run;
    } catch (e) {
      // 뒤에 저장이 더 남아 있으면 그 저장이 최신 상태를 다시 쓴다. 마지막 저장이 실패했을 때만 이 칸을 되돌린다.
      if (pending.current === 1) {
        commit({ ...latest.current, [field]: confirmed.current[field] } as ProfileData);
      }
      throw e;
    } finally {
      pending.current -= 1;
    }
  };

  const setRule = useCallback(async (id: RuleId, on: boolean) => {
    if (!loaded.current) await guard();
    else if (failed.current) throw new Error(failed.current);
    const set = new Set(latest.current.rules);
    if (on) set.add(id);
    else set.delete(id);
    await mutate("rules", cleanRules([...set]));
  }, []);

  const setConcerns = useCallback(async (ids: ConcernId[]) => {
    if (!loaded.current) await guard();
    else if (failed.current) throw new Error(failed.current);
    await mutate("concerns", cleanConcerns(ids));
  }, []);

  return { rules: new Set(state.rules), concerns: state.concerns, ready, error, setRule, setConcerns };
}
