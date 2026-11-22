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
  setRule(id: RuleId, on: boolean): Promise<void>;
  setConcerns(ids: ConcernId[]): Promise<void>;
} {
  const [state, setState] = useState<ProfileData>({ rules: [], concerns: [] });
  const [ready, setReady] = useState(false);
  const latest = useRef(state); // 연속 호출에서도 가장 최근 값을 기준으로 한다
  const api = useRef(profileApi(deps));

  const commit = (next: ProfileData) => {
    latest.current = next;
    setState(next);
  };

  useEffect(() => {
    let alive = true;
    api.current.read().then((p) => {
      if (!alive) return;
      commit(p);
      setReady(true);
    }).catch(() => {
      if (alive) setReady(true); // 못 읽으면 모두 꺼진 채로 둔다
    });
    return () => {
      alive = false;
    };
  }, []);

  const setRule = useCallback(async (id: RuleId, on: boolean) => {
    const before = latest.current;
    const set = new Set(before.rules);
    if (on) set.add(id);
    else set.delete(id);
    const rules = cleanRules([...set]);
    commit({ ...before, rules });
    try {
      await api.current.saveRules(rules);
    } catch (e) {
      commit({ ...latest.current, rules: before.rules });
      throw e;
    }
  }, []);

  const setConcerns = useCallback(async (ids: ConcernId[]) => {
    const before = latest.current;
    const concerns = cleanConcerns(ids);
    commit({ ...before, concerns });
    try {
      await api.current.saveConcerns(concerns);
    } catch (e) {
      commit({ ...latest.current, concerns: before.concerns });
      throw e;
    }
  }, []);

  return { rules: new Set(state.rules), concerns: state.concerns, ready, setRule, setConcerns };
}
