import { ACT, FORM } from "../data/forms.ts";
import { TOPIC, topicOfInci } from "../data/topics.ts";
import type { Product } from "./types.ts";

type FormAct = "vc" | "ret" | "nia";
const FORM_ACTS: FormAct[] = ["vc", "ret", "nia"];

/**
 * 전성분 표기 하나 → 가성비 비교에 쓸 활성 성분과 형태. 형태 표(FORM)에 없으면 null.
 * AHA·PDRN·아젤라익산·판테놀처럼 표에 없는 성분은 도구가 judge로 판정만 보여 준다
 */
export function formIndex(ing: string): { act: FormAct; form: string } | null {
  const k = ing.normalize("NFC").trim();
  for (const act of FORM_ACTS) {
    const form = FORM[act][k];
    if (form) return { act, form };
  }
  return null;
}

/**
 * 전성분 표기를 흔히 부르는 이름(근거 정리의 이름). 「살리실릭애씨드」 → 「살리실산」.
 * 이름이 같거나 근거 정리가 없으면 null. 가성비 주제(비타민C·레티놀)는 대표 성분(ACT 의 첫 표기)에만 붙인다
 */
export function commonNameOf(ing: string): string | null {
  const k = ing.normalize("NFC").trim();
  let id = topicOfInci(k);
  if (!id) {
    const f = formIndex(k);
    if (f && ACT[f.act][0] === k) id = Object.keys(TOPIC).find((t) => TOPIC[t].act === f.act);
  }
  const name = id ? TOPIC[id].name : null;
  return name && name !== k && !k.includes(name) ? name : null;
}

/** 성분 중 하나라도 전성분에 든 제품. 같은 제품은 한 번, id 순 */
export function productsWith(ps: Product[], incis: string[]): Product[] {
  const want = new Set(incis);
  const hit = new Map<string, Product>();
  for (const p of ps) if (!hit.has(p.id) && p.inci.some((i) => want.has(i))) hit.set(p.id, p);
  return [...hit.values()].sort((x, y) => (x.id < y.id ? -1 : x.id > y.id ? 1 : 0));
}
