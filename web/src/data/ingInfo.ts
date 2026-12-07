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
