import { describe, expect, it } from "vitest";
import { fireEvent, render } from "@testing-library/react";
import { MemoryRouter, Route, Routes, useLocation } from "react-router-dom";
import type { RuleId } from "@core/mod.ts";
import { AppDataContext } from "../state";
import Product from "./Product";

function Where() {
  const loc = useLocation();
  return <output data-testid="where">{loc.pathname + loc.search}</output>;
}
import { ALL_RULES, fakeData, renderAt, TEST_PRODUCTS } from "./testkit";

// 라벤더오일·리날룰(착향제)이 든 제품. 향료 규칙은 둘 다 잡는다
const ID = "A000000246297";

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
    expect(card().querySelector(".fit-h")!.textContent).toBe("아직 내 피부를 몰라서 안전 규칙만 봤어요");
    // 그 자리에서 고민과 피하고 싶은 것을 고를 수 있다
    expect(container.querySelector(".quick")).not.toBeNull();

    // 다른 기준만 켰으면 걸리는 성분이 없다고 말한다(배지는 걸릴 때만)
    rerenderWith(fakeData({ rules: new Set<RuleId>(["talc"]) }));
    expect(card().querySelector(".stamp")).toBeNull();
    expect(card().querySelector(".fit-h")!.textContent).toBe("걸리는 성분이 없어요");
  });

  it("제품이 내세우는 말과 담기 버튼이 있다", () => {
    const { getByText, getAllByRole } = renderAt(`/product/${ID}`, "/product/:id", <Product />, fakeData());
    getByText("제품이 내세우는 말");
    getByText("저자극기미크림");
    // 위아래 담기 버튼은 이름이 같다
    expect(getAllByRole("button", { name: "내 화장대에 담기" })).toHaveLength(2);
  });

  it("같은 성분 더 싼 것은 같은 종류·형태에서 3개까지", () => {
    // 나이아신아마이드 세럼 중 ml당 비싼 편인 제품
    const { container } = renderAt(
      "/product/A000000158615",
      "/product/:id",
      <Product />,
      fakeData({ rules: new Set(ALL_RULES) }),
    );
    const sec = [...container.querySelectorAll(".screen > div")].find((d) =>
      d.querySelector(".eyebrow")?.textContent?.startsWith("같은 성분")
    )!;
    expect(sec).toBeDefined();
    const rows = sec.querySelectorAll(".row");
    expect(rows.length).toBeGreaterThan(0);
    expect(rows.length).toBeLessThanOrEqual(3);
    expect(rows[0].querySelector(".nm")!.textContent).toMatch(/^더마팩토리/);
  });

  describe("눈여겨볼 성분", () => {
    const base = TEST_PRODUCTS.find((p) => p.id === ID)!;
    const one = (inci: string[]) => [{ ...base, id: "P1", pa: null, pct: null, fn: null, inci }];
    const sec = (c: HTMLElement) =>
      [...c.querySelectorAll(".screen > div")].find((d) => d.querySelector(".eyebrow")?.textContent === "눈여겨볼 성분");

    it("내 고민에 쓰는 성분이 있으면 고민별로 묶어 맨 앞에 보이고, 왜 눈여겨볼지 적는다", () => {
      const products = one(["정제수", "글리세린", "살리실릭애씨드", "병풀추출물", "알란토인"]);
      const { container } = renderAt("/product/P1", "/product/:id", <Product />, fakeData({ products, concerns: ["acne", "red"] }));
      const groups = [...sec(container)!.querySelectorAll(".cov > div")].map((d) => d.textContent);
      expect(groups).toEqual(["내 고민 여드름·트러블에 쓰는 성분살리실산(살리실릭애씨드)", "내 고민 붉은기에 쓰는 성분병풀·시카(병풀추출물)", "그 밖에알란토인"]);
      // 전성분에서도 굵게 보인다
      expect(container.querySelector('.inci button[aria-label="살리실릭애씨드, 눈여겨볼 성분"]')).not.toBeNull();
    });

    it("감점 제품이어도, 고민에 쓰는 성분(글리세린·소듐하이알루로네이트)이 있으면 구역이 나온다", () => {
      const products = one(["정제수", "글리세린", "변성알코올", "소듐하이알루로네이트"]);
      const data = fakeData({ products, concerns: ["dry"], rules: new Set<RuleId>(["alc"]) });
      const { container } = renderAt("/product/P1", "/product/:id", <Product />, data);
      expect(container.querySelector(".fit .stamp")!.textContent).toBe("감점");
      expect(sec(container)!.textContent).toContain("내 고민 건조에 쓰는 성분글리세린히알루론산(소듐하이알루로네이트)");
    });

    it("고민을 안 골랐으면 전처럼 눈여겨볼 성분만, 그것도 없으면 구역이 없다", () => {
      const a = renderAt("/product/P1", "/product/:id", <Product />, fakeData({ products: one(["정제수", "살리실릭애씨드", "알란토인"]) }));
      expect(sec(a.container)!.querySelector(".cov")).toBeNull();
      expect(sec(a.container)!.textContent).toBe("눈여겨볼 성분알란토인");
      a.unmount();
      const b = renderAt("/product/P1", "/product/:id", <Product />, fakeData({ products: one(["정제수", "살리실릭애씨드"]) }));
      expect(sec(b.container)).toBeUndefined();
    });
  });

  describe("같은 종류 다른 제품", () => {
    const base = TEST_PRODUCTS.find((p) => p.id === ID)!;
    const mk = (id: string, price: number, ml: number | null, over: Partial<typeof base> = {}) =>
      ({ ...base, id, displayName: id, cat: "토너", pa: null, pct: null, fn: null, price, ml, inci: ["정제수"], ...over });

    it("절대 가격이 아니라 ml당 가격이 더 싼 것만, 싼 순서로 보이고 「더 보기」는 그 종류의 ml당 정렬 검색으로 간다", () => {
      const products = [
        mk("ME", 24000, 200), // 120원/ml
        mk("SMALL", 8900, 50), // 178원/ml: 값은 싸지만 ml당으로는 더 비싸다
        mk("BIG", 30000, 500), // 60원/ml
        mk("MID", 9900, 150), // 66원/ml
        mk("CREAM", 1000, 100, { cat: "크림" }),
      ];
      const { container, getByRole, getByTestId } = render(
        <AppDataContext.Provider value={fakeData({ products })}>
          <MemoryRouter initialEntries={["/product/ME"]}>
            <Routes>
              <Route path="/product/:id" element={<Product />} />
              <Route path="*" element={<Where />} />
            </Routes>
          </MemoryRouter>
        </AppDataContext.Provider>,
      );
      const sec = [...container.querySelectorAll(".screen > div")].find((d) => d.querySelector(".eyebrow")?.textContent?.startsWith("ml당 더 싼 토너"))!;
      expect([...sec.querySelectorAll(".row .nm")].map((n) => n.textContent)).toEqual(["BIG", "MID"]);
      expect(sec.textContent).toContain("이 제품 120원/ml");
      fireEvent.click(getByRole("button", { name: "더 보기" }));
      expect(getByTestId("where").textContent).toBe(`/search?cat=${encodeURIComponent("토너")}&sort=perMl`);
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
    const base = TEST_PRODUCTS.find((p) => p.id === ID)!;
    const withKind = (kind: string) => fakeData({ products: [{ ...base, kind }] });
    const a = renderAt(`/product/${ID}`, "/product/:id", <Product />, withKind("화장품"));
    expect(a.container.querySelector(".psub .ktag")).toBeNull();
    a.rerenderWith(withKind("기능성화장품"));
    expect(a.container.querySelector(".psub .ktag")!.textContent).toBe("기능성화장품");
  });

  it("올리브영 링크는 https 주소일 때만, rel 은 noreferrer noopener", () => {
    const base = TEST_PRODUCTS.find((p) => p.id === ID)!;
    const withUrl = (url: string) => fakeData({ products: TEST_PRODUCTS.map((p) => (p.id === ID ? { ...base, url } : p)) });
    const a = renderAt(`/product/${ID}`, "/product/:id", <Product />, withUrl("https://www.oliveyoung.co.kr/x"));
    const link = a.getByRole("link", { name: "올리브영에서 보기" });
    expect(link.getAttribute("rel")).toBe("noreferrer noopener");
    a.rerenderWith(withUrl("javascript:alert(1)"));
    expect(a.queryByRole("link", { name: "올리브영에서 보기" })).toBeNull();
    a.rerenderWith(withUrl("http://www.oliveyoung.co.kr/x"));
    expect(a.queryByRole("link", { name: "올리브영에서 보기" })).toBeNull();
  });
});
