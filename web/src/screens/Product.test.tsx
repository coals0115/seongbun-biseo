import { useState, type ReactNode } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, waitFor, within } from "@testing-library/react";
import { MemoryRouter, Route, Routes, useLocation } from "react-router-dom";
import type { ConcernId, RuleId } from "@core/mod.ts";

// 「전성분 준비 중」 목록과 성분 사전은 네트워크를 쓰므로 시험에서는 고정한다
const net = vi.hoisted(() => ({ pending: [] as unknown[] }));
vi.mock("../data/pending", async (orig) => ({
  ...(await orig<typeof import("../data/pending")>()),
  usePending: (on: boolean) => (on ? net.pending : []),
}));
vi.mock("../data/ingInfo", () => ({
  useIngInfo: () => ({ info: null, loading: false, failed: false }),
  usePurposes: () => ({ purposes: [], known: 0, loading: false, failed: false }),
  loadByEnglish: async () => new Map(),
}));

import { resetQuickProfile } from "../components/QuickProfile";
import { saveChecked } from "../components/product/checked";
import { AppDataContext, type AppData } from "../state";
import Product from "./Product";
import { ALL_RULES, fakeData, renderAt, TEST_PRODUCTS } from "./testkit";

function Where() {
  const loc = useLocation();
  return <output data-testid="where">{loc.pathname + loc.search}</output>;
}

/** 저장이 실제로 되는 것처럼: 고민·기준·담은 제품을 바꾸면 화면이 다시 그려진다 */
function Live({ over = {}, children }: { over?: Partial<AppData>; children: ReactNode }) {
  const [rules, setRules] = useState<Set<RuleId>>(() => new Set<RuleId>(over.rules ?? []));
  const [concerns, setConcerns] = useState<ConcernId[]>(over.concerns ?? []);
  const [shelf, setShelf] = useState<string[]>(over.shelf ?? []);
  const data = fakeData({
    ...over,
    rules,
    concerns,
    shelf,
    setRule: async (id, on) => setRules((s) => {
      const n = new Set(s);
      if (on) n.add(id);
      else n.delete(id);
      return n;
    }),
    setConcerns: async (c) => setConcerns(c),
    addToShelf: over.addToShelf ?? (async (id) => setShelf((s) => [...s, id])),
    removeFromShelf: async (id) => setShelf((s) => s.filter((x) => x !== id)),
  });
  return <AppDataContext.Provider value={data}>{children}</AppDataContext.Provider>;
}
function renderLive(id: string, over: Partial<AppData> = {}) {
  resetQuickProfile();
  return render(
    <Live over={over}>
      <MemoryRouter initialEntries={[`/product/${id}`]}>
        <Routes>
          <Route path="/product/:id" element={<Product />} />
          <Route path="*" element={<Where />} />
        </Routes>
      </MemoryRouter>
    </Live>,
  );
}

// 라벤더오일·리날룰(착향제)이 든 제품. 향료 규칙은 둘 다 잡는다
const ID = "A000000246297";
const base = TEST_PRODUCTS.find((p) => p.id === ID)!;
/** 전성분만 바꾼 제품 하나 */
const one = (inci: string[], over: Partial<typeof base> = {}) => [{ ...base, id: "P1", pa: null, pct: null, fn: null, inci, ...over }];
const secs = (c: HTMLElement) =>
  [...c.querySelectorAll(".screen > *")].map((el) =>
    el.getAttribute("data-sec") ?? ["phead", "fit", "quick", "fold", "pfoot", "pend"].find((k) => el.classList.contains(k)) ?? el.tagName
  );

beforeEach(() => {
  sessionStorage.clear();
  net.pending = [];
});

describe("제품 화면", () => {
  it("향료 규칙을 켜면 요약 한 장에 「제외」와 걸린 성분, 기준이 없으면 통과라고 하지 않는다", () => {
    const on = fakeData({ rules: new Set<RuleId>(["frag"]) });
    const { container, rerenderWith } = renderAt(`/product/${ID}`, "/product/:id", <Product />, on);
    const card = () => container.querySelector(".fit")!;
    expect(card().querySelector(".stamp")!.textContent).toBe("제외");
    expect(card().querySelector(".fit-h")!.textContent).toBe("피하기로 한 성분이 들어 있어요");
    expect(card().textContent).toContain("리날룰");
    expect(card().textContent).toContain("내가 고른 것: 향이 들어간 건 피하고 싶어요");

    rerenderWith(fakeData({ rules: new Set<RuleId>() }));
    // 기준이 하나도 없으면 「통과」라고 하지 않고 안전 규칙만 봤다고 말한다
    expect(card().querySelector(".stamp")).toBeNull();
    expect(card().querySelector(".fit-h")!.textContent).toBe("아직 내 피부를 몰라서 안전 규칙(스테로이드가 들었는지 늘 확인하는 규칙)만 봤어요");
    // 그 자리에서 고민과 피하고 싶은 것을 고를 수 있다
    expect(container.querySelector(".quick")).not.toBeNull();

    // 다른 기준만 켰으면 걸리는 성분이 없다고 말한다(배지는 걸릴 때만)
    rerenderWith(fakeData({ rules: new Set<RuleId>(["talc"]) }));
    expect(card().querySelector(".stamp")).toBeNull();
    expect(card().querySelector(".fit-h")!.textContent).toBe("걸리는 성분이 없어요");
  });

  it("구역 순서: 머리 → 요약 → 더 나은 선택 → 내 루틴에 넣으면 → 내세우는 말 → 전성분 → 공유", () => {
    const { container, getByText } = renderAt(`/product/${ID}`, "/product/:id", <Product />, fakeData({ rules: new Set<RuleId>(["frag"]) }));
    expect(secs(container)).toEqual(["phead", "fit", "alt", "routine", "claims", "fold", "pfoot"]);
    getByText("제품이 내세우는 말");
    getByText("저자극기미크림");
    // 「눈여겨볼 성분」 구역은 없다(요약의 「맞는 점」이 대신한다)
    expect([...container.querySelectorAll(".eyebrow")].map((e) => e.textContent)).not.toContain("눈여겨볼 성분");
    // 기준일은 머리가 아니라 맨 아래에 있다
    if (base.asOf) expect(container.querySelector(".pfoot")!.textContent).toContain(`올리브영 ${base.asOf} 기준`);
    expect(container.querySelector(".phead")!.textContent).not.toContain("기준이에요");
  });

  it("기준도 고민도 없으면 「내 피부에 맞춰 보기」가 보이고, 칩을 누르면 요약이 그 자리에서 바뀐다", async () => {
    const products = one(["정제수", "글리세린", "변성알코올", "소듐하이알루로네이트"]);
    const { container, getByRole } = renderLive("P1", { products });
    const quick = container.querySelector<HTMLElement>(".quick")!;
    expect(secs(container).slice(0, 3)).toEqual(["phead", "fit", "quick"]);
    const head = () => container.querySelector(".fit-h")!.textContent;
    expect(head()).toBe("아직 내 피부를 몰라서 안전 규칙(스테로이드가 들었는지 늘 확인하는 규칙)만 봤어요");

    fireEvent.click(within(quick).getByRole("button", { name: "건조" }));
    await waitFor(() => expect(head()).toBe("걸리는 성분이 없고, 건조에 쓰는 성분이 들어 있어요"));
    expect(container.querySelector(".fit")!.textContent).toContain("건조에 쓰는 성분 2개");

    fireEvent.click(within(quick).getByRole("button", { name: "바르면 건조해지는 알코올은 싫어요" }));
    await waitFor(() => expect(head()).toBe("피하고 싶은 성분이 1개 들어 있어요"));
    expect(container.querySelector(".fit .stamp")!.textContent).toBe("감점");
    // 고른 뒤에도 이번 방문 동안은 남아 있다(되돌릴 수 있게)
    expect(container.querySelector(".quick")).not.toBeNull();
    getByRole("button", { name: "건조" });
  });

  it("전성분은 접혀 있고 걸리는 것·맞는 것만 미리 보인다. 펼치면 색과 범례가 나온다", () => {
    const products = one(["정제수", "글리세린", "살리실릭애씨드", "변성알코올", "알란토인"]);
    const data = fakeData({ products, concerns: ["acne"], rules: new Set<RuleId>(["alc"]) });
    const { container } = renderAt("/product/P1", "/product/:id", <Product />, data);
    const fold = container.querySelector<HTMLElement>(".fold")!;
    const btn = fold.querySelector<HTMLButtonElement>(".fold-h")!;
    expect(btn.textContent).toBe("전성분 5개펼치기");
    expect(btn.getAttribute("aria-expanded")).toBe("false");
    expect(fold.querySelector(".inci")).toBeNull();
    expect(fold.querySelector(".fold-s")!.textContent).toBe("걸리는 것 변성알코올맞는 것 살리실릭애씨드");
    expect(fold.querySelector(".fold-s b.cut")!.textContent).toBe("변성알코올");

    fireEvent.click(btn);
    expect(btn.getAttribute("aria-expanded")).toBe("true");
    expect(fold.querySelector('.inci button.cut[aria-label="변성알코올, 감점 기준"]')).not.toBeNull();
    // 내 고민 성분과 눈여겨볼 성분(GOOD)은 파랑 굵게
    expect(fold.querySelector('.inci button.good[aria-label="살리실릭애씨드, 눈여겨볼 성분"]')).not.toBeNull();
    expect(fold.querySelector('.inci button.good[aria-label="알란토인, 눈여겨볼 성분"]')).not.toBeNull();
    expect(fold.querySelector('.inci button[aria-label="정제수"]')!.className).toBe("");
    expect(fold.querySelector(".legend")!.textContent).toBe("빨강 제외 기준주황 감점 기준파랑 눈여겨볼 성분");
  });

  it("걸린 성분을 누르면 왜 걸렸는지(내가 고른 것)와 설명·출처가 나오고, 성분 설명으로 넘어갈 수 있다", () => {
    const products = one(["정제수", "변성알코올", "글리세린"]);
    const data = fakeData({ products, rules: new Set<RuleId>(["alc"]) });
    const { container, getByRole, queryByRole } = renderAt("/product/P1", "/product/:id", <Product />, data);
    fireEvent.click(container.querySelector<HTMLElement>(".fit .fit-p.go")!);
    const sheet = getByRole("dialog", { name: "변성알코올" });
    expect(sheet.textContent).toContain("내가 고른 것: 바르면 건조해지는 알코올은 싫어요");
    expect(sheet.querySelector(".stamp")!.textContent).toBe("감점");
    // 설명 글과 출처는 코어의 성분 설명에 있는 것
    expect(sheet.querySelector(".hit-note .cite")!.textContent!.length).toBeGreaterThan(0);
    fireEvent.click(within(sheet).getByRole("button", { name: "성분 설명 보기" }));
    within(getByRole("dialog", { name: "변성알코올" })).getByRole("button", { name: "이 성분이 든 제품 보기" });

    // 걸리지 않은 성분은 바로 성분 설명이 열린다
    fireEvent.click(getByRole("button", { name: "닫기" }));
    fireEvent.click(container.querySelector<HTMLElement>(".fold-h")!);
    fireEvent.click(getByRole("button", { name: "글리세린" }));
    expect(queryByRole("dialog", { name: "글리세린" })!.querySelector(".hit-why")).toBeNull();
  });

  it("담기는 아래 고정 막대 하나: 담기 → 알림 → 되돌리기, 담은 뒤에는 막대 글자가 바뀐다", async () => {
    const { container, getByRole, getAllByRole, findByText, queryByRole, getByTestId } = renderLive(ID);
    expect(getAllByRole("button", { name: "내 루틴에 담기" })).toHaveLength(1);
    const bar = container.querySelector<HTMLElement>(".bar")!;
    // 막대는 화면(main) 다음에 놓인다
    expect(bar.previousElementSibling!.tagName).toBe("MAIN");

    fireEvent.click(within(bar).getByRole("button", { name: "내 루틴에 담기" }));
    await findByText(/^내 루틴에 담았어요/);
    within(bar).getByRole("button", { name: "담았어요 · 내 루틴 보기" });
    expect(queryByRole("button", { name: "내 루틴에 담기" })).toBeNull();

    fireEvent.click(getByRole("button", { name: "되돌리기" }));
    await waitFor(() => within(bar).getByRole("button", { name: "내 루틴에 담기" }));

    fireEvent.click(within(bar).getByRole("button", { name: "내 루틴에 담기" }));
    fireEvent.click(await within(bar).findByRole("button", { name: "담았어요 · 내 루틴 보기" }));
    expect(getByTestId("where").textContent).toBe("/shelf");
  });

  it("담지 못하면 다시 눌러 달라고 알린다", async () => {
    const { container, findByText } = renderLive(ID, {
      addToShelf: async () => {
        throw new Error("끊김");
      },
    });
    fireEvent.click(within(container.querySelector<HTMLElement>(".bar")!).getByRole("button", { name: "내 루틴에 담기" }));
    await findByText("담지 못했어요. 다시 눌러 주세요");
  });

  it("내 루틴에 넣으면: 담은 것이 없으면 한 줄과 글자 링크, 담은 것이 있으면 「루틴 보기」", () => {
    const a = renderAt(`/product/${ID}`, "/product/:id", <Product />, fakeData());
    const sec = () => a.container.querySelector<HTMLElement>('[data-sec="routine"]')!;
    expect(sec().getAttribute("data-fit-jump")).toBe("routine");
    expect(sec().textContent).toContain("쓰는 제품을 담으면 같이 써도 되는지 알려 줘요");
    within(sec()).getByRole("button", { name: "지금 쓰는 제품 담기" });
    expect(within(sec()).queryByRole("button", { name: "루틴 보기" })).toBeNull();

    const other = TEST_PRODUCTS.find((p) => p.id !== ID)!;
    a.rerenderWith(fakeData({ shelf: [other.id] }));
    within(sec()).getByRole("button", { name: "루틴 보기" });
    expect(within(sec()).queryByRole("button", { name: "지금 쓰는 제품 담기" })).toBeNull();
  });

  describe("더 나은 선택", () => {
    const alt = (c: HTMLElement) => c.querySelector<HTMLElement>('[data-sec="alt"]')!;
    const mk = (id: string, price: number, ml: number | null, over: Partial<typeof base> = {}) =>
      ({ ...base, id, displayName: id, cat: "토너", pa: null, pct: null, fn: null, price, ml, inci: ["정제수"], ...over });

    it("같은 성분 더 싼 것은 같은 종류·형태에서 3개까지", () => {
      // 나이아신아마이드 세럼 중 ml당 비싼 편인 제품
      const { container } = renderAt("/product/A000000158615", "/product/:id", <Product />, fakeData({ rules: new Set(ALL_RULES) }));
      expect(alt(container).querySelector(".eyebrow")!.textContent).toMatch(/^같은 성분/);
      const rows = alt(container).querySelectorAll(".row");
      expect(rows.length).toBeGreaterThan(0);
      expect(rows.length).toBeLessThanOrEqual(3);
      expect(rows[0].querySelector(".nm")!.textContent).toMatch(/^더마팩토리/);
    });

    it("함량을 적지 않은 제품은 가성비를 계산할 수 없다고 말하고, 함량이 확인된 제품을 보여 준다", () => {
      const src = TEST_PRODUCTS.find((p) => p.id === "A000000158615")!;
      // 같은 제품에서 함량 표시만 뗀다
      const products = TEST_PRODUCTS.map((p) => (p.id === src.id ? { ...src, id: "NOAMT", displayName: "함량 안 적은 세럼", pct: null, fn: null } : p));
      const { container } = renderAt("/product/NOAMT", "/product/:id", <Product />, fakeData({ products, rules: new Set(ALL_RULES) }));
      const sec = alt(container);
      expect(sec.querySelector(".eyebrow")!.textContent).toMatch(/^같은 성분, 함량이 확인된/);
      expect(sec.textContent).toContain("이 제품은 함량을 적지 않아서 가성비를 계산할 수 없어요");
      expect(sec.querySelectorAll(".row").length).toBeGreaterThan(0);
    });

    it("절대 가격이 아니라 ml당 가격이 더 싼 것만, 싼 순서로 보이고 「더 보기」는 그 종류의 ml당 정렬 검색으로 간다", () => {
      const products = [
        mk("ME", 24000, 200), // 120원/ml
        mk("SMALL", 8900, 50), // 178원/ml: 값은 싸지만 ml당으로는 더 비싸다
        mk("BIG", 30000, 500), // 60원/ml
        mk("MID", 9900, 150), // 66원/ml
        mk("CREAM", 1000, 100, { cat: "크림" }),
      ];
      const { container, getByRole, getByTestId } = renderLive("ME", { products });
      const sec = alt(container);
      expect(sec.querySelector(".eyebrow")!.textContent).toMatch(/^ml당 더 싼 토너/);
      expect([...sec.querySelectorAll(".row .nm")].map((n) => n.textContent)).toEqual(["BIG", "MID"]);
      expect(sec.textContent).toContain("이 제품 120원/ml");
      fireEvent.click(getByRole("button", { name: "더 보기" }));
      expect(getByTestId("where").textContent).toBe(`/search?cat=${encodeURIComponent("토너")}&sort=perMl`);
    });

    it("ml당 더 싼 것은 이 제품의 주 성분(이름이 내세운 성분, 없으면 내 고민 성분)이 든 것 중에서만 고르고 줄에 그 성분을 짚는다", () => {
      const products = [
        mk("ME", 24000, 200, { inci: ["정제수", "살리실릭애씨드", "글리세린"] }), // 120원/ml
        mk("PLAIN", 9000, 500, { inci: ["정제수", "글리세린"] }), // 18원/ml: 더 싸지만 살리실산이 없다
        mk("SAL", 9900, 150, { inci: ["정제수", "글리세린", "살리실릭애씨드"] }), // 66원/ml
      ];
      const { container, getByRole, getByTestId } = renderLive("ME", { products, concerns: ["acne"] });
      const sec = alt(container);
      expect([...sec.querySelectorAll(".row .nm")].map((n) => n.textContent)).toEqual(["SAL"]);
      expect(sec.textContent).toContain("살리실산(살리실릭애씨드)이 든 토너 중 ml당 싼 순서예요");
      expect(sec.querySelector(".row")!.textContent).toContain("살리실산(살리실릭애씨드) 있음 · 함량 모름 · 전성분 3번째");
      fireEvent.click(getByRole("button", { name: "더 보기" }));
      expect(getByTestId("where").textContent).toBe(`/search?q=${encodeURIComponent("살리실릭애씨드")}&cat=${encodeURIComponent("토너")}&sort=perMl`);
    });

    it("이름이 내세운 성분(어성초)이 있으면 고민이 없어도 그 성분이 든 것만 고른다", () => {
      const products = [
        mk("ME", 24000, 200, { displayName: "어성초 77 수딩 토너", inci: ["어성초추출물", "정제수"] }),
        mk("PLAIN", 9000, 500),
        mk("HOUT", 9900, 150, { inci: ["정제수", "어성초추출물"] }),
      ];
      const { container } = renderLive("ME", { products });
      expect([...alt(container).querySelectorAll(".row .nm")].map((n) => n.textContent)).toEqual(["HOUT"]);
    });

    it("이름이 내세우지 않은 성분(전성분 어딘가의 비타민C 유도체)으로는 가성비 화면에 보내지 않는다", () => {
      const products = [mk("ME", 24000, 200, { inci: ["정제수", "아스코빌글루코사이드"] }), mk("B", 9000, 200)];
      const { container, queryByRole } = renderAt("/product/ME", "/product/:id", <Product />, fakeData({ products }));
      expect(queryByRole("button", { name: "가성비 전체 보기" })).toBeNull();
      expect(container.textContent).not.toContain("같은 성분");
      expect(container.textContent).toContain("ml당 더 싼 토너");
    });
  });

  it("이름 옆 배지는 「화장품」이면 없고, 기능성화장품이면 있다", () => {
    const withKind = (kind: string) => fakeData({ products: [{ ...base, kind }] });
    const a = renderAt(`/product/${ID}`, "/product/:id", <Product />, withKind("화장품"));
    expect(a.container.querySelector(".phead .ktag")).toBeNull();
    a.rerenderWith(withKind("기능성화장품"));
    expect(a.container.querySelector(".phead .ktag")!.textContent).toBe("기능성화장품");
  });

  it("올리브영 링크는 https 주소일 때만, rel 은 noreferrer noopener", () => {
    const withUrl = (url: string) => fakeData({ products: TEST_PRODUCTS.map((p) => (p.id === ID ? { ...base, url } : p)) });
    const a = renderAt(`/product/${ID}`, "/product/:id", <Product />, withUrl("https://www.oliveyoung.co.kr/x"));
    const link = a.getByRole("link", { name: "올리브영에서 보기" });
    expect(link.getAttribute("rel")).toBe("noreferrer noopener");
    expect(link.closest(".bar")).not.toBeNull();
    a.rerenderWith(withUrl("javascript:alert(1)"));
    expect(a.queryByRole("link", { name: "올리브영에서 보기" })).toBeNull();
    a.rerenderWith(withUrl("http://www.oliveyoung.co.kr/x"));
    expect(a.queryByRole("link", { name: "올리브영에서 보기" })).toBeNull();
  });

  it("없는 제품이면 전성분으로 확인하는 길을 준다", () => {
    const { getByText, getByRole, container } = renderAt("/product/NOPE", "/product/:id", <Product />, fakeData());
    getByText("아직 성분 비서에 없는 제품이에요");
    getByRole("button", { name: "전성분으로 확인하기" });
    expect(container.querySelector(".bar")).toBeNull();
  });
});

describe("「전성분 준비 중」 제품 화면", () => {
  const cat = base.cat;
  const PEND = {
    id: "PEND1",
    brand: "어느브랜드",
    name: "아직 전성분을 못 받은 제품 50ml",
    price: 21000,
    cat,
    img: null,
    rank: 3,
    url: "https://www.oliveyoung.co.kr/store/goods/getGoodsDetail.do?goodsNo=PEND1",
    key: "",
  };
  beforeEach(() => {
    net.pending = [PEND];
  });

  it("상태 한 장, 버튼 둘, 같은 종류에서 이미 확인한 제품 3개. 담기 막대는 없다", () => {
    const { container, getByRole, getByTestId } = renderLive("PEND1");
    expect(secs(container)).toEqual(["phead", "pend", "same"]);
    expect(container.querySelector(".phead-nm")!.textContent).toBe(PEND.name);
    expect(container.querySelector(".pend h2")!.textContent).toBe("전성분을 아직 못 받아서 확인하지 못했어요");
    expect(getByRole("link", { name: "올리브영에서 전성분 보기" }).getAttribute("href")).toBe(PEND.url);
    const same = container.querySelector<HTMLElement>('[data-sec="same"]')!;
    expect(same.querySelector(".eyebrow")!.textContent).toContain(`이미 확인한 ${cat}`);
    expect(same.querySelectorAll(".row").length).toBe(Math.min(3, TEST_PRODUCTS.filter((p) => p.cat === cat).length));
    within(same).getByRole("button", { name: `${cat} 모두 보기` });
    // 확인하지 못한 제품은 루틴 계산에 넣을 수 없다
    expect(container.querySelector(".bar")).toBeNull();
    expect(container.querySelector(".fit")).toBeNull();

    fireEvent.click(getByRole("button", { name: "전성분으로 바로 확인하기" }));
    expect(getByTestId("where").textContent).toBe("/check?for=PEND1");
  });

  it("이 탭에서 전성분을 넣어 확인했으면, 돌아왔을 때 그 제품의 요약 한 장으로 보인다", () => {
    saveChecked("PEND1", { text: "정제수, 글리세린, 향료", inci: ["정제수", "글리세린", "향료"], pct: {} });
    const { container, getByRole } = renderLive("PEND1", { rules: new Set<RuleId>(["frag"]) });
    expect(secs(container)).toEqual(["phead", "fit", "fold", "DIV", "same"]);
    expect(container.querySelector(".phead-nm")!.textContent).toBe(PEND.name);
    expect(container.querySelector(".fit-h")!.textContent).toBe("피하기로 한 성분이 들어 있어요");
    expect(container.querySelector(".fit")!.textContent).toContain("향료");
    expect(container.querySelector(".pend-mine")!.textContent).toContain("내가 넣은 전성분으로 확인한 결과예요");
    getByRole("button", { name: "다시 넣기" });
    expect(container.querySelector(".bar")).toBeNull();
  });
});
