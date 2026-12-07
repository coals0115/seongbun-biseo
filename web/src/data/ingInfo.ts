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
  enCache.clear();
}

/** `failed`: 사전을 읽지 못했다(네트워크·서버). `info` 가 null 이고 `failed` 가 false 면 사전에 없는 성분이다 */
export function useIngInfo(name: string): { info: IngInfo | null; loading: boolean; failed: boolean } {
  const [state, setState] = useState<{ info: IngInfo | null; loading: boolean; failed: boolean }>({ info: null, loading: true, failed: false });
  useEffect(() => {
    let alive = true;
    setState({ info: null, loading: true, failed: false });
    loadIngInfo(name).then(
      (info) => alive && setState({ info, loading: false, failed: false }),
      () => alive && setState({ info: null, loading: false, failed: true }),
    );
    return () => {
      alive = false;
    };
  }, [name]);
  return state;
}

/**
 * 성분 여러 개의 사전 정보를 한 번에 읽는다(없는 이름은 빠진다). 이미 읽은 이름은 다시 묻지 않는다.
 * 요청이 실패해 하나도 못 읽었으면 던진다. 일부만 실패했으면 읽은 것만 돌려준다
 */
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
  let failed = false;
  await Promise.all(want.map((n) =>
    cache.get(n)!.then((info) => {
      if (info) out.set(n, info);
    }, () => {
      failed = true;
    })
  ));
  if (failed && !out.size) throw new Error("성분 사전을 불러오지 못했어요");
  return out;
}

/** 영문 라벨에서 사전의 영문명과 다르게 적는 이름(Aqua, Parfum)과, 사전에 영문명이 잘못 들어 있는 이름(1,2-Hexanediol) */
const EN_ALIASES: Record<string, string> = {
  water: "정제수",
  aqua: "정제수",
  eau: "정제수",
  "purified water": "정제수",
  fragrance: "향료",
  parfum: "향료",
  perfume: "향료",
  aroma: "향료",
  flavor: "향료",
  "alcohol denat": "변성알코올",
  "denatured alcohol": "변성알코올",
  "sd alcohol": "변성알코올",
  alcohol: "에탄올",
  ethanol: "에탄올",
  "paraffinum liquidum": "미네랄오일",
  "1,2-hexanediol": "1,2-헥산다이올",
};

const enKey = (name: string) => name.trim().toLowerCase().replace(/\s+/g, " ").replace(/\.$/, "");

/** 「Aqua/Water/Eau」처럼 같은 성분을 여러 말로 적은 것도 알아본다 */
function aliasOf(key: string): string | null {
  if (EN_ALIASES[key]) return EN_ALIASES[key];
  const parts = key.split("/").map((p) => EN_ALIASES[p.trim()]);
  return parts.length > 1 && parts[0] && parts.every((p) => p === parts[0]) ? parts[0] : null;
}

/** 한 영문명에 한글 이름이 여럿이면(다이메티콘·디메치콘) 옛 표기가 아닌 쪽을 고른다 */
const OLD_SPELLING = /디메|메치|에칠|메칠|(?<!아)이소|트리(?!글리)/;

/** PostgREST `or=(en.ilike."…")` 에 넣을 값. ilike 의 와일드카드(% _ *)와 따옴표를 글자 그대로 찾게 한다 */
const ilikeValue = (s: string) => '"' + s.replace(/\*/g, "").replace(/[\\%_]/g, "\\$&").replace(/[\\"]/g, "\\$&") + '"';

// 영문명(소문자) → 한글 이름. 사전에 없으면 null
const enCache = new Map<string, string | null>();

/**
 * 영문 성분 이름(INCI)을 성분 사전의 한글 이름으로 바꾼다. 대소문자는 가리지 않는다. 못 찾은 이름은 결과에 없다.
 * `.in("en", …)` 은 대소문자가 다르면 못 찾아서(라벨은 WATER, 사전은 Water) ilike 로 정확히 같은 이름을 찾는다.
 * 사전을 읽지 못하면 던진다
 */
export async function loadByEnglish(names: string[]): Promise<Map<string, string>> {
  const keys = new Map(names.map((n) => [n, enKey(n)]));
  const ask = [...new Set(keys.values())].filter((k) => k && !aliasOf(k) && !enCache.has(k));
  const jobs: Promise<void>[] = [];
  for (let s = 0; s < ask.length; s += 40) {
    const part = ask.slice(s, s + 40);
    const filter = part.map((k) => `en.ilike.${ilikeValue(k)}`).join(",");
    jobs.push(
      Promise.resolve(supabase.from("ingredients").select("name,en").or(filter).limit(1000)).then(({ data, error }) => {
        if (error) throw new Error(error.message);
        const found = new Map<string, string>();
        for (const r of (data ?? []) as { name: string; en: string | null }[]) {
          const k = enKey(r.en ?? "");
          const had = found.get(k);
          if (!had || (OLD_SPELLING.test(had) && !OLD_SPELLING.test(r.name))) found.set(k, r.name);
        }
        for (const k of part) enCache.set(k, found.get(k) ?? null);
      }),
    );
  }
  await Promise.all(jobs);
  const out = new Map<string, string>();
  for (const [name, k] of keys) {
    const ko = aliasOf(k) ?? enCache.get(k);
    if (ko) out.set(name, ko);
  }
  return out;
}

/** 전성분의 「하는 일」을 세어 많은 순으로. 한 성분이 여러 일을 하면 각각 센다 */
export function usePurposes(inci: string[]): { purposes: [string, string[]][]; known: number; loading: boolean; failed: boolean } {
  const key = inci.join("\n");
  const [state, setState] = useState<{ purposes: [string, string[]][]; known: number; loading: boolean; failed: boolean }>(
    { purposes: [], known: 0, loading: true, failed: false },
  );
  useEffect(() => {
    let alive = true;
    setState({ purposes: [], known: 0, loading: true, failed: false });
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
      setState({ purposes: [...by].sort((a, b) => b[1].length - a[1].length), known, loading: false, failed: false });
    }, () => alive && setState({ purposes: [], known: 0, loading: false, failed: true }));
    return () => {
      alive = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
  return state;
}
