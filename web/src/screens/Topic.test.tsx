import { describe, expect, it } from "vitest";
import Topic from "./Topic";
import { ALL_RULES, fakeData, renderAt } from "./testkit";

describe("성분 화면 /topic/nia", () => {
  it("함량 확인 칸 첫 제품이 더마팩토리, 함량 옆 *, 함량 모름 칸에는 ml당 가격이 없다", () => {
    const { container, getByText } = renderAt("/topic/nia", "/topic/:id", <Topic />, fakeData({ rules: new Set(ALL_RULES) }));
    getByText("나이아신아마이드", { selector: "h2" });
    getByText("어디에 근거가 있나요");

    const known = container.querySelector('[aria-label="함량 확인됨"]')!;
    expect(known).not.toBeNull();
    const first = known.querySelector(".row")!;
    expect(first.querySelector(".nm")!.textContent).toMatch(/^더마팩토리/);
    const why = first.querySelector(".meta > span:last-child")!.textContent!;
    expect(why).toMatch(/^20%\* · 190원\/ml$/);
    // 범위 밖 * 설명이 목록 아래에 있다
    getByText(/\* 표시는 이 함량으로 시험한 연구가 없다는 뜻이에요/);

    const unknown = container.querySelector('[aria-label="함량 모름"]')!;
    expect(unknown).not.toBeNull();
    const rows = [...unknown.querySelectorAll(".row")];
    expect(rows.length).toBeGreaterThan(0);
    for (const r of rows) {
      const meta = r.querySelector(".meta")!.textContent!;
      expect(meta).toContain("함량 모름");
      expect(meta).not.toMatch(/\d|원\/ml|NaN/);
    }
    // 함량 모름 설명은 실제로 읽은 제품 수로 말한다(예시 숫자 없음)
    expect(container.textContent).not.toContain("160개 중 17%");
    getByText(new RegExp(`이 ${"[^ ]+"} 세럼 \\d+개 중 ${rows.length}개예요`));
  });

  it("「내 기준 통과만」·「근거 범위 안만」 토글이 있다", () => {
    const { getByRole } = renderAt("/topic/nia", "/topic/:id", <Topic />, fakeData({ rules: new Set(["frag"]) as never }));
    expect(getByRole("button", { name: "내 기준 통과만" })).toHaveAttribute("aria-pressed", "true");
    expect(getByRole("button", { name: "근거 범위 안만" })).toHaveAttribute("aria-pressed", "false");
  });
});
