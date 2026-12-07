import { describe, expect, it } from "vitest";
import type { Product, RuleId } from "@core/mod.ts";
import { findIng, fitOf, rowFit } from "./fit";

const mk = (over: Partial<Product>): Product => ({
  id: "P1",
  name: "",
  displayName: "시험 토너 200ml",
  brand: "시험",
  price: 10000,
  ml: 200,
  cat: "토너",
  kind: "화장품",
  fnAny: false,
  fn: null,
  pa: null,
  pct: null,
  inci: [],
  tags: [],
  url: "",
  ...over,
});
const rules = (...ids: RuleId[]) => new Set<RuleId>(ids);
const NONE = rules();

describe("fitOf: 결론 한 문장(위에서부터 처음 맞는 것)", () => {
  it("제외: 피하기로 한 성분이 들어 있어요", () => {
    const f = fitOf({ inci: ["정제수", "향료", "살리실릭애씨드"], rules: rules("frag"), concerns: ["acne"] });
    expect([f.level, f.tone, f.headline]).toEqual(["out", "out", "피하기로 한 성분이 들어 있어요"]);
  });
  it("감점: 걸린 성분 수를 적는다", () => {
    const f = fitOf({ inci: ["정제수", "변성알코올", "탤크"], rules: rules("alc", "talc"), concerns: [] });
    expect([f.level, f.tone, f.headline]).toEqual(["cut", "cut", "피하고 싶은 성분이 2개 들어 있어요"]);
    expect(f.hits).toEqual(["변성알코올", "탤크"]);
  });
  it("통과 + 고민 성분 있음: 맞은 고민 이름을 둘까지 잇는다", () => {
    const f = fitOf({ inci: ["정제수", "살리실릭애씨드", "판테놀"], rules: rules("frag"), concerns: ["acne", "dry", "wrinkle"] });
    expect([f.tone, f.headline]).toEqual(["match", "걸리는 성분이 없고, 여드름·트러블과 건조에 쓰는 성분이 들어 있어요"]);
  });
  it("통과 + 고민은 골랐는데 고민 성분 없음", () => {
    const f = fitOf({ inci: ["정제수", "부틸렌글라이콜"], rules: rules("frag"), concerns: ["acne"] });
    expect([f.tone, f.headline]).toEqual(["plain", "걸리는 성분은 없어요. 여드름·트러블에 쓰는 성분도 없어요"]);
  });
  it("통과 + 기준은 있고 고민은 없음", () => {
    const f = fitOf({ inci: ["정제수"], rules: rules("frag"), concerns: [] });
    expect([f.tone, f.headline]).toEqual(["match", "걸리는 성분이 없어요"]);
    // 없다는 것도 한 줄로 적는다
    expect(f.bad).toEqual([{ kind: "good", text: "걸리는 성분이 없어요", sub: "내가 고른 것 1개와 안전 규칙으로 확인했어요" }]);
  });
  it("기준도 고민도 없음: 모르는 점에 둘 다 적는다", () => {
    const f = fitOf({ inci: ["정제수", "향료"], rules: NONE, concerns: [] });
    expect([f.level, f.tone, f.headline]).toEqual(["pass", "blank", "아직 내 피부를 몰라서 안전 규칙만 봤어요"]);
    expect(f.bad).toEqual([]);
    expect(f.unknown.map((u) => u.text)).toEqual(["고민을 고르면 맞는 점도 알려 줘요", "피하고 싶은 것을 안 골라서 안전 규칙만 봤어요"]);
  });
});

describe("fitOf: 걸리는 점", () => {
  it("안전 규칙은 기준을 안 골라도 제외다", () => {
    const f = fitOf({ inci: ["정제수", "히드로코르티손"], rules: NONE, concerns: [] });
    expect(f.level).toBe("out");
    expect(f.headline).toBe("피하기로 한 성분이 들어 있어요");
    expect(f.bad[0].text).toBe("히드로코르티손이 들어 있어요");
    expect(f.bad[0].sub).toMatch(/^항상 보는 안전 규칙: /);
  });
  it("이유는 내가 고른 말로 적고, 제외 기준이 감점 기준보다 먼저다", () => {
    const f = fitOf({ inci: ["변성알코올", "향료", "리모넨"], rules: rules("alc", "frag"), concerns: [] });
    expect(f.bad.map((b) => [b.text, b.sub])).toEqual([
      ["향료 외 1개가 들어 있어요", "내가 고른 것: 향이 들어간 건 피하고 싶어요"],
      ["변성알코올이 들어 있어요", "내가 고른 것: 바르면 건조해지는 알코올은 싫어요"],
    ]);
    expect(f.bad[0].ings).toEqual(["향료", "리모넨"]);
  });
  it("내가 넣은 성분과 골라 켜는 기준은 기준 이름으로 적는다", () => {
    const f = fitOf({ inci: ["페녹시에탄올", "부틸렌글라이콜"], rules: rules("phenoxy", "x:out:부틸렌글라이콜"), concerns: [] });
    expect(f.bad.map((b) => b.sub)).toEqual(["내가 고른 것: 내가 넣은 성분 제외", "내가 고른 것: 페녹시에탄올 감점"]);
  });
  it("같이 쓸 때 지킬 것과 근거가 약한 문구는 제품을 줄 때만 센다", () => {
    const ret = mk({ id: "R", cat: "세럼", inci: ["정제수", "레티놀"], tags: ["고함량"] });
    const aha = mk({ id: "A", cat: "토너", inci: ["정제수", "글라이콜릭애씨드"] });
    const f = fitOf({ inci: ret.inci, rules: NONE, concerns: [], product: ret, shelf: [aha] });
    const combo = f.bad.find((b) => b.jump === "routine")!;
    expect(combo.text).toMatch(/^내 루틴 제품과 같이 쓸 때 지킬 것이 \d+개 있어요$/);
    expect(f.bad.some((b) => b.text === "‘고함량’ 문구는 근거가 약해요")).toBe(true);
    // 전성분만 주면(전성분 확인) 두 줄 다 없다
    const bare = fitOf({ inci: ret.inci, rules: NONE, concerns: [] });
    expect(bare.bad).toEqual([]);
  });
});

describe("fitOf: 맞는 점·모르는 점", () => {
  it("고민마다 든 성분 수를 적고, 근거 있는 성분은 근거 정리의 쓰임새와 등급으로 적는다", () => {
    const f = fitOf({ inci: ["정제수", "살리실릭애씨드", "나이아신아마이드"], rules: NONE, concerns: ["acne"] });
    expect(f.good[0]).toEqual({ kind: "good", text: "여드름·트러블에 쓰는 성분 2개", ings: ["나이아신아마이드", "살리실릭애씨드"] });
    expect(f.good[1]).toEqual({ kind: "good", text: "살리실산(살리실릭애씨드)는 여드름 병변에 근거 있음", grade: 3, ings: ["살리실릭애씨드"] });
    // 나이아신아마이드는 여드름으로 본 근거 줄이 없어 근거 줄을 만들지 않는다
    expect(f.good).toHaveLength(2);
    expect(f.hasEvidence).toBe(true);
    expect(f.concernLabel).toBe("여드름");
  });
  it("표기 변형과 띄어 쓴 이름도 고민 성분으로 센다", () => {
    expect(findIng(["정제수", "에칠헥실글리세린"], "에틸헥실글리세린")).toBe("에칠헥실글리세린");
    expect(findIng(["이소프로필미리스테이트"], "아이소프로필미리스테이트")).toBe("이소프로필미리스테이트");
    expect(findIng(["글리세린"], "에틸헥실글리세린")).toBeNull();
    const f = fitOf({ inci: ["정제수", "세라마이드 엔피"], rules: NONE, concerns: ["dry"] });
    expect(f.concernIngs).toEqual(["세라마이드엔피"]);
  });
  it("함량을 모르면 「모르는 점」으로 간다", () => {
    const p = mk({ inci: ["정제수", "살리실릭애씨드", "나이아신아마이드"] });
    const f = fitOf({ inci: p.inci, rules: rules("frag"), concerns: ["acne"], product: p });
    expect(f.unknown).toEqual([{ kind: "unknown", text: "살리실산(살리실릭애씨드) 외 1개의 함량을 적지 않았어요", ings: ["살리실릭애씨드", "나이아신아마이드"] }]);
    expect(f.good.some((g) => /연구로 확인된 함량/.test(g.text))).toBe(false);
  });
  it("함량을 알면: 연구 범위 안이면 맞는 점, 밖이면 모르는 점", () => {
    const inRange = mk({ displayName: "시험 살리실릭애씨드 2% 토너", inci: ["정제수", "살리실릭애씨드"] });
    const a = fitOf({ inci: inRange.inci, rules: NONE, concerns: ["acne"], product: inRange });
    expect(a.good.map((g) => g.text)).toContain("살리실산(살리실릭애씨드) 2% · 연구로 확인된 함량");
    expect(a.unknown.some((u) => /함량을 적지 않았어요/.test(u.text))).toBe(false);
    // 전성분 확인: 붙여 넣은 글의 함량을 쓴다
    const b = fitOf({ inci: ["정제수", "살리실릭애씨드"], rules: NONE, concerns: ["acne"], pct: { "살리실릭애씨드": 5 } });
    expect(b.unknown.map((u) => u.text)).toContain("살리실산(살리실릭애씨드) 5% · 이 함량으로 한 연구 없음");
  });
});

describe("rowFit: 목록 줄과 추천순이 쓰는 값", () => {
  it("fitOf 와 같은 판정·고민 성분을 낸다", () => {
    const p = mk({ inci: ["정제수", "변성알코올", "판테놀", "세라마이드엔피", "살리실릭애씨드"] });
    const on = rules("alc");
    const row = rowFit(p, on, ["dry", "acne"]);
    const full = fitOf({ inci: p.inci, rules: on, concerns: ["dry", "acne"], product: p });
    expect(row).toEqual({ level: full.level, concernIngs: full.concernIngs, concernLabel: full.concernLabel, hasEvidence: full.hasEvidence, hits: full.hits });
    // 성분이 많이 맞은 고민을 앞에, 둘까지
    expect(row.concernLabel).toBe("건조·여드름");
    expect(row.hits).toEqual(["변성알코올"]);
  });
  it("기준이나 고민이 바뀌면 다시 계산한다", () => {
    const p = mk({ inci: ["정제수", "향료", "판테놀"] });
    expect(rowFit(p, NONE, []).level).toBe("pass");
    expect(rowFit(p, rules("frag"), []).level).toBe("out");
    expect(rowFit(p, rules("frag"), ["dry"]).concernIngs).toEqual(["판테놀"]);
    expect(rowFit(p, rules("frag"), []).concernIngs).toEqual([]);
  });
});
