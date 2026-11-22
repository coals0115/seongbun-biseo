import data from "./prototype.json" with { type: "json" };

export type RuleId = "frag" | "come" | "alc" | "talc" | "ster";

export interface Rule {
  id: RuleId;
  label: string;
  sub: string;
  kind: "out" | "cut";
  hits: string[];
  locked: boolean;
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
export const AVOID: { rule: RuleId; text: string }[] = (data.AVOID as [RuleId, string][])
  .map(([rule, text]) => ({ rule, text }));
export const GOOD: string[] = data.GOOD;
