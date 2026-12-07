import { describe, expect, it } from "vitest";
import type { Product } from "@core/mod.ts";
import { concernProducts } from "../lib/fit";
import { chosung, koreanQuery, searchProducts, sortHits } from "./search";
import { searchPending, type PendingProduct } from "./pending";
import { readView, writeView } from "./recentSearch";
import { ingIndex, suggestIngredients } from "./ingIndex";

const p = (over: Partial<Product>): Product => ({
  id: "A1",
  name: "",
  displayName: "",
  brand: "",
  price: 10000,
  ml: 100,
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

const PS: Product[] = [
  p({ id: "A1", brand: "라운드랩", displayName: "라운드랩 1025 독도 토너 200ml", inci: ["정제수", "판테놀"], rank: 1 }),
  p({ id: "A2", brand: "라운드랩", displayName: "라운드랩 자작나무 수분 크림 80ml", cat: "크림", inci: ["정제수", "세라마이드엔피"], rank: 2 }),
  p({ id: "A3", brand: "토리든", displayName: "토리든 다이브인 세럼 50ml", cat: "세럼", inci: ["정제수", "나이아신아마이드", "향료"], rank: 3, price: 5000 }),
];

describe("searchProducts", () => {
  it("낱말이 여러 개면 모두 맞아야 한다(브랜드 + 이름)", () => {
    expect(searchProducts(PS, "라운드랩 독도 토너").hits.map((h) => h.p.id)).toEqual(["A1"]);
  });
  it("띄어쓰기를 다르게 써도 찾는다", () => {
    expect(searchProducts(PS, "독도토너").hits.map((h) => h.p.id)).toEqual(["A1"]);
    expect(searchProducts(PS, "다이브 인").hits.map((h) => h.p.id)).toEqual(["A3"]);
  });
  it("브랜드 + 종류 낱말", () => {
    expect(searchProducts(PS, "라운드랩 크림").hits.map((h) => h.p.id)).toEqual(["A2"]);
    expect(searchProducts(PS, "토리든 앰플").hits.map((h) => h.p.id)).toEqual(["A3"]);
  });
  it("성분 별칭과 전성분 표기로 찾고, 이름이 아니라 성분으로 맞았음을 알린다", () => {
    const r = searchProducts(PS, "나이아신");
    expect(r.hits).toEqual([{ p: PS[2], byName: false, tier: 1 }]);
    expect(r.ingredients).toEqual(["나이아신아마이드"]);
    expect(searchProducts(PS, "세라마이드").hits.map((h) => h.p.id)).toEqual(["A2"]);
  });
  it("영문 브랜드 이름(dalba·d'alba)도 한글 브랜드로 찾는다", () => {
    const ps = [...PS, p({ id: "D1", brand: "달바", displayName: "달바 퍼스트 스프레이 세럼 100ml", cat: "세럼", rank: 9 })];
    expect(searchProducts(ps, "dalba").hits.map((h) => h.p.id)).toEqual(["D1"]);
    expect(searchProducts(ps, "d'alba 세럼").hits.map((h) => h.p.id)).toEqual(["D1"]);
    expect(koreanQuery("Dalba Mist")).toBe("달바 mist");
  });
  it("고민 낱말 검색은 홈·고민 화면과 같은 함수(concernMatches)로 제품을 고른다(어디에나 든 성분만 든 제품도 센다)", () => {
    const many = Array.from({ length: 6 }, (_, i) => p({ id: `G${i}`, displayName: `글리 ${i}`, inci: ["정제수", "글리세린"] }));
    const ps = [...PS, ...many];
    const ids = searchProducts(ps, "건조해요").hits.map((h) => h.p.id).sort();
    expect(ids).toEqual(concernProducts(ps, ["dry"]).map((x) => x.id).sort());
    expect(ids).toContain("G0");
  });
  it("없는 말은 빈 결과", () => {
    expect(searchProducts(PS, "샴푸").hits).toEqual([]);
    expect(searchProducts(PS, "  ").hits).toEqual([]);
  });
});

describe("sortHits", () => {
  const rows = [
    { p: PS[2], byName: false, level: "out" as const },
    { p: PS[1], byName: true, level: "cut" as const },
    { p: PS[0], byName: true, level: "pass" as const },
  ];
  it("추천순: 이름 일치 → 판정 → 인기순", () => {
    expect(sortHits(rows, "best").map((r) => r.p.id)).toEqual(["A1", "A2", "A3"]);
  });
  it("가격순도 제외 판정은 뒤로", () => {
    expect(sortHits(rows, "price").map((r) => r.p.id)).toEqual(["A1", "A2", "A3"]);
  });
});

describe("sortHits 추천순(설계서 5.3의 7단계)", () => {
  type Row = Parameters<typeof sortHits>[0][number];
  const row = (id: string, over: Partial<Row> & { rank?: number | null; price?: number; ml?: number | null } = {}): Row => {
    const { rank = 5, price = 10000, ml = 100, ...rest } = over;
    return { p: p({ id, rank, price, ml }), byName: true, level: "pass", ...rest };
  };
  const order = (rows: Row[]) => sortHits(rows, "best").map((r) => r.p.id);
  it("1 제외는 맨 뒤(이름이 바로 맞고 인기가 높아도)", () => {
    expect(order([row("out", { level: "out", tier: 0, rank: 1 }), row("ok", { tier: 1, rank: 9 })])).toEqual(["ok", "out"]);
  });
  it("2 이름이 바로 맞는 것이 근거 있는 고민 성분보다 먼저", () => {
    expect(order([row("ev", { tier: 1, hasEvidence: true, concernIngs: ["a"] }), row("name", { tier: 0 })])).toEqual(["name", "ev"]);
  });
  it("3 근거 있는 고민 성분이 든 것이 가짓수 많은 것보다 먼저", () => {
    expect(order([row("many", { concernIngs: ["a", "b", "c"] }), row("ev", { hasEvidence: true, concernIngs: ["a"] })])).toEqual(["ev", "many"]);
  });
  it("4 고민 성분 가짓수가 많은 것 먼저, 3가지 이상은 같게 본다", () => {
    expect(order([row("one", { concernIngs: ["a"], rank: 1 }), row("two", { concernIngs: ["a", "b"], rank: 9 })])).toEqual(["two", "one"]);
    // 5가지와 3가지는 같아서 다음 단계(인기순)로 넘어간다
    expect(order([row("five", { concernIngs: ["a", "b", "c", "d", "e"], rank: 9 }), row("three", { concernIngs: ["a", "b", "c"], rank: 1 })])).toEqual(["three", "five"]);
  });
  it("5 고민 성분이 같으면 감점이 없는 것 먼저, 고민 성분이 든 감점 제품은 고민 성분이 없는 통과 제품보다 앞", () => {
    expect(order([row("cut", { level: "cut", rank: 1 }), row("pass", { rank: 9 })])).toEqual(["pass", "cut"]);
    expect(order([row("pass", { rank: 1 }), row("cut+ing", { level: "cut", concernIngs: ["a"], rank: 9 })])).toEqual(["cut+ing", "pass"]);
  });
  it("붉은기·민감 고민의 향 성분 제품(irritant)은 고민 성분이 더 많이 맞아도 뒤로. 이름이 바로 맞는 것보다 앞서지는 않는다", () => {
    // 고민으로 찾은 결과(tier 1.x): 맞는 성분이 많은(tier 1.1) 향 제품보다 적게 맞는(tier 1.5) 향 없는 제품이 앞
    expect(order([
      row("frag", { tier: 1.1, irritant: true, hasEvidence: true, concernIngs: ["a", "b", "c"], rank: 1 }),
      row("calm", { tier: 1.5, concernIngs: ["a"], rank: 9 }),
    ])).toEqual(["calm", "frag"]);
    // 이름으로 찾은 제품(tier 0)은 향이 있어도 성분으로만 맞은 것(tier 1)보다 앞
    expect(order([row("ing", { tier: 1 }), row("named", { tier: 0, irritant: true })])).toEqual(["named", "ing"]);
  });
  it("6 인기순, 순위가 없으면 맨 뒤 → 7 ml당 가격이 낮은 것, 용량을 모르면 맨 뒤", () => {
    expect(order([row("none", { rank: null }), row("r2", { rank: 2 }), row("r1", { rank: 1 })])).toEqual(["r1", "r2", "none"]);
    expect(order([row("noml", { ml: null, price: 100 }), row("dear", { price: 30000 }), row("cheap", { price: 5000 })])).toEqual(["cheap", "dear", "noml"]);
  });
  it("고민 값이 없으면(고민이 없는 사람) 전의 추천순(이름 일치 → 판정 → 인기순)과 결과가 같다", () => {
    const lv = { pass: 0, cut: 1, out: 2 } as const;
    const rows = [0, 1, 2, 3, 4, 5, 6, 7].map((i) => row(`p${i}`, { tier: i % 2, level: i % 3 === 0 ? "cut" : "pass", rank: 8 - i }));
    const before = [...rows].sort((a, b) => (a.tier ?? 0) - (b.tier ?? 0) || lv[a.level] - lv[b.level] || a.p.rank! - b.p.rank!).map((r) => r.p.id);
    expect(order(rows)).toEqual(before);
  });
});

// 실제 자료에서 문제가 됐던 모양: 이름에 종류 낱말이 든 다른 종류 제품, 괄호 안 증정품, 다이소 제품(브랜드 빈 칸)
const PS2: Product[] = [
  p({ id: "B1", brand: "아누아", displayName: "아누아 어성초 크림 토너 250ml", inci: ["정제수", "레티놀"], rank: 1 }),
  p({ id: "B2", brand: "라운드랩", displayName: "라운드랩 독도 토너 기획(+크림 10ml +드롭세럼 5ml)", inci: ["정제수", "아스코빅애씨드", "다이소듐이디티에이"], rank: 2 }),
  p({ id: "B3", brand: "닥터지", displayName: "닥터지 레드 블레미쉬 수딩 크림 70ml", cat: "크림", inci: ["정제수", "세라마이드엔피", "판테놀"], rank: 9 }),
  p({ id: "B4", brand: "토리든", displayName: "토리든 다이브인 세럼 50ml", cat: "세럼", inci: ["정제수", "나이아신아마이드", "소듐하이알루로네이트"], rank: 3 }),
  p({ id: "B5", brand: "라운드랩", displayName: "라운드랩 자작나무 수분 선크림 50ml", cat: "선크림", inci: ["정제수", "징크옥사이드"], rank: 4 }),
  p({ id: "B6", brand: "코스알엑스", displayName: "코스알엑스 약산성 굿모닝 젤 클렌저 150ml", cat: "클렌저", inci: ["정제수", "살리실릭애씨드"], rank: 5 }),
  p({ id: "daiso-1", brand: "", displayName: "립 슬리핑 마스크 베리", cat: "립", inci: ["페트롤라툼"], rank: null }),
];
const ids = (q: string, opts?: Parameters<typeof searchProducts>[2]) => searchProducts(PS2, q, opts).hits.map((h) => h.p.id).sort();
const best = (q: string) => sortHits(searchProducts(PS2, q).hits.map((h) => ({ ...h, level: "pass" as const })), "best").map((h) => h.p.id);

describe("검색 순서", () => {
  it("종류 낱말을 찾으면 그 종류 제품이 먼저, 괄호 안(증정품)에서만 걸린 것은 맨 뒤", () => {
    // B5 는 「선크림」에 글자가 들었을 뿐이라 크림 다음, B1 「크림 토너」와 같은 자리(인기순), B2 는 괄호 안
    expect(best("크림")).toEqual(["B3", "B1", "B5", "B2"]);
    expect(best("세럼")).toEqual(["B4", "B2"]);
  });
  it("띄어 쓴 종류 이름은 붙여서 본다", () => {
    expect(ids("썬 크림")).toEqual(["B5"]);
    expect(ids("폼클렌징")).toEqual(["B6"]);
  });
});

describe("고민 낱말", () => {
  it("고민 낱말이면 그 고민에 쓰는 성분이 든 제품을 준다", () => {
    const r = searchProducts(PS2, "건조해요");
    expect(r.concerns).toEqual(["dry"]);
    expect(r.hits.map((h) => h.p.id).sort()).toEqual(["B3", "B4"]);
    expect(r.hits.every((h) => !h.byName)).toBe(true);
    expect(searchProducts(PS2, "여드름").concerns).toEqual(["acne"]);
    expect(ids("미백")).toEqual(["B1", "B2", "B4"]);
  });
  it("문장으로 써도, 종류 낱말을 같이 써도 된다", () => {
    expect(ids("하얘지고 싶어")).toEqual(["B1", "B2", "B4"]);
    expect(ids("미백 세럼")).toEqual(["B4"]);
    expect(ids("속건조")).toEqual(["B3", "B4"]);
  });
  it("맞는 성분이 많은 제품이 먼저", () => {
    // 건조: 세라마이드엔피·판테놀·글리세린·소듐하이알루로네이트 중 B3 는 둘, B4 는 하나
    expect(best("건조")).toEqual(["B3", "B4"]);
  });
  it("이름에 든 낱말 가운데 낀 고민 글자(락톤의 「톤」)는 고민으로 읽지 않는다", () => {
    expect(searchProducts(PS2, "징크옥사이드").concerns).toEqual([]);
    expect(ids("세라마이드엔피")).toEqual(["B3"]);
  });
});

describe("영어·초성·오타", () => {
  it("영어 성분·종류·브랜드 이름", () => {
    expect(ids("niacinamide")).toEqual(["B4"]);
    expect(ids("Niacinamide serum")).toEqual(["B4"]);
    expect(ids("vitamin c")).toEqual(["B2"]);
    expect(ids("toner")).toEqual(["B1", "B2"]);
    expect(ids("cosrx")).toEqual(["B6"]);
  });
  it("성분 사전에서 읽어 온 영문 이름을 넘기면 그 한글 이름으로 찾는다", () => {
    expect(ids("zinc oxide")).toEqual(["B5"]);
    expect(ids("petrolatum")).toEqual([]);
    expect(searchProducts(PS2, "petrolatum").missed).toEqual(["petrolatum"]);
    expect(ids("petrolatum", { en: { petrolatum: "페트롤라툼" } })).toEqual(["daiso-1"]);
  });
  it("초성", () => {
    expect(chosung("나이아신 B3")).toBe("ㄴㅇㅇㅅ b3");
    const r = searchProducts(PS2, "ㄴㅇㅇㅅ");
    expect(r.hits.map((h) => h.p.id)).toEqual(["B4"]);
    expect(r.ingredients).toContain("나이아신아마이드");
    expect(ids("ㅌㄴ")).toEqual(["B1", "B2"]);
    expect(ids("ㄹㅇㄷㄹ ㅌㄴ")).toEqual(["B2"]);
  });
  it("한두 낱자 틀린 성분·브랜드 이름은 고쳐서 찾고, 무엇으로 찾았는지 알린다", () => {
    const r = searchProducts(PS2, "나이아신아미드");
    expect(r.hits.map((h) => h.p.id)).toEqual(["B4"]);
    expect(r.fixed).toEqual([["나이아신아미드", "나이아신아마이드"]]);
    expect(ids("래티놀")).toEqual(["B1"]);
    expect(ids("쎄라마이드")).toEqual(["B3"]);
    expect(ids("라운드렙")).toEqual(["B2", "B5"]);
    expect(ids("라운드렙 토너")).toEqual(["B2"]);
  });
  it("짧은 낱말과 없는 말은 억지로 고치지 않는다", () => {
    expect(searchProducts(PS2, "샴푸").hits).toEqual([]);
    expect(searchProducts(PS2, "라운드렙", { noFix: true }).hits).toEqual([]);
  });
  it("띄어 쓴 성분 이름(「비타민 C」)은 한 낱말로 본다", () => {
    expect(ids("비타민 C")).toEqual(["B2"]);
    expect(ids("비타민C")).toEqual(["B2"]);
  });
});

describe("다이소", () => {
  it("「다이소」는 성분(다이소듐이디티에이)이 아니라 다이소 제품을 찾는다", () => {
    const r = searchProducts(PS2, "다이소");
    expect(r.hits).toEqual([{ p: PS2[6], byName: true, tier: 0 }]);
    expect(ids("다이소 립")).toEqual(["daiso-1"]);
    expect(ids("다이소듐이디티에이")).toEqual(["B2"]);
  });
});

describe("목록 화면 상태(readView·writeView)", () => {
  it("바뀐 값만 합쳐 두고, 다른 화면 것과 섞이지 않는다", () => {
    sessionStorage.clear();
    writeView("a", { sort: "price" });
    writeView("a", { shown: 60 });
    writeView("b", { scroll: 120 });
    expect(readView("a")).toEqual({ sort: "price", shown: 60 });
    expect(readView("b")).toEqual({ scroll: 120 });
    expect(readView("없는 화면")).toEqual({});
  });
  it("저장된 값이 깨져 있어도 던지지 않는다", () => {
    sessionStorage.setItem("seongbun.views", "{깨짐");
    expect(readView("a")).toEqual({});
    writeView("a", { sort: "best" });
    expect(readView("a")).toEqual({ sort: "best" });
  });
});

describe("ingIndex", () => {
  it("많이 쓰이는 순이고, 앞에서 시작하는 이름을 먼저 추천한다", () => {
    const ix = ingIndex(PS);
    expect(ix[0]).toMatchObject({ name: "정제수", n: 3 });
    expect(suggestIngredients(ix, "세라").map((e) => e.name)).toEqual(["세라마이드엔피"]);
    expect(suggestIngredients(ix, "아마이드").map((e) => e.name)).toEqual(["나이아신아마이드"]);
  });
});

describe("searchPending: 준비 중 제품", () => {
  const pend = (id: string, brand: string, name: string): PendingProduct =>
    ({ id, brand, name, price: 1000, cat: "세럼", img: null, rank: 1, url: "", key: `${brand}${name}세럼`.replace(/\s+/g, "").toLowerCase() });
  it("영문 브랜드(dalba)로도 한글 이름의 준비 중 제품을 찾는다", () => {
    const list = [pend("D9", "달바", "퍼스트 스프레이 세럼"), pend("X1", "토리든", "다이브인 세럼")];
    expect(searchPending(list, "dalba", new Set()).rows.map((x) => x.id)).toEqual(["D9"]);
    expect(searchPending(list, "달바 세럼", new Set()).rows.map((x) => x.id)).toEqual(["D9"]);
  });
});
