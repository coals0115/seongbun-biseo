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

// 묶음 별칭. 값은 제품 전성분에 실제로 적힌 표기다(2026-12-07 products.inci 를 세어 많은 순으로 골랐다)
const MINERAL_UV = ["징크옥사이드", "티타늄디옥사이드"];
const ORGANIC_UV = [
  "에칠헥실메톡시신나메이트",
  "에칠헥실살리실레이트",
  "에칠헥실트리아존",
  "디에칠아미노하이드록시벤조일헥실벤조에이트",
  "호모살레이트",
  "옥토크릴렌",
];
const COLLAGEN = ["하이드롤라이즈드콜라겐", "콜라겐", "콜라겐추출물", "수용성콜라겐"];
const PEPTIDE = [
  "아세틸헥사펩타이드-8",
  "카퍼트라이펩타이드-1",
  "팔미토일펜타펩타이드-4",
  "팔미토일트라이펩타이드-1",
  "헥사펩타이드-9",
  "트라이펩타이드-1",
  "팔미토일테트라펩타이드-7",
];
const HOUTTUYNIA = ["약모밀추출물", "약모밀꽃/잎/줄기수"];
const TEA_TREE = ["티트리잎추출물", "티트리잎오일", "티트리추출물", "티트리잎수"];
const SQUALANE = ["스쿠알란", "식물성스쿠알란"];

export const ALIASES: Record<string, string[]> = {
  // 자외선 차단 성분
  "무기자차": MINERAL_UV,
  "무기자외선차단제": MINERAL_UV,
  "유기자차": ORGANIC_UV,
  "유기자외선차단제": ORGANIC_UV,
  "산화아연": ["징크옥사이드"],
  "zincoxide": ["징크옥사이드"],
  "이산화티탄": ["티타늄디옥사이드"],
  "이산화티타늄": ["티타늄디옥사이드"],
  // 콜라겐·펩타이드
  "콜라겐": COLLAGEN,
  "collagen": COLLAGEN,
  "펩타이드": PEPTIDE,
  "peptide": PEPTIDE,
  // 어성초(약모밀)·티트리·스쿠알란·글루타티온
  "어성초": HOUTTUYNIA,
  "약모밀": HOUTTUYNIA,
  "티트리": TEA_TREE,
  "teatree": TEA_TREE,
  "스쿠알란": SQUALANE,
  "squalane": SQUALANE,
  "글루타치온": ["글루타티온"],
  "glutathione": ["글루타티온"],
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
  ...MINERAL_UV, ...ORGANIC_UV, ...COLLAGEN, ...PEPTIDE, ...HOUTTUYNIA, ...TEA_TREE, ...SQUALANE, "글루타티온",
];
