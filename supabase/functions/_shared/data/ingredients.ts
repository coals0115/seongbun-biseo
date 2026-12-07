import { ACT, FORM } from "./forms.ts";
import extraTopics from "./topics_extra.json" with { type: "json" };

// 사용자가 쓰는 이름 → 전성분(INCI 한글) 표기. 사람이 검토하는 데이터.
// 키는 공백 제거·소문자 기준으로 적는다. 값은 FORM·ACT에 나오는 실제 표기여야 한다.
const VC_ALL = [
  "아스코빅애씨드",
  ...Object.keys(FORM.vc).filter((k) => k !== "아스코빅애씨드"),
];

// 2026-12 성분 주제(topics_extra.json)의 전성분 표기
const topicInci = (id: string): string[] => (extraTopics as { id: string; inci?: string[] }[]).find((t) => t.id === id)?.inci ?? [];
const HA = topicInci("ha");
const CICA = topicInci("cica");
const CERAMIDE = topicInci("ceramide");

export const ALIASES: Record<string, string[]> = {
  // 나이아신아마이드
  "니아신아마이드": ["나이아신아마이드"],
  "나이아신": ["나이아신아마이드"],
  "니아신": ["나이아신아마이드"],
  "비타민b3": ["나이아신아마이드"],
  "niacinamide": ["나이아신아마이드"],
  // 비타민C: 순수형 먼저, 그다음 유도체
  "비타민c": VC_ALL,
  "비타c": VC_ALL,
  "vitaminc": VC_ALL,
  "비타민씨": VC_ALL,
  "ascorbicacid": ["아스코빅애씨드"],
  "아스코르브산": ["아스코빅애씨드"],
  // 레티놀
  "retinol": ["레티놀"],
  "비타민a": ["레티놀"],
  // 레티날: 실데이터는 「레틴알」이 더 많다(15개 대 2개)
  "retinal": ["레티날", "레틴알"],
  "레티날": ["레티날", "레틴알"],
  "레틴알": ["레틴알", "레티날"],
  "레티노이드": ["레티놀", "레티날", "레틴알"],
  "retinoid": ["레티놀", "레티날", "레틴알"],
  // 아젤라익산(표준명 아젤라익애씨드)
  "아젤라산": ["아젤라익애씨드"],
  "아젤라익산": ["아젤라익애씨드"],
  "azelaicacid": ["아젤라익애씨드"],
  // 살리실산
  "bha": ["살리실릭애씨드"],
  "살리실산": ["살리실릭애씨드"],
  "살리실릭산": ["살리실릭애씨드"],
  "salicylicacid": ["살리실릭애씨드"],
  // 트라넥삼산
  "트라넥삼산": ["트라넥사믹애씨드"],
  "tranexamicacid": ["트라넥사믹애씨드"],
  "txa": ["트라넥사믹애씨드"],
  // 히알루론산
  "히알루론산": HA,
  "히아루론산": HA,
  "hyaluronicacid": HA,
  // 병풀·시카
  "시카": CICA,
  "병풀": CICA,
  "센텔라": CICA,
  "cica": CICA,
  // 세라마이드
  "세라마이드": CERAMIDE,
  "ceramide": CERAMIDE,
  // 그 밖
  "알부틴": ["알부틴", "알파-알부틴"],
  "arbutin": ["알부틴", "알파-알부틴"],
  "덱스판테놀": ["판테놀", "덱스판테놀"],
  "비타민b5": ["판테놀"],
  "bakuchiol": ["바쿠치올"],
  "만델산": ["만델릭애씨드"],
  "글리콜산": ["글라이콜릭애씨드", "글리콜산"],
  // AHA
  "aha": ACT.aha,
  "글라이콜릭애씨드": ["글라이콜릭애씨드"],
  "젖산": ["락틱애씨드"],
  // BPO
  "bpo": ["벤조일퍼옥사이드"],
  "benzoylperoxide": ["벤조일퍼옥사이드"],
  // PDRN
  "pdrn": ["소듐디엔에이"],
  "연어": ["소듐디엔에이"],
  "연어dna": ["소듐디엔에이"],
};

/** FORM·ACT·CONCERN.ings 밖에서 별칭 값으로 허용하는 전성분 표기(가드 테스트용) */
export const ALIAS_EXTRA: string[] = [
  "소듐디엔에이",
  "살리실릭애씨드", "트라넥사믹애씨드", "아젤라익애씨드", "알부틴", "알파-알부틴", "판테놀", "덱스판테놀", "바쿠치올", "만델릭애씨드",
  ...HA, ...CICA, ...CERAMIDE,
];
