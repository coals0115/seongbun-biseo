import { useCallback, useEffect, useRef, useState } from "react";
import type { SupabaseClient } from "@supabase/supabase-js";
import { isCustomRuleId, PRESET_RULES, SAFETY, type ConcernId, type RuleId } from "@core/mod.ts";
import { supabase } from "../lib/supabase";
import { ensureSession } from "../lib/session";

export const RULE_IDS: readonly RuleId[] = [...PRESET_RULES, ...SAFETY].map((r) => r.id);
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

/** 내가 고른 성분은 100개까지만 둔다 */
const CUSTOM_MAX = 100;

/** 아는 규칙만, 정해진 순서로(스위치 기준 → 내가 고른 성분은 넣은 순서), 중복 없이 */
const cleanRules = (xs: readonly string[] | null | undefined): RuleId[] => {
  const all = xs ?? [];
  const custom = [...new Set(all.filter(isCustomRuleId))].slice(0, CUSTOM_MAX);
  return [...RULE_IDS.filter((r) => all.includes(r)), ...custom];
};
const cleanConcerns = (xs: readonly string[] | null | undefined): ConcernId[] =>
  [...new Set(xs ?? [])].filter((c) => CONCERN_IDS.includes(c)) as ConcernId[];
/** 되묻기 답: 아는 고민 → 고른 갈래 글. 그 밖의 값은 버린다 */
const cleanAnswers = (x: unknown): Answers => {
  const out: Answers = {};
  if (!x || typeof x !== "object" || Array.isArray(x)) return out;
  for (const [k, v] of Object.entries(x as Record<string, unknown>)) {
    if (CONCERN_IDS.includes(k) && typeof v === "string" && v) out[k as ConcernId] = v;
  }
  return out;
};
const cleanSkin = (x: unknown): string | null => (typeof x === "string" && x ? x : null);

/** 고민마다 되물은 갈래(REFKW 라벨). profiles.answers 에 저장한다 */
export type Answers = Partial<Record<ConcernId, string>>;

export interface ProfileData {
  rules: RuleId[];
  concerns: ConcernId[];
  skin: string | null;
  answers: Answers;
}

const EMPTY: ProfileData = { rules: [], concerns: [], skin: null, answers: {} };

/** 훅 없이 쓰는 읽기·쓰기(테스트·화면 밖 코드용). 행이 없으면 규칙 모두 꺼짐 */
export function profileApi(deps: ProfileDeps = defaultDeps) {
  const upsert = async (fields: Partial<ProfileData>) => {
    const user_id = await deps.getUserId();
    const { error } = await deps.client.from("profiles").upsert({
      user_id,
      ...fields,
      updated_at: new Date().toISOString(),
    });
    if (error) throw new Error(`profiles 저장 실패: ${error.message}`);
  };
  return {
    async read(): Promise<ProfileData> {
      // 세션이 있어야 RLS 가 본인 행만 돌려준다. 그래도 본인 user_id 로 한 번 더 거른다
      const user_id = await deps.getUserId();
      const { data, error } = await deps.client.from("profiles").select("rules,concerns,skin,answers")
        .eq("user_id", user_id).maybeSingle();
      if (error) throw new Error(`profiles 읽기 실패: ${error.message}`);
      const row = data as { rules: string[]; concerns: string[]; skin?: unknown; answers?: unknown } | null;
      return {
        rules: cleanRules(row?.rules),
        concerns: cleanConcerns(row?.concerns),
        skin: cleanSkin(row?.skin),
        answers: cleanAnswers(row?.answers),
      };
    },
    /** 네 칸을 한 번에 저장한다(가장 최근 전체 상태) */
    save: (p: ProfileData) => upsert(p),
    saveRules: (rules: RuleId[]) => upsert({ rules }),
    saveConcerns: (concerns: ConcernId[]) => upsert({ concerns }),
  };
}

export function useProfile(deps: ProfileDeps = defaultDeps): {
  rules: Set<RuleId>;
  concerns: ConcernId[];
  skin: string | null;
  answers: Answers;
  ready: boolean;
  error: string | null;
  setRule(id: RuleId, on: boolean): Promise<void>;
  setConcerns(ids: ConcernId[]): Promise<void>;
  setSkin(t: string | null): Promise<void>;
  setAnswer(c: ConcernId, label: string | null): Promise<void>;
  /** 줄 선 저장이 모두 끝나면 풀린다(실패해도 풀린다) */
  flush(): Promise<void>;
  /** 첫 읽기를 못 했으면 실패 표시를 지우고 다시 읽는다 */
  reload(): Promise<void>;
} {
  const [state, setState] = useState<ProfileData>(EMPTY);
  const [ready, setReady] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const latest = useRef(state); // 화면에 보이는(낙관적) 값
  const confirmed = useRef<ProfileData>(EMPTY); // 서버가 받은 마지막 값
  const loaded = useRef(false);
  const failed = useRef<string | null>(null);
  const queue = useRef<Promise<unknown>>(Promise.resolve());
  const pending = useRef(0);
  const alive = useRef(true);
  const api = useRef(profileApi(deps));

  const commit = (next: ProfileData) => {
    latest.current = next;
    setState(next);
  };

  const readP = useRef<Promise<void>>(Promise.resolve());
  const startRead = () => {
    readP.current = api.current.read().then((p) => {
      loaded.current = true;
      failed.current = null;
      confirmed.current = p;
      if (alive.current) {
        commit(p);
        setError(null);
        setReady(true);
      }
    }).catch((e: Error) => {
      failed.current = e.message;
      if (alive.current) {
        setError(e.message);
        setReady(true);
      }
    });
    return readP.current;
  };

  useEffect(() => {
    alive.current = true;
    if (!loaded.current) void startRead();
    return () => {
      alive.current = false;
    };
  }, []);

  const reload = useCallback(async () => {
    if (loaded.current) return;
    failed.current = null;
    setError(null);
    await startRead();
  }, []);

  /** 첫 읽기를 기다린다. 못 읽었으면 던진다(빈 상태로 덮어쓰지 않는다).
   * 이미 읽었으면 기다리지 않는다(화면이 그 자리에서 바뀌게) */
  const guard = async () => {
    if (!loaded.current && !failed.current) await readP.current;
    if (failed.current) throw new Error(failed.current);
  };
  const ok = () => loaded.current && !failed.current;

  const mutate = async <K extends keyof ProfileData>(field: K, value: ProfileData[K]) => {
    commit({ ...latest.current, [field]: value });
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
      // 뒤에 저장이 더 남아 있으면 그 저장이 최신 상태를 다시 쓴다. 마지막 저장이 실패했을 때만 되돌린다.
      // 저장은 늘 전체 상태를 쓰므로, 되돌릴 때도 이 칸만이 아니라 서버가 받은 마지막 전체 상태로 돌린다.
      // (고민 칩은 고민·갈래·규칙을 한꺼번에 저장한다. 이 칸만 되돌리면 앞서 실패한 고민 칩이 켜진 채 남는다)
      if (pending.current === 1) commit(confirmed.current);
      throw e;
    } finally {
      pending.current -= 1;
    }
  };

  const setRule = useCallback(async (id: RuleId, on: boolean) => {
    if (!ok()) await guard();
    const set = new Set(latest.current.rules);
    if (on) set.add(id);
    else set.delete(id);
    await mutate("rules", cleanRules([...set]));
  }, []);

  const setConcerns = useCallback(async (ids: ConcernId[]) => {
    if (!ok()) await guard();
    await mutate("concerns", cleanConcerns(ids));
  }, []);

  const setSkin = useCallback(async (t: string | null) => {
    if (!ok()) await guard();
    await mutate("skin", cleanSkin(t));
  }, []);

  const setAnswer = useCallback(async (c: ConcernId, label: string | null) => {
    if (!ok()) await guard();
    const next = { ...latest.current.answers };
    if (label) next[c] = label;
    else delete next[c];
    await mutate("answers", next);
  }, []);

  const flush = useCallback(async () => {
    // 기다리는 사이에 새 저장이 줄을 서면 그것까지 기다린다
    let q: Promise<unknown>;
    do {
      q = queue.current;
      await q;
    } while (q !== queue.current);
  }, []);

  return {
    rules: new Set(state.rules),
    concerns: state.concerns,
    skin: state.skin,
    answers: state.answers,
    ready,
    error,
    setRule,
    setConcerns,
    setSkin,
    setAnswer,
    flush,
    reload,
  };
}
