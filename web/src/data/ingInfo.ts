// 성분 사전(ingredients 표)에서 성분 하나의 설명을 읽는다. 한 번 읽은 이름은 기억해 둔다
import { useEffect, useState } from "react";
import { spellingVariants } from "@core/mod.ts";
import { supabase } from "../lib/supabase";

export interface IngInfo {
  name: string;
  /** 영문 이름(INCI) */
  en: string | null;
  /** 배합 목적(「피부컨디셔닝제, 보습제」) */
  purpose: string | null;
  /** 기원·정의 */
  definition: string | null;
  cas: string | null;
  /** 출처 이름 */
  source: string | null;
}

const cache = new Map<string, Promise<IngInfo | null>>();

async function fetchInfo(name: string): Promise<IngInfo | null> {
  // 같은 성분을 회사마다 다르게 적는다(에틸/에칠, 아이소/이소). 표기를 펼쳐서 찾는다
  const names = spellingVariants(name.trim()).slice(0, 16);
  const { data, error } = await supabase.from("ingredients").select("name,en,purpose,definition,cas,source").in("name", names).limit(4);
  if (error) throw new Error(error.message);
  const rows = (data ?? []) as IngInfo[];
  return rows.find((r) => r.name === name) ?? rows[0] ?? null;
}

export function loadIngInfo(name: string): Promise<IngInfo | null> {
  let p = cache.get(name);
  if (!p) {
    p = fetchInfo(name);
    cache.set(name, p);
    p.catch(() => cache.delete(name));
  }
  return p;
}

/** 테스트용 */
export function clearIngInfoCache(): void {
  cache.clear();
}

export function useIngInfo(name: string): { info: IngInfo | null; loading: boolean } {
  const [state, setState] = useState<{ info: IngInfo | null; loading: boolean }>({ info: null, loading: true });
  useEffect(() => {
    let alive = true;
    setState({ info: null, loading: true });
    loadIngInfo(name).then(
      (info) => alive && setState({ info, loading: false }),
      () => alive && setState({ info: null, loading: false }),
    );
    return () => {
      alive = false;
    };
  }, [name]);
  return state;
}

/** 성분 여러 개의 사전 정보를 한 번에 읽는다(없는 이름은 빠진다). 이미 읽은 이름은 다시 묻지 않는다 */
export async function loadIngInfos(names: string[]): Promise<Map<string, IngInfo>> {
  const want = [...new Set(names)];
  const missing = want.filter((n) => !cache.has(n));
  for (let s = 0; s < missing.length; s += 150) {
    const part = missing.slice(s, s + 150);
    const req = supabase.from("ingredients").select("name,en,purpose,definition,cas,source").in("name", part)
      .then(({ data, error }) => {
        if (error) throw new Error(error.message);
        return new Map(((data ?? []) as IngInfo[]).map((r) => [r.name, r]));
      });
    for (const n of part) {
      const one = Promise.resolve(req).then((m) => m.get(n) ?? null);
      cache.set(n, one);
      one.catch(() => cache.delete(n));
    }
  }
  const out = new Map<string, IngInfo>();
  await Promise.all(want.map(async (n) => {
    const info = await cache.get(n)!.catch(() => null);
    if (info) out.set(n, info);
  }));
  return out;
}

/** 전성분의 「하는 일」을 세어 많은 순으로. 한 성분이 여러 일을 하면 각각 센다 */
export function usePurposes(inci: string[]): { purposes: [string, string[]][]; known: number; loading: boolean } {
  const key = inci.join("\n");
  const [state, setState] = useState<{ purposes: [string, string[]][]; known: number; loading: boolean }>({ purposes: [], known: 0, loading: true });
  useEffect(() => {
    let alive = true;
    setState({ purposes: [], known: 0, loading: true });
    loadIngInfos(inci).then((m) => {
      if (!alive) return;
      const by = new Map<string, string[]>();
      let known = 0;
      for (const name of inci) {
        const p = m.get(name)?.purpose;
        if (!p) continue;
        known++;
        for (const one of p.split(",").map((x) => x.trim().replace(/\(.*\)$/, "")).filter(Boolean)) {
          const list = by.get(one) ?? [];
          if (!list.includes(name)) list.push(name);
          by.set(one, list);
        }
      }
      setState({ purposes: [...by].sort((a, b) => b[1].length - a[1].length), known, loading: false });
    }, () => alive && setState({ purposes: [], known: 0, loading: false }));
    return () => {
      alive = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
  return state;
}
