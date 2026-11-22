import { useCallback, useEffect, useRef, useState } from "react";
import { defaultDeps, type ProfileDeps } from "./profile";

/** 훅 없이 쓰는 읽기·쓰기. RLS 가 본인 행만 보여 준다 */
export function shelfApi(deps: ProfileDeps = defaultDeps) {
  return {
    async list(): Promise<string[]> {
      await deps.getUserId();
      const { data, error } = await deps.client.from("shelf_items").select("product_id")
        .order("added_at");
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
  add(id: string): Promise<void>;
  remove(id: string): Promise<void>;
} {
  const [ids, setIds] = useState<string[]>([]);
  const [ready, setReady] = useState(false);
  const latest = useRef(ids);
  const api = useRef(shelfApi(deps));

  const commit = (next: string[]) => {
    latest.current = next;
    setIds(next);
  };

  useEffect(() => {
    let alive = true;
    api.current.list().then((l) => {
      if (!alive) return;
      commit(l);
      setReady(true);
    }).catch(() => {
      if (alive) setReady(true);
    });
    return () => {
      alive = false;
    };
  }, []);

  const add = useCallback(async (id: string) => {
    const before = latest.current;
    if (before.includes(id)) return;
    commit([...before, id]);
    try {
      await api.current.add(id);
    } catch (e) {
      commit(latest.current.filter((x) => x !== id));
      throw e;
    }
  }, []);

  const remove = useCallback(async (id: string) => {
    const before = latest.current;
    if (!before.includes(id)) return;
    commit(before.filter((x) => x !== id));
    try {
      await api.current.remove(id);
    } catch (e) {
      if (!latest.current.includes(id)) commit([...latest.current, id]);
      throw e;
    }
  }, []);

  return { ids, ready, add, remove };
}
