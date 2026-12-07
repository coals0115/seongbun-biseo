// 성분 사전의 「하는 일」 이름(피부컨디셔닝제·용제…)을 처음 보는 사람도 읽을 수 있는 한 줄로 바꾸는 표.
// 문장은 EU CosIng 의 기능 정의(그 기능이 제품에서 맡는 일)를 풀어 쓴 것이다. 효능(「건조에 좋아요」)은 적지 않는다.
// 이름은 2026-12-07 ingredients 표의 purpose 에서 뽑은 65개 전부다(제품 전성분에 나오는 것은 59개)

export interface PurposeEasy {
  /** 쉬운 한 줄. 「…려고 넣어요」 */
  easy: string;
  /** 성분 구성에서 쓰는 묶음 이름(짧게). 같은 묶음 이름끼리 합쳐 센다 */
  group: string;
  /** 머리카락용 제품에서 하는 일. 얼굴·몸에 바르는 제품의 성분 구성에서는 「그 밖에」로 모은다 */
  hair?: true;
  /** 바르는 화장품에서는 드문 일(치약·스프레이·용기 등). 성분 구성에서 「그 밖에」로 모은다 */
  etc?: true;
}

/**
 * 적힌 순서가 곧 보여 주는 순서다: 한 성분이 여러 일을 하면 위에 있는 일을 먼저 말한다.
 * 피부에 바로 닿는 일 → 제품을 만드는 데 필요한 일 → 머리카락용 → 드문 일
 */
export const PURPOSE_EASY: Record<string, PurposeEasy> = {
  "자외선차단제": { easy: "자외선을 막으려고 넣어요", group: "자외선 막기" },
  "각질제거제": { easy: "묵은 각질을 떼어 내려고 넣어요", group: "각질 정리" },
  "세정제": { easy: "때와 기름기를 씻어 내려고 넣어요", group: "씻어 내기" },
  "보습제": { easy: "수분을 붙잡아 촉촉하게 하려고 넣어요", group: "촉촉하게" },
  "피부보호제": { easy: "바깥 자극에서 피부를 지키려고 넣어요", group: "피부 보호" },
  "진정제": { easy: "피부의 불편한 느낌을 덜려고 넣어요", group: "진정" },
  "피지조절제": { easy: "피지를 조절하려고 넣어요", group: "피지 조절" },
  "유연제": { easy: "피부를 부드럽고 매끄럽게 하려고 넣어요", group: "촉촉하게" },
  "피부컨디셔닝제": { easy: "피부를 촉촉하고 부드럽게 하려고 넣어요", group: "촉촉하게" },
  "유분보충제": { easy: "피부에 기름기를 채워 주려고 넣어요", group: "촉촉하게" },
  "피부결정돈제": { easy: "피부 결을 매끄럽게 하려고 넣어요", group: "결 정돈" },
  "수렴제": { easy: "피부를 조이는 느낌을 주려고 넣어요", group: "산뜻하게" },
  "토닉": { easy: "피부에 상쾌한 느낌을 주려고 넣어요", group: "산뜻하게" },
  "청량제": { easy: "시원한 느낌을 주려고 넣어요", group: "산뜻하게" },
  "피막형성제": { easy: "피부나 머리카락 위에 얇은 막을 만들려고 넣어요", group: "막 씌우기" },
  "흡수제": { easy: "물기나 기름기를 빨아들이려고 넣어요", group: "유분·물기 잡기" },
  "보존제": { easy: "제품이 상하지 않게 하려고 넣어요", group: "변질 막기" },
  "항균제": { easy: "세균이 늘지 않게 하려고 넣어요", group: "변질 막기" },
  "산화방지제": { easy: "성분이 공기에 닿아 변하지 않게 하려고 넣어요", group: "변질 막기" },
  "킬레이트제": { easy: "금속 성분이 제품을 변하게 하지 못하도록 붙잡아 두려고 넣어요", group: "변질 막기" },
  "안정화제": { easy: "제품이 오래 변하지 않게 하려고 넣어요", group: "변질 막기" },
  "광안정제": { easy: "빛에 제품이 변하지 않게 하려고 넣어요", group: "변질 막기" },
  "자외선흡수제": { easy: "자외선에 제품이 변하지 않게 하려고 넣어요", group: "변질 막기" },
  "유화제": { easy: "물과 기름이 섞이게 하려고 넣어요", group: "섞이게 하기" },
  "유화안정제": { easy: "섞인 물과 기름이 다시 갈라지지 않게 하려고 넣어요", group: "섞이게 하기" },
  "계면활성제": { easy: "물과 기름이 잘 섞이고 고르게 퍼지게 하려고 넣어요", group: "섞이게 하기" },
  "가용화보조제": { easy: "물에 잘 안 녹는 성분을 녹이려고 넣어요", group: "녹이기" },
  "용제": { easy: "다른 성분을 녹이려고 넣어요", group: "녹이기" },
  "점도조절제": { easy: "질감을 묽거나 되게 맞추려고 넣어요", group: "질감 잡기" },
  "겔형성제": { easy: "젤 같은 질감을 만들려고 넣어요", group: "질감 잡기" },
  "결합제": { easy: "가루나 성분이 서로 뭉쳐 있게 하려고 넣어요", group: "질감 잡기" },
  "증량제": { easy: "제품의 부피를 채우려고 넣어요", group: "질감 잡기" },
  "가소제": { easy: "다른 성분을 말랑하게 하려고 넣어요", group: "질감 잡기" },
  "고결방지제": { easy: "가루가 뭉쳐 굳지 않게 하려고 넣어요", group: "질감 잡기" },
  "완충제": { easy: "산도(pH)를 맞추려고 넣어요", group: "산도 맞추기" },
  "거품형성제": { easy: "거품을 내려고 넣어요", group: "거품 내기" },
  "거품촉진제": { easy: "거품이 더 잘 나게 하려고 넣어요", group: "거품 내기" },
  "착색제": { easy: "색을 내려고 넣어요", group: "색 내기" },
  "불투명화제": { easy: "제품이 비쳐 보이지 않게 하려고 넣어요", group: "색 내기" },
  "펄제": { easy: "진주 같은 광택을 내려고 넣어요", group: "색 내기" },
  "착향제": { easy: "향을 내려고 넣어요", group: "향 내기" },
  "향미제": { easy: "맛과 향을 내려고 넣어요", group: "향 내기" },
  "마스킹제": { easy: "원료 냄새를 가리려고 넣어요", group: "냄새 가리기" },
  "체취방지제": { easy: "몸 냄새를 줄이려고 넣어요", group: "냄새 가리기" },

  "헤어컨디셔닝제": { easy: "머릿결을 부드럽게 하려고 넣어요", group: "머릿결 정돈", hair: true },
  "대전방지제": { easy: "정전기가 덜 생기게 하려고 넣어요", group: "정전기 줄이기", hair: true },
  "비듬방지제": { easy: "비듬을 줄이려고 넣어요", group: "비듬 줄이기", hair: true },
  "헤어고정제": { easy: "머리 모양을 잡으려고 넣어요", group: "머리 모양 잡기", hair: true },
  "엉킴방지제": { easy: "머리카락이 덜 엉키게 하려고 넣어요", group: "엉킴 줄이기", hair: true },
  "염모제": { easy: "머리카락을 물들이려고 넣어요", group: "머리 염색", hair: true },
  "퍼머넌트웨이브·스트레이트제": { easy: "머리카락을 구불거리게 하거나 펴려고 넣어요", group: "파마", hair: true },

  "연마제": { easy: "알갱이로 문질러 겉에 붙은 것을 벗겨 내려고 넣어요", group: "문질러 닦기", etc: true },
  "소포제": { easy: "거품이 덜 생기게 하려고 넣어요", group: "거품 줄이기", etc: true },
  // CosIng 「denaturant」: 제품을 맛없게 만든다. 주로 에틸알코올이 든 제품에 넣는다
  "변성제": { easy: "잘못 마시지 않게 맛을 없애려고 넣어요(주로 알코올이 든 제품에)", group: "맛 없애기", etc: true },
  "환원제": { easy: "다른 성분의 화학 성질을 바꾸려고 넣어요", group: "성질 바꾸기", etc: true },
  "산화제": { easy: "다른 성분의 화학 성질을 바꾸려고 넣어요", group: "성질 바꾸기", etc: true },
  "표백제": { easy: "피부나 머리카락 색을 밝게 하려고 넣어요", group: "색 밝히기", etc: true },
  "부식방지제": { easy: "용기가 녹슬지 않게 하려고 넣어요", group: "용기 보호", etc: true },
  "분사제": { easy: "스프레이로 뿜어져 나오게 하려고 넣어요", group: "뿜어내기", etc: true },
  "구강케어제": { easy: "입안을 관리하는 제품(치약 등)에 넣어요", group: "입안 관리", etc: true },
  "치태제거제": { easy: "치아에 낀 치태를 없애려고 넣어요", group: "입안 관리", etc: true },
  "땀발생억제제": { easy: "땀이 덜 나게 하려고 넣어요", group: "땀 줄이기", etc: true },
  "손톱컨디셔닝제": { easy: "손톱을 매끄럽게 하려고 넣어요", group: "손톱 관리", etc: true },
  "제모제": { easy: "털을 없애려고 넣어요", group: "털 없애기", etc: true },
  "태닝제": { easy: "피부색을 어둡게 하려고 넣어요", group: "태닝", etc: true },
};

const ORDER = new Map(Object.keys(PURPOSE_EASY).map((k, i) => [k, i]));

/** 사전의 purpose 칸(「대전방지제, 헤어컨디셔닝제, 피부컨디셔닝제」)을 이름 하나씩으로. usePurposes 와 같은 규칙으로 자른다 */
export function splitPurposes(purpose: string | null | undefined): string[] {
  return [...new Set((purpose ?? "").split(",").map((x) => x.trim().replace(/\(.*\)$/, "")).filter(Boolean))];
}

export interface EasyPurposes {
  /** 피부·제품 쪽에서 하는 일. 표의 순서대로 */
  main: (PurposeEasy & { name: string })[];
  /** 머리카락용 제품에서 하는 일 */
  hair: (PurposeEasy & { name: string })[];
  /** 표에 없는 이름(사전에 새로 생긴 것) */
  unknown: string[];
}

/** 한 성분의 「하는 일」을 쉬운 말로. 머리카락용은 따로 모아, 얼굴에 바르는 성분이 머리카락 성분처럼 읽히지 않게 한다 */
export function easyPurposes(purpose: string | null | undefined): EasyPurposes {
  const names = splitPurposes(purpose);
  const known = names.filter((n) => PURPOSE_EASY[n]).sort((a, b) => ORDER.get(a)! - ORDER.get(b)!)
    .map((name) => ({ name, ...PURPOSE_EASY[name] }));
  return {
    main: known.filter((p) => !p.hair),
    hair: known.filter((p) => p.hair),
    unknown: names.filter((n) => !PURPOSE_EASY[n]),
  };
}

const DYE = /^(적색|황색|청색|녹색|등색|자색|흑색)\s?\d+호/;

/**
 * 사전에 「하는 일」이 없는 성분을 이름 끝말로 설명한다. 이름에서 알 수 있는 것(무엇으로 만든 원료인가)만 말하고,
 * 왜 넣는지·어디에 좋은지는 말하지 않는다. 끝말로 알 수 없으면 null.
 * `scented`: 향 기준(향료·에센셜오일 목록)에 걸리는 성분인가
 */
export function easyFromName(name: string, scented = false): string | null {
  const n = name.replace(/\s+/g, "");
  if (DYE.test(n)) return "색을 내려고 넣는 색소예요.";
  // 「…향」으로 끝나는 이름은 식물 이름(정향·회향·침향)일 수 있어 「향료」만 본다
  if (/향료$/.test(n)) return "향을 내려고 넣어요.";
  if (/오일$/.test(n)) return scented ? "향이 나는 식물 오일(에센셜오일)이에요." : "기름 성분이에요.";
  if (/발효(여과물|추출물|용해물|물)$/.test(n)) return "원료를 발효해서 얻은 성분이에요.";
  if (/추출물$/.test(n)) return "식물 같은 원료에서 뽑아낸 성분이에요.";
  if (/버터$/.test(n)) return "굳은 기름 성분이에요.";
  if (/왁스$/.test(n)) return "굳은 기름(왁스) 성분이에요.";
  if (/(꽃|잎|열매|뿌리|줄기|껍질|나무|씨)수$/.test(n)) return "식물에서 얻은 물이에요.";
  if (/즙$/.test(n)) return "식물에서 짠 즙이에요.";
  if (/펩타이드(-\d+)?$/.test(n)) return "아미노산을 몇 개 이은 성분(펩타이드)이에요.";
  if (/(가루|파우더)$/.test(n)) return "가루 성분이에요.";
  return null;
}

export interface PurposeGroup {
  /** 묶음 이름(「촉촉하게」). 머리카락용·드문 일·표에 없는 이름은 「그 밖에」 */
  group: string;
  /** 이 묶음에 든 사전 이름과 쉬운 한 줄 */
  parts: { name: string; easy: string | null }[];
  /** 이 묶음의 일을 하는 성분(겹치지 않게) */
  names: string[];
}

export const ETC_GROUP = "그 밖에";

/**
 * 「하는 일」별 성분 목록(usePurposes 결과)을 쉬운 묶음으로 합친다. 성분이 많은 묶음부터, 「그 밖에」는 맨 끝.
 * 얼굴·몸에 바르는 제품만 다루므로 머리카락용 기능은 늘 「그 밖에」로 모은다
 */
export function groupPurposes(purposes: [string, string[]][]): PurposeGroup[] {
  const by = new Map<string, PurposeGroup>();
  for (const [name, list] of purposes) {
    const e = PURPOSE_EASY[name];
    const group = !e || e.hair || e.etc ? ETC_GROUP : e.group;
    const g = by.get(group) ?? { group, parts: [], names: [] };
    g.parts.push({ name, easy: e?.easy ?? null });
    for (const n of list) if (!g.names.includes(n)) g.names.push(n);
    by.set(group, g);
  }
  const all = [...by.values()];
  for (const g of all) g.parts.sort((a, b) => (ORDER.get(a.name) ?? 999) - (ORDER.get(b.name) ?? 999));
  return [
    ...all.filter((g) => g.group !== ETC_GROUP).sort((a, b) => b.names.length - a.names.length),
    ...all.filter((g) => g.group === ETC_GROUP),
  ];
}
