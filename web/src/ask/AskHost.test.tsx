import { describe, expect, it, vi } from "vitest";
import { act, fireEvent, render, screen } from "@testing-library/react";
import type { AskSheetProps } from "./AskSheet";
import { ASK_LOAD_FAIL, AskHost } from "./AskHost";

const Fake = ({ initialText }: AskSheetProps) => <div role="dialog" aria-label="물어보기">{initialText}</div>;

describe("AskHost", () => {
  it("물어보기 묶음을 못 읽으면 시트를 닫고 안내, 「다시 시도」는 다시 읽어 연다", async () => {
    const spy = vi.spyOn(console, "error").mockImplementation(() => {});
    const load = vi.fn()
      .mockRejectedValueOnce(new Error("chunk load failed"))
      .mockResolvedValue({ AskSheet: Fake });
    const onClose = vi.fn();
    const onRetry = vi.fn();
    const props = { context: {}, onClose, onRetry, load };
    const r = render(<AskHost {...props} request={{ key: 1, text: "질문" }} />);
    expect(await screen.findByText(ASK_LOAD_FAIL)).toBeInTheDocument();
    expect(onClose).toHaveBeenCalled();
    r.rerender(<AskHost {...props} request={null} />);
    expect(screen.getByRole("alert").textContent).toContain(ASK_LOAD_FAIL);
    fireEvent.click(screen.getByRole("button", { name: "다시 시도" }));
    expect(onRetry).toHaveBeenCalledWith(expect.objectContaining({ text: "질문" }));
    await act(async () => {
      r.rerender(<AskHost {...props} request={{ key: 2, text: "질문" }} />);
    });
    expect(await screen.findByRole("dialog", { name: "물어보기" })).toHaveTextContent("질문");
    expect(screen.queryByText(ASK_LOAD_FAIL)).toBeNull();
    expect(load).toHaveBeenCalledTimes(2);
    spy.mockRestore();
  });
});
