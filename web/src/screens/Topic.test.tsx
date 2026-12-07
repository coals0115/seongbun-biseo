import { describe, expect, it } from "vitest";
import Topic from "./Topic";
import { ALL_RULES, fakeData, renderAt, TEST_PRODUCTS } from "./testkit";

describe("성분 화면 /topic/nia", () => {
  it("함량 확인 칸 첫 제품이 더마팩토리, 함량 옆 *, 함량 모름 칸에는 ml당 가격이 없다", () => {
    const { container, getByText } = renderAt("/topic/nia", "/topic/:id", <Topic />, fakeData({ rules: new Set(ALL_RULES) }));
    getByText("나이아신아마이드", { selector: "h2" });
    getByText("어디에 근거가 있나요");

    const known = container.querySelector('[aria-label="함량 확인됨"]')!;
    expect(known).not.toBeNull();
    const first = known.querySelector(".row")!;
    expect(first.querySelector(".nm")!.textContent).toMatch(/^더마팩토리/);
    const why = first.querySelector(".fact:last-child > span:last-child")!.textContent!;
    expect(why).toMatch(/^20%\* · 190원\/ml$/);
    // 범위 밖 * 설명이 목록 아래에 있다
    getByText(/\* 표시는 이 함량으로 시험한 연구가 없다는 뜻이에요/);

    const unknown = container.querySelector('[aria-label="함량 모름"]')!;
    expect(unknown).not.toBeNull();
    const rows = [...unknown.querySelectorAll(".row")];
    expect(rows.length).toBeGreaterThan(0);
    for (const r of rows) {
      const meta = r.querySelector(".facts")!.textContent!;
      expect(meta).toContain("함량 모름");
      expect(meta).not.toMatch(/\d|원\/ml|NaN/);
    }
    // 함량 모름 설명은 실제로 읽은 제품 수로 말한다(예시 숫자 없음)
    expect(container.textContent).not.toContain("160개 중 17%");
    getByText(new RegExp(`이 ${"[^ ]+"} 세럼 \\d+개 중 ${rows.length}개예요`));
  });

  it("어려운 낱말(병변·위약·코크란 고찰·대조군)은 화면에서 처음 나올 때만 쉬운 말을 붙인다", () => {
    const { container } = renderAt("/topic/bha", "/topic/:id", <Topic />, fakeData());
    const text = container.textContent!;
    for (const easy of ["병변(피부에 이상이 생긴 자리)", "위약(성분 없는 가짜 약) 대조", "코크란 고찰(여러 연구를 모아 평가한 국제 검토)은", "대조군(비교하려고 그 성분을 안 쓴 사람들)이"]) {
      expect(text.split(easy).length - 1).toBe(1);
    }
    // 문장의 사실 내용(숫자·출처)은 그대로다
    expect(text).toContain("연구 3건에서 여드름 병변 수를 줄였어요");
    expect(text).toContain("피지가 23.65% 줄었지만");
  });

  it("가성비 비교가 없는 주제의 제품 목록은 줄마다 함량을 아는지 적는다", () => {
    const products = [{ ...TEST_PRODUCTS[0], id: "S1", pa: null, pct: null, fn: null, inci: ["정제수", "살리실릭애씨드"] }];
    const { container } = renderAt("/topic/bha", "/topic/:id", <Topic />, fakeData({ products }));
    expect(container.querySelector(".row .fact > span:last-child")!.textContent).toBe("함량 모름 · 전성분 2번째");
  });

  it("「통과만 보기」·「연구된 함량만 보기」 토글이 있다", () => {
    const { getByRole } = renderAt("/topic/nia", "/topic/:id", <Topic />, fakeData({ rules: new Set(["frag"]) as never }));
    expect(getByRole("button", { name: "통과만 보기" })).toHaveAttribute("aria-pressed", "true");
    expect(getByRole("button", { name: "연구된 함량만 보기" })).toHaveAttribute("aria-pressed", "false");
  });
});
