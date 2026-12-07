import { describe, expect, it, vi } from "vitest";
import { act, fireEvent, render } from "@testing-library/react";
import { AppDataContext } from "../state";
import { fakeData } from "../screens/testkit";
import { LoadBanner } from "./LoadBanner";

describe("LoadBanner", () => {
  it("못 읽은 것이 없으면 아무것도 그리지 않는다", () => {
    const { container } = render(
      <AppDataContext.Provider value={fakeData()}>
        <LoadBanner />
      </AppDataContext.Provider>,
    );
    expect(container.innerHTML).toBe("");
  });

  it("못 읽으면 사용자 문장과 「다시 시도」를 보이고(내부 오류 글은 콘솔에만), 누르면 retry 를 부른다", async () => {
    const retry = vi.fn(async () => {});
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    const { getByRole } = render(
      <AppDataContext.Provider value={fakeData({ loadError: "profiles 읽기 실패: down", retry })}>
        <LoadBanner />
      </AppDataContext.Provider>,
    );
    const alert = getByRole("alert");
    expect(alert.textContent).toContain("불러오지 못했어요");
    expect(alert.textContent).not.toContain("profiles 읽기 실패");
    expect(log).toHaveBeenCalledWith(expect.any(String), "profiles 읽기 실패: down");
    log.mockRestore();
    await act(async () => {
      fireEvent.click(getByRole("button", { name: "다시 시도" }));
    });
    expect(retry).toHaveBeenCalledTimes(1);
  });
});
