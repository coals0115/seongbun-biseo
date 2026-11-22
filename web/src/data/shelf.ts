import { useCallback, useEffect, useRef, useState } from "react";
import { defaultDeps, type ProfileDeps } from "./profile";

/** 훅 없이 쓰는 읽기·쓰기. RLS 가 본인 행만 보여 준다 */
export function shelfApi(deps: ProfileDeps = defaultDeps) {
  return {
    async list(): Promise<string[]> {
      const user_id = await deps.getUserId();
      const { data, error } = await deps.client.from("shelf_items").select("product_id")
        .eq("user_id", user_id).order("added_at");
      if (error) throw new Error(`shelf_items 읽기 실패: ${error.message}`);
      return ((data ?? []) as { product_id: string }[]).map((r) => r.product_id);
    },
    async add(id: string): Promise<void> {
      const user_id = await deps.getUserId();
      const { error } = await deps.client.from("shelf_items").upsert({ user_id, product_id: id });
      if (error) throw new Error(`shelf_items 저장 실패: ${error.message}`);
    },
    async remove(id: string): Promise<void> {
      const user_id = await deps.getUserId();
      const { error } = await deps.client.from("shelf_items").delete()
        .eq("user_id", user_id).eq("product_id", id);
      if (error) throw new Error(`shelf_items 삭제 실패: ${error.message}`);
    },
  };
}

export function useShelf(deps: ProfileDeps = defaultDeps): {
  ids: string[];
  ready: boolean;
  error: string | null;
  add(id: string): Promise<void>;
  remove(id: string): Promise<void>;
  /** 못 읽었으면 실패 표시를 지우고 다시 읽는다 */
  reload(): Promise<void>;
} {
  const [ids, setIds] = useState<string[]>([]);
  const [ready, setReady] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const latest = useRef(ids); // 화면에 보이는(낙관적) 값
  const confirmed = useRef<string[]>([]); // 서버가 받은 마지막 값
  const loaded = useRef(false);
  const failed = useRef<string | null>(null);
  const readP = useRef<Promise<void>>(Promise.resolve());
  const queue = useRef<Promise<unknown>>(Promise.resolve());
  const pendingById = useRef(new Map<string, number>());
  const alive = useRef(true);
  const api = useRef(shelfApi(deps));

  const commit = (next: string[]) => {
    latest.current = next;
    setIds(next);
  };

  const startRead = () => {
    readP.current = api.current.list().then((l) => {
      loaded.current = true;
      failed.current = null;
      confirmed.current = l;
      if (!alive.current) return;
      commit(l);
      setError(null);
      setReady(true);
    }).catch((e: Error) => {
      failed.current = e.message;
      if (!alive.current) return;
      setError(e.message);
      setReady(true);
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
    setReady(false);
    await startRead();
  }, []);

  /** 첫 읽기를 기다린다. 못 읽었으면 던진다(서버 상태를 모르고 쓰지 않는다) */
  const guard = async () => {
    if (!loaded.current && !failed.current) await readP.current;
    if (failed.current) throw new Error(failed.current);
  };

  /** 화면을 먼저 바꾸고, 서버 저장은 앞 저장이 끝난 뒤 하나씩 한다 */
  const run = async (id: string, on: boolean) => {
    if (!(loaded.current && !failed.current)) await guard();
    const has = latest.current.includes(id);
    if (has === on) return;
    commit(on ? [...latest.current, id] : latest.current.filter((x) => x !== id));
    const counts = pendingById.current;
    counts.set(id, (counts.get(id) ?? 0) + 1);
    const job = queue.current.then(async () => {
      if (on) await api.current.add(id);
      else await api.current.remove(id);
      confirmed.current = on
        ? [...confirmed.current.filter((x) => x !== id), id]
        : confirmed.current.filter((x) => x !== id);
    });
    queue.current = job.catch(() => {});
    try {
      await job;
    } catch (e) {
      // 같은 제품에 뒤따르는 저장이 없을 때만 서버 상태로 되돌린다
      if (counts.get(id) === 1) {
        const server = confirmed.current.includes(id);
        const shown = latest.current.includes(id);
        if (server !== shown) {
          commit(server ? [...latest.current, id] : latest.current.filter((x) => x !== id));
        }
      }
      throw e;
    } finally {
      const n = (counts.get(id) ?? 1) - 1;
      if (n) counts.set(id, n);
      else counts.delete(id);
    }
  };

  const add = useCallback((id: string) => run(id, true), []);
  const remove = useCallback((id: string) => run(id, false), []);

  return { ids, ready, error, add, remove, reload };
}
