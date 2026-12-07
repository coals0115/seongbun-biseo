import { describe, expect, it } from "vitest";
import { easyFromName, easyPurposes, ETC_GROUP, groupPurposes, PURPOSE_EASY, splitPurposes } from "./purposeEasy";

// 2026-12-07 ingredients 표의 purpose 에 나오는 이름 전부(65개). 앞의 59개는 제품 전성분에 실제로 나온다
const DICT_PURPOSES = [
  "피부컨디셔닝제", "유연제", "헤어컨디셔닝제", "점도조절제", "유화제", "마스킹제", "계면활성제", "보습제", "착향제", "대전방지제",
  "피막형성제", "산화방지제", "용제", "유화안정제", "세정제", "피부보호제", "결합제", "완충제", "토닉", "불투명화제", "착색제", "항균제",
  "증량제", "흡수제", "수렴제", "자외선흡수제", "보존제", "킬레이트제", "자외선차단제", "거품촉진제", "연마제", "고결방지제", "소포제",
  "체취방지제", "구강케어제", "진정제", "변성제", "가소제", "헤어고정제", "거품형성제", "안정화제", "피부결정돈제", "겔형성제", "청량제",
  "피지조절제", "각질제거제", "향미제", "부식방지제", "환원제", "유분보충제", "가용화보조제", "표백제", "비듬방지제",
  "퍼머넌트웨이브·스트레이트제", "염모제", "치태제거제", "광안정제", "분사제", "땀발생억제제",
  "손톱컨디셔닝제", "제모제", "산화제", "엉킴방지제", "태닝제", "펄제",
];

describe("「하는 일」 쉬운 말 표", () => {
  it("성분 사전에 나오는 「하는 일」 이름 65개를 전부 덮는다", () => {
    expect(DICT_PURPOSES).toHaveLength(65);
    expect(DICT_PURPOSES.filter((p) => !PURPOSE_EASY[p])).toEqual([]);
  });

  it("쉬운 한 줄은 해요체 한 문장이고, 효능을 단정하는 말(좋아요·개선·치료·완화)이 없다", () => {
    for (const [name, e] of Object.entries(PURPOSE_EASY)) {
      expect([name, /(넣어요|넣어요\(.+\))$/.test(e.easy)]).toEqual([name, true]);
      expect([name, /좋아요|개선|치료|완화|예방|효과/.test(e.easy)]).toEqual([name, false]);
      expect(e.group.length).toBeLessThanOrEqual(8);
    }
  });

  it("요청받은 예시 문구 그대로", () => {
    expect(PURPOSE_EASY["피부컨디셔닝제"].easy).toBe("피부를 촉촉하고 부드럽게 하려고 넣어요");
    expect(PURPOSE_EASY["용제"].easy).toBe("다른 성분을 녹이려고 넣어요");
    expect(PURPOSE_EASY["점도조절제"].easy).toBe("질감을 묽거나 되게 맞추려고 넣어요");
    expect(PURPOSE_EASY["마스킹제"].easy).toBe("원료 냄새를 가리려고 넣어요");
    expect(PURPOSE_EASY["착향제"].easy).toBe("향을 내려고 넣어요");
  });

  it("purpose 칸을 이름 하나씩으로 자른다(괄호 설명은 뗀다)", () => {
    expect(splitPurposes("대전방지제, 헤어컨디셔닝제 , 피부컨디셔닝제(기타)")).toEqual(["대전방지제", "헤어컨디셔닝제", "피부컨디셔닝제"]);
    expect(splitPurposes(null)).toEqual([]);
  });

  it("판테놀: 피부 쪽 일을 먼저, 머리카락용 일은 따로 모은다", () => {
    const e = easyPurposes("대전방지제, 헤어컨디셔닝제, 피부컨디셔닝제");
    expect(e.main.map((p) => p.name)).toEqual(["피부컨디셔닝제"]);
    expect(e.hair.map((p) => p.name)).toEqual(["헤어컨디셔닝제", "대전방지제"]);
  });

  it("살리실릭애씨드: 각질 떼기가 맨 앞에 온다", () => {
    const e = easyPurposes("비듬방지제, 헤어컨디셔닝제, 각질제거제, 마스킹제, 보존제, 피부컨디셔닝제");
    expect(e.main[0].name).toBe("각질제거제");
    expect(e.hair.map((p) => p.name)).toContain("비듬방지제");
  });

  it("표에 없는 이름은 지어내지 않고 unknown 으로 돌려준다", () => {
    expect(easyPurposes("새로생긴기능제, 보습제")).toMatchObject({ unknown: ["새로생긴기능제"], main: [{ name: "보습제" }] });
  });
});

describe("이름 끝말로 만드는 한 줄", () => {
  it("오일·추출물·색소·펩타이드처럼 이름에서 알 수 있는 것만 말한다", () => {
    expect(easyFromName("해바라기씨오일")).toBe("기름 성분이에요.");
    expect(easyFromName("광곽향오일", true)).toBe("향이 나는 식물 오일(에센셜오일)이에요.");
    expect(easyFromName("병풀추출물")).toBe("식물 같은 원료에서 뽑아낸 성분이에요.");
    expect(easyFromName("락토바실러스/콩발효추출물")).toBe("원료를 발효해서 얻은 성분이에요.");
    expect(easyFromName("적색202호")).toBe("색을 내려고 넣는 색소예요.");
    expect(easyFromName("향료")).toBe("향을 내려고 넣어요.");
    expect(easyFromName("아세틸헥사펩타이드-8")).toContain("펩타이드");
    expect(easyFromName("티트리잎수")).toBe("식물에서 얻은 물이에요.");
  });

  it("끝말로 알 수 없으면 null(지어내지 않는다). 「…향」으로 끝나는 식물 이름도 향료로 읽지 않는다", () => {
    expect(easyFromName("하이드로제네이티드레시틴")).toBeNull();
    expect(easyFromName("정제수")).toBeNull();
    expect(easyFromName("정향")).toBeNull();
  });

  it("효능을 말하지 않는다", () => {
    for (const n of ["해바라기씨오일", "병풀추출물", "시어버터", "카나우바왁스", "알로에베라잎즙", "쌀가루"]) {
      expect(easyFromName(n)).not.toMatch(/좋아요|개선|진정|보습|효과/);
    }
  });
});

describe("성분 구성 묶음", () => {
  const purposes: [string, string[]][] = [
    ["피부컨디셔닝제", ["글리세린", "판테놀", "알란토인"]],
    ["보습제", ["글리세린", "부틸렌글라이콜"]],
    ["점도조절제", ["잔탄검", "카보머"]],
    ["헤어컨디셔닝제", ["판테놀", "살리실릭애씨드"]],
    ["대전방지제", ["판테놀"]],
    ["비듬방지제", ["살리실릭애씨드"]],
    ["마스킹제", ["살리실릭애씨드"]],
  ];

  it("같은 묶음은 합쳐 세고(겹친 성분은 한 번), 성분이 많은 묶음부터 놓는다", () => {
    const g = groupPurposes(purposes);
    expect(g.map((x) => [x.group, x.names.length])).toEqual([["촉촉하게", 4], ["질감 잡기", 2], ["냄새 가리기", 1], [ETC_GROUP, 2]]);
  });

  it("머리카락용 기능(헤어컨디셔닝제·대전방지제·비듬방지제)은 「그 밖에」로 모으고 맨 끝에 둔다", () => {
    const g = groupPurposes(purposes);
    const etc = g[g.length - 1];
    expect(etc.group).toBe(ETC_GROUP);
    expect(etc.parts.map((p) => p.name).sort()).toEqual(["대전방지제", "비듬방지제", "헤어컨디셔닝제"]);
    expect(g.some((x) => /헤어|머릿결|정전기|비듬/.test(x.group))).toBe(false);
  });
});
