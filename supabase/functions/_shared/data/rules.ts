import data from "./prototype.json" with { type: "json" };

/** 처음부터 있던 기준(사용자 판정표와 맞춘 것)과 안전 규칙 */
export type BaseRuleId = "frag" | "come" | "alc" | "talc" | "ster";
/** 골라 켜는 기준. 해롭다는 판정이 아니라 「피하고 싶은 사람이 켜는」 거르기다 */
export type ExtraRuleId = "etoh" | "paraben" | "silicone" | "sulfate" | "peg" | "mineral" | "dye" | "phenoxy";
/** 사용자가 직접 고른 성분: `x:out:성분이름` · `x:cut:성분이름` */
export type CustomRuleId = `x:${"out" | "cut"}:${string}`;
export type RuleId = BaseRuleId | ExtraRuleId | CustomRuleId;

export interface Rule {
  id: RuleId;
  label: string;
  sub: string;
  kind: "out" | "cut";
  hits: string[];
  /** 이름 목록으로 다 적을 수 없는 묶음(PEG-숫자, 적색○호)은 정규식으로도 잡는다 */
  pattern?: RegExp;
  locked: boolean;
}

// 제품 수천 개 × 전성분 수십 개를 판정하므로 이름 목록은 Set 으로 한 번만 만든다
const hitSets = new WeakMap<Rule, Set<string>>();

/** 이 성분 이름이 이 기준에 걸리나 */
export function ruleMatches(rule: Rule, ing: string): boolean {
  let set = hitSets.get(rule);
  if (!set) {
    set = new Set(rule.hits);
    hitSets.set(rule, set);
  }
  return set.has(ing) || (rule.pattern ? rule.pattern.test(ing) : false);
}

type RawRule = Omit<Rule, "locked"> & { on?: boolean };

/**
 * 「화장품 사용할 때의 주의사항 및 알레르기 유발성분 표시에 관한 규정」(식품의약품안전처고시 제2026-56호,
 * 2026-08-05 일부개정·시행, 현행) 별표 2 「착향제의 구성 성분 중 알레르기 유발성분(제4조 관련)」, 연번 순.
 * 원문: scripts/data/law.json 의 law-allergen-byl2(law.go.kr 2026-11-22 추출)
 */
export const FRAG_ALLERGENS: string[] = [
  "아밀신남알", "벤질알코올", "신나밀알코올", "시트랄", "유제놀", "하이드록시시트로넬알", "아이소유제놀", "아밀신나밀알코올",
  "벤질살리실레이트", "신남알", "쿠마린", "제라니올", "아니스알코올", "벤질신나메이트", "파네솔", "부틸페닐메틸프로피오날",
  "리날룰", "벤질벤조에이트", "시트로넬올", "헥실신남알", "리모넨", "메틸 2-옥티노에이트", "알파-아이소메틸아이오논",
  "참나무이끼추출물", "나무이끼추출물",
];

/** 사용자 판정표(립·쿠션 2026-10)가 「에센셜오일」로 적은 이름 전부. 정규식이 아니라 이름 목록이라 새 오일은 여기 더해야 잡힌다 */
const ESSENTIAL_OILS: string[] = [
  "고수열매오일", "광곽향오일", "구주소나무잎오일", "귤껍질오일", "다마스크장미꽃오일", "라반딘오일", "라벤더오일", "라임전초오일",
  "레몬껍질오일", "레몬오일", "로즈마리잎오일", "리씨열매오일", "마조람잎오일", "베르가모트껍질오일", "베르가모트오일", "살비아오일",
  "생강오일", "스피어민트잎오일", "연필향나무오일", "오렌지껍질오일", "오렌지오일", "유칼립투스잎오일", "일랑일랑꽃오일", "자몽껍질오일",
  "장미꽃오일", "정향꽃오일", "제라늄꽃오일", "제라늄오일", "주니퍼오일", "카멜그라스오일", "캐모마일꽃오일", "콘민트오일", "클레리오일",
  "클로브잎오일", "탄제린껍질오일", "티트리잎오일", "팔마로사오일", "페퍼민트오일",
];

/** 사용자 판정표를 만든 판정 모듈(product-research 스킬 judge_ingredients.py 의 COM)의 면포 유발 목록 그대로 */
const COMEDOGENIC: string[] = [
  "아이소프로필미리스테이트", "아이소프로필팔미테이트", "이소프로필팔미테이트", "에틸헥실팔미테이트", "에칠헥실팔미테이트", "옥틸팔미테이트",
  "에틸헥실스테아레이트", "에칠헥실스테아레이트", "부틸스테아레이트", "라놀린", "미리스틸미리스테이트", "아이소프로필아이소스테아레이트",
  "아이소세틸스테아레이트",
];

/** prototype.json 의 label 을 바꾼다. 향료 규칙은 25종 말고 향료·에센셜오일도 잡으므로 이름도 그것을 말한다(화면에 들어가니 짧게) */
const LABELS: Partial<Record<RuleId, string>> = {
  frag: "향료·착향제·에센셜오일 제외",
};

/** prototype.json 의 hits 를 이 목록으로 바꾼다. prototype.json 은 프로토타입에서 뽑은 원본이라 손으로 고치지 않는다 */
const HITS: Partial<Record<RuleId, string[]>> = {
  frag: ["향료", ...FRAG_ALLERGENS, ...ESSENTIAL_OILS],
  come: COMEDOGENIC,
};

/** 같은 성분을 회사마다 다르게 적는다(아이소프로필/이소프로필, 에틸/에칠, 메틸/메칠, 띄어쓰기). 판정은 이름을 정확히 맞추므로 표기를 다 펼친다 */
const SWAPS: [RegExp, string][] = [
  [/(?<!아)이소/g, "아이소"],
  [/아이소/g, "이소"],
  [/에틸/g, "에칠"],
  [/에칠/g, "에틸"],
  [/메틸/g, "메칠"],
  [/메칠/g, "메틸"],
  [/\s+/g, ""],
];

export function spellingVariants(name: string): string[] {
  const seen = new Set([name]);
  const queue = [name];
  while (queue.length) {
    const cur = queue.pop()!;
    for (const [re, to] of SWAPS) {
      const next = cur.replace(re, to);
      if (!seen.has(next)) {
        seen.add(next);
        queue.push(next);
      }
    }
  }
  return [...seen];
}

function toRules(raw: RawRule[], locked: boolean): Rule[] {
  return raw.map(({ id, label, sub, kind, hits }) => ({
    id,
    label: LABELS[id] ?? label,
    sub,
    kind,
    hits: [...new Set((HITS[id] ?? hits).flatMap(spellingVariants))],
    locked,
  }));
}

export const RULES: Rule[] = toRules(data.RULES as RawRule[], false);
export const SAFETY: Rule[] = toRules(data.SAFETY as RawRule[], true);

const extra = (id: ExtraRuleId, label: string, sub: string, hits: string[], pattern?: RegExp): Rule => ({
  id,
  label,
  sub,
  kind: "cut",
  hits: [...new Set(hits.flatMap(spellingVariants))],
  ...(pattern ? { pattern } : {}),
  locked: false,
});

/**
 * 골라 켜는 기준. 성분 묶음은 전성분 표기(화장품 성분 사전의 한글 이름) 기준이다.
 * 어느 것도 「해롭다」는 판정이 아니다. 피하고 싶은 사람이 켜면 그 성분이 든 제품을 감점으로 보여 줄 뿐이다
 */
export const EXTRA_RULES: Rule[] = [
  extra("etoh", "에탄올 감점", "알코올이 든 제품을 피하고 싶을 때", ["에탄올", "알코올", "에틸알코올", "아이소프로필알코올"]),
  extra(
    "paraben",
    "파라벤 감점",
    "파라벤 보존제를 피하고 싶을 때",
    ["메틸파라벤", "에틸파라벤", "프로필파라벤", "부틸파라벤", "아이소부틸파라벤", "아이소프로필파라벤", "페닐파라벤", "벤질파라벤"],
    /파라벤$/,
  ),
  extra(
    "silicone",
    "실리콘 감점",
    "실리콘 오일의 미끈한 느낌이 싫을 때",
    ["다이메티콘", "사이클로펜타실록세인", "사이클로헥사실록세인", "다이메티콘올", "페닐트라이메티콘", "아모다이메티콘"],
    /(메티콘|메치콘|실록세인|실록산|실세스퀴옥세인)/,
  ),
  extra(
    "sulfate",
    "설페이트 세정 성분 감점",
    "세정력이 센 설페이트계를 피하고 싶을 때",
    ["소듐라우릴설페이트", "소듐라우레스설페이트", "암모늄라우릴설페이트", "암모늄라우레스설페이트", "소듐코코설페이트", "소듐미레스설페이트", "티이에이-라우릴설페이트"],
    /(라우릴|라우레스|미레스|코코|세틸|파레스|트라이데세스)설페이트$/,
  ),
  extra("peg", "PEG 감점", "PEG(폴리에틸렌글라이콜) 계열을 피하고 싶을 때", ["폴리에틸렌글라이콜"], /^(피이지|PEG|peg)-?\d/),
  extra("mineral", "미네랄 오일 감점", "석유에서 얻은 오일을 피하고 싶을 때", ["미네랄오일", "페트롤라툼", "파라핀", "마이크로크리스탈린왁스"]),
  extra("dye", "타르 색소 감점", "색소를 피하고 싶을 때", [], /^(적색|황색|청색|녹색|등색|자색|흑색)\s?\d+호/),
  extra("phenoxy", "페녹시에탄올 감점", "페녹시에탄올 보존제를 피하고 싶을 때", ["페녹시에탄올"]),
];

/** 스위치로 켜고 끄는 기준 전부(처음 기준 + 골라 켜는 기준) */
export const PRESET_RULES: Rule[] = [...RULES, ...EXTRA_RULES];

const CUSTOM_RE = /^x:(out|cut):(.+)$/;

/** 사용자가 고른 성분 하나를 기준 id 로. 이름은 앞뒤 공백만 뗀다 */
export const customRuleId = (name: string, kind: "out" | "cut"): CustomRuleId => `x:${kind}:${name.trim()}`;

/** `x:out:성분` 꼴이면 그 성분 기준을 만든다. 표기가 다른 같은 성분(에틸/에칠)도 같이 잡는다 */
export function customRule(id: string): Rule | null {
  const m = id.match(CUSTOM_RE);
  if (!m || !m[2].trim()) return null;
  const name = m[2].trim();
  return {
    id: id as CustomRuleId,
    label: m[1] === "out" ? "내가 고른 성분 제외" : "내가 고른 성분 감점",
    sub: name,
    kind: m[1] as "out" | "cut",
    hits: spellingVariants(name),
    locked: false,
  };
}

export const isCustomRuleId = (id: string): id is CustomRuleId => CUSTOM_RE.test(id);

const PRESET_IDS: ReadonlySet<string> = new Set([...PRESET_RULES, ...SAFETY].map((r) => r.id));
/** 아는 기준 id 인가(스위치 기준·안전 규칙·내가 고른 성분) */
export const isRuleId = (id: string): id is RuleId => PRESET_IDS.has(id) || isCustomRuleId(id);

/** 지금 적용되는 기준: 안전 규칙(늘) → 켜 둔 스위치 기준 → 내가 고른 성분 */
export function activeRules(on: ReadonlySet<RuleId>): Rule[] {
  const out: Rule[] = [...SAFETY, ...PRESET_RULES.filter((r) => on.has(r.id))];
  for (const id of on) {
    const c = customRule(id);
    if (c) out.push(c);
  }
  return out;
}
export const AVOID: { rule: RuleId; text: string }[] = (data.AVOID as [RuleId, string][])
  .map(([rule, text]) => ({ rule, text }));
export const GOOD: string[] = data.GOOD;
