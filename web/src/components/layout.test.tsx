import { describe, expect, it } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { Sheet } from "./layout";

function renderSheet() {
  return render(
    <div className="phone">
      <button type="button">바깥</button>
      <Sheet title="시험" onClose={() => {}} footer={<button type="button">끝 버튼</button>}>
        <button type="button">가운데</button>
      </Sheet>
    </div>,
  );
}

describe("Sheet", () => {
  it("aria-modal 대화상자이고 닫기 버튼에 먼저 초점이 간다", () => {
    renderSheet();
    const d = screen.getByRole("dialog", { name: "시험" });
    expect(d).toHaveAttribute("aria-modal", "true");
    expect(document.activeElement).toBe(screen.getByRole("button", { name: "닫기" }));
  });

  it("Tab 은 시트 안에서만 돈다", () => {
    renderSheet();
    const d = screen.getByRole("dialog", { name: "시험" });
    const first = screen.getByRole("button", { name: "닫기" });
    const last = screen.getByRole("button", { name: "끝 버튼" });
    last.focus();
    fireEvent.keyDown(d, { key: "Tab" });
    expect(document.activeElement).toBe(first);
    first.focus();
    fireEvent.keyDown(d, { key: "Tab", shiftKey: true });
    expect(document.activeElement).toBe(last);
  });
});
