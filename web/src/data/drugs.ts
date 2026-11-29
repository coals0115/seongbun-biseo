// drugs 표(식약처 허가 일반의약품 외용제, 250개 안팎)를 한 번 읽어 둔다. 모두 읽기 RLS
import { useEffect, useState } from "react";
import type { Drug } from "@core/mod.ts";
import { supabase } from "../lib/supabase";

let cache: Promise<Drug[]> | null = null;

export function loadDrugs(): Promise<Drug[]> {
  if (!cache) {
    cache = (async () => {
      const { data, error } = await supabase.from("drugs").select("id, name, company, ingredients, efficacy, class")
        .order("name").limit(2000);
      if (error) throw new Error(`drugs 읽기 실패: ${error.message}`);
      return (data ?? []) as Drug[];
    })();
    cache.catch(() => (cache = null));
  }
  return cache;
}

/** 테스트용 */
export function clearDrugCache(): void {
  cache = null;
}

export function useDrugs(): { drugs: Drug[]; loading: boolean; error: string | null } {
  const [s, setS] = useState<{ drugs: Drug[]; loading: boolean; error: string | null }>({
    drugs: [],
    loading: true,
    error: null,
  });
  useEffect(() => {
    let alive = true;
    loadDrugs().then(
      (drugs) => alive && setS({ drugs, loading: false, error: null }),
      (e: Error) => alive && setS({ drugs: [], loading: false, error: e.message }),
    );
    return () => {
      alive = false;
    };
  }, []);
  return s;
}
