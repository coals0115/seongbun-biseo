import { describe, expect, it, vi } from "vitest";
import { act, fireEvent, render, screen } from "@testing-library/react";
import { Sheet, Toast } from "./layout";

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

describe("Sheet 와 브라우저 뒤로 가기", () => {
  it("열 때 방문 기록에 한 칸을 넣고, 뒤로 가기(popstate)가 오면 닫는다", () => {
    const onClose = vi.fn();
    const before = window.history.length;
    render(
      <div className="phone">
        <Sheet title="뒤로" onClose={onClose}>내용</Sheet>
      </div>,
    );
    expect(window.history.length).toBe(before + 1);
    expect((window.history.state as { sheet?: string }).sheet).toMatch(/^sheet-/);
    // 뒤로 가기: 맨 위 칸이 더는 이 시트의 칸이 아니다
    window.history.replaceState(null, "");
    act(() => {
      window.dispatchEvent(new PopStateEvent("popstate"));
    });
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it("닫기 버튼으로 닫으면 넣어 둔 칸을 되돌린다(history.back)", () => {
    vi.useFakeTimers();
    const back = vi.spyOn(window.history, "back").mockImplementation(() => {});
    try {
      const r = render(
        <div className="phone">
          <Sheet title="닫기" onClose={() => {}}>내용</Sheet>
        </div>,
      );
      r.unmount();
      vi.runAllTimers();
      expect(back).toHaveBeenCalledTimes(1);
    } finally {
      back.mockRestore();
      vi.useRealTimers();
    }
  });

  it("시트를 연 버튼이 사라졌으면 닫을 때 초점을 화면 본문으로 보낸다", () => {
    function Page({ open }: { open: boolean }) {
      return (
        <div className="phone">
          <main>{open ? <button type="button">여는 버튼</button> : <p>바뀐 화면</p>}</main>
          {open ? <Sheet title="초점" onClose={() => {}}>내용</Sheet> : null}
        </div>
      );
    }
    const r = render(<Page open={false} />);
    r.rerender(<Page open />);
    r.rerender(<Page open={false} />);
    expect(document.activeElement).toBe(r.container.querySelector("main"));
  });
});

describe("Toast", () => {
  it("되돌리기 알림은 8초 뒤 사라지고, 초점이 안에 있으면 사라지지 않는다", () => {
    vi.useFakeTimers();
    try {
      const onDone = vi.fn();
      render(
        <div className="phone">
          <Toast msg="뺐어요" undo={() => {}} onDone={onDone} />
        </div>,
      );
      act(() => void vi.advanceTimersByTime(7000));
      expect(onDone).not.toHaveBeenCalled();
      const btn = screen.getByRole("button", { name: "되돌리기" });
      act(() => btn.focus());
      act(() => void vi.advanceTimersByTime(20000));
      expect(onDone).not.toHaveBeenCalled();
      fireEvent.blur(btn);
      act(() => void vi.advanceTimersByTime(8000));
      expect(onDone).toHaveBeenCalledTimes(1);
    } finally {
      vi.useRealTimers();
    }
  });
});
