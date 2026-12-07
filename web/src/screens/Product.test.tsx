import { describe, expect, it } from "vitest";
import type { RuleId } from "@core/mod.ts";
import Product from "./Product";
import { ALL_RULES, fakeData, renderAt, TEST_PRODUCTS } from "./testkit";

// 라벤더오일·리날룰(착향제)이 든 제품. 향료 규칙은 둘 다 잡는다
const ID = "A000000246297";

describe("제품 화면", () => {
  it("향료 규칙을 켜면 「제외」 칩과 「리날룰」, 기준이 없으면 통과라고 하지 않는다", () => {
    const on = fakeData({ rules: new Set<RuleId>(["frag"]) });
    const { container, rerenderWith } = renderAt(`/product/${ID}`, "/product/:id", <Product />, on);
    const verdict = () => container.querySelector(".verdict")!;
    expect(verdict().querySelector(".stamp")!.textContent).toBe("제외");
    const who = [...verdict().querySelectorAll(".reason .who")].map((e) => e.textContent);
    expect(who).toContain("리날룰");

    rerenderWith(fakeData({ rules: new Set<RuleId>() }));
    // 기준이 하나도 없으면 「통과」라고 하지 않고 기준을 정하라고 안내한다
    expect(verdict().querySelector(".stamp")).toBeNull();
    expect(verdict().textContent).toContain("아직 내 기준이 없어요");
    expect(verdict().querySelector(".reason")).toBeNull();

    // 다른 기준만 켰으면 「통과」
    rerenderWith(fakeData({ rules: new Set<RuleId>(["talc"]) }));
    expect(verdict().querySelector(".stamp")!.textContent).toBe("통과");
  });

  it("제품이 내세우는 말과 담기 버튼이 있다", () => {
    const { getByText, getByRole } = renderAt(`/product/${ID}`, "/product/:id", <Product />, fakeData());
    getByText("제품이 내세우는 말");
    getByText("저자극기미크림");
    getByRole("button", { name: "내 화장대에 담기" });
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
