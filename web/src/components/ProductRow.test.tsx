import { describe, expect, it, vi } from "vitest";
import { fireEvent } from "@testing-library/react";
import type { Product, RuleId } from "@core/mod.ts";
import { fakeData, renderAt } from "../screens/testkit";
import { ProductList, ProductRow } from "./ProductRow";

const mk = (over: Partial<Product>): Product => ({
  id: "P1",
  name: "",
  displayName: "시험 토너 200ml",
  brand: "시험",
  price: 13500,
  ml: 200,
  cat: "토너",
  kind: "화장품",
  fnAny: false,
  fn: null,
  pa: null,
  pct: null,
  inci: ["정제수"],
  tags: [],
  url: "",
  ...over,
});
const PLAIN = mk({ id: "PLAIN" });
const ACNE = mk({ id: "ACNE", displayName: "시험 바하 토너", inci: ["정제수", "글리세린", "살리실릭애씨드", "나이아신아마이드"] });
const CUT = mk({ id: "CUT", displayName: "시험 알코올 토너", inci: ["정제수", "변성알코올", "탤크", "살리실릭애씨드"] });
const OUT = mk({ id: "OUT", displayName: "시험 향 토너", inci: ["정제수", "향료"] });
// 글리세린은 거의 모든 제품에 든 성분으로 만든다
const ALL = [PLAIN, ACNE, CUT, OUT, ...[1, 2, 3].map((i) => mk({ id: `G${i}`, inci: ["정제수", "글리세린"] }))];
const RULES = new Set<RuleId>(["frag", "alc", "talc"]);
const row = (p: Product, over = {}, props = {}) =>
  renderAt("/", "/", <ProductRow p={p} {...props} />, fakeData({ products: ALL, rules: RULES, concerns: ["acne", "dry"], ...over }));

describe("ProductRow: 제외된 줄", () => {
  it("제외된 제품 줄에는 맞는 점 체크를 붙이지 않는다(「✓ 민감 성분」과 「제외」가 한 줄에 같이 서지 않게)", () => {
    const fragSens = mk({ id: "FS", displayName: "시험 향 진정 토너", inci: ["정제수", "판테놀", "세라마이드엔피", "레몬머틀잎오일"] });
    const r = row(fragSens, { concerns: ["sens"] });
    expect(r.container.querySelector(".fact.good")).toBeNull();
    expect(r.container.querySelector(".fact.out")!.textContent).toContain("레몬머틀잎오일");
    // 같은 제품도 향 피하기를 끄면 맞는 점을 적는다
    r.unmount();
    const off = row(fragSens, { concerns: ["sens"], rules: new Set<RuleId>() });
    expect(off.container.querySelector(".fact.good")!.textContent).toMatch(/민감 성분 2/);
  });
  it("focus: 성분으로 묶은 칸에서는 그 성분을 맞는 점 줄에 짚는다", () => {
    const r = row(ACNE, { concerns: ["acne"] }, { focus: "나이아신아마이드" });
    expect(r.container.querySelector(".fact.good")!.textContent).toContain("· 나이아신아마이드");
  });
});

describe("ProductRow: 줄마다 다른 것만 쓴다", () => {
  it("통과한 줄에는 판정 배지가 없고, 맞는 점도 없으면 브랜드·종류를 적는다", () => {
    const r = row(PLAIN);
    expect(r.container.querySelector(".stamp")).toBeNull();
    expect(r.container.querySelector(".row")).not.toHaveClass("dim");
    expect(r.container.querySelector(".facts")!.textContent).toBe("시험 · 토너");
    expect(r.container.textContent).not.toMatch(/통과|내 기준을 정하면/);
    // 가격 아래에는 ml당 가격만(용량은 이름에 있다)
    expect(r.container.querySelector(".pr")!.textContent).toBe("13,500원68원/ml");
  });
  it("내 고민 성분이 들었으면 고민 짧은 이름·가짓수와, 제품 전체에서 드문 성분 이름 하나를 적는다", () => {
    const r = row(ACNE);
    // 여드름: 살리실릭애씨드·나이아신아마이드, 건조: 글리세린. 많이 맞은 고민이 앞
    expect(r.container.querySelector(".fact.good")!.textContent).toBe("여드름·건조 성분 3 · 나이아신아마이드");
    expect(r.container.querySelector(".stamp")).toBeNull();
  });
  it("감점 줄: 배지와 걸린 성분, 고민 성분도 같이", () => {
    const r = row(CUT);
    expect(r.container.querySelector(".fact.cut")!.textContent).toBe("감점변성알코올 외 1개");
    expect(r.container.querySelector(".fact.good")!.textContent).toBe("여드름 성분 1 · 살리실릭애씨드");
    expect(r.container.querySelector(".row")).not.toHaveClass("dim");
  });
  it("제외 줄은 흐리다", () => {
    const r = row(OUT);
    expect(r.container.querySelector(".row")).toHaveClass("dim");
    expect(r.container.querySelector(".fact.out")!.textContent).toBe("제외향료");
  });
  it("aria-label 에 이름, 가격, 맞는 점, 걸리는 점이 들어간다", () => {
    expect(row(CUT).getByRole("button")).toHaveAttribute(
      "aria-label",
      "시험 알코올 토너, 13,500원, 68원/ml, 여드름 성분 1, 살리실릭애씨드, 감점, 변성알코올 외 1개",
    );
  });
  it("걸리는 점이 없으면 「걸리는 성분 없음」을 읽는다(기준을 골랐을 때만)", () => {
    const on = row(PLAIN);
    expect(on.getByRole("button").getAttribute("aria-label")).toBe("시험 토너 200ml, 13,500원, 68원/ml, 걸리는 성분 없음");
    on.unmount();
    expect(row(PLAIN, { rules: new Set<RuleId>() }).getByRole("button").getAttribute("aria-label")).toBe("시험 토너 200ml, 13,500원, 68원/ml");
  });
  it("concerns 를 주면 저장한 내 고민 대신 그 고민으로 센다", () => {
    const r = row(ACNE, { concerns: [] }, { concerns: ["dry"] });
    expect(r.container.querySelector(".fact.good")!.textContent).toBe("건조 성분 1 · 글리세린");
    expect(row(ACNE, { concerns: [] }).container.querySelector(".fact.good")).toBeNull();
  });
  it("amountOf 를 주면 그 성분의 함량과 전성분 자리를 적는다", () => {
    const r = row(ACNE, { concerns: [] }, { amountOf: ["살리실릭애씨드"] });
    expect(r.container.querySelector(".facts")!.textContent).toBe("함량 모름 · 전성분 3번째");
  });
  it("화장품이 아닌 종류는 표시한다", () => {
    const r = row(mk({ id: "Q", kind: "의약외품" }));
    expect(r.container.querySelector(".ktag")!.textContent).toBe("의약외품");
  });
  it("줄을 누르면 최근 본 제품에 넣는다. action 은 줄 버튼 밖에 놓인다", () => {
    const markRecent = vi.fn();
    const add = vi.fn();
    const r = row(PLAIN, { markRecent }, { action: <button type="button" onClick={add}>담기</button> });
    fireEvent.click(r.getByRole("button", { name: "담기" }));
    expect(add).toHaveBeenCalledTimes(1);
    expect(markRecent).not.toHaveBeenCalled();
    expect(r.getByRole("button", { name: "담기" }).closest(".row")).toBeNull();
    fireEvent.click(r.getByRole("button", { name: /^시험 토너 200ml/ }));
    expect(markRecent).toHaveBeenCalledWith("PLAIN");
  });
});

describe("ProductList", () => {
  it("label 을 목록 이름으로 달고 줄마다 action 을 붙인다", () => {
    const r = renderAt(
      "/",
      "/",
      <ProductList products={[PLAIN, OUT]} label="최근 본 제품" action={(p) => <button type="button">{p.id} 담기</button>} />,
      fakeData({ products: ALL, rules: RULES }),
    );
    const list = r.container.querySelector('.list[aria-label="최근 본 제품"]')!;
    expect(list.querySelectorAll(".row")).toHaveLength(2);
    r.getByRole("button", { name: "OUT 담기" });
  });
});
