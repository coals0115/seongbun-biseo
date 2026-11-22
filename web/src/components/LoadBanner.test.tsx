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

  it("못 읽으면 이유와 「다시 시도」를 보이고, 누르면 retry 를 부른다", async () => {
    const retry = vi.fn(async () => {});
    const { getByRole } = render(
      <AppDataContext.Provider value={fakeData({ loadError: "profiles 읽기 실패: down", retry })}>
        <LoadBanner />
      </AppDataContext.Provider>,
    );
    const alert = getByRole("alert");
    expect(alert.textContent).toContain("불러오지 못했어요");
    expect(alert.textContent).toContain("profiles 읽기 실패: down");
    await act(async () => {
      fireEvent.click(getByRole("button", { name: "다시 시도" }));
    });
    expect(retry).toHaveBeenCalledTimes(1);
  });
});
