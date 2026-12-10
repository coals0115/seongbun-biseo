import { beforeEach, describe, expect, it, vi } from "vitest";
import Ops from "./Ops";
import { fakeData, renderAt } from "./testkit";

const rpc = vi.hoisted(() => vi.fn());
vi.mock("../lib/supabase", () => ({ supabase: { rpc }, supabaseUrl: "http://localhost" }));

const DAY = { date: "2026-12-10", requests: 4, errors: 0, limited: 0, ms_p50: 900, ms_p95: 2000, input_tokens: 1000, output_tokens: 200, calls: 10, cache_hits: 0, cost_usd: 0.001 };
const SUMMARY = {
  days: [DAY, { ...DAY, date: "2026-12-11", requests: 8, errors: 1, limited: 2, ms_p50: 1234, ms_p95: 5600, input_tokens: 3000, output_tokens: 800, calls: 30, cache_hits: 10, cost_usd: 0.006 }],
  total: { requests: 12, errors: 1, limited: 2, input_tokens: 4000, output_tokens: 1000, calls: 40, cache_hits: 10, cost_usd: 0.007 },
  purposes: [{ purpose: "ground", tokens: 3750, calls: 20 }, { purpose: "route", tokens: 1250, calls: 20 }],
  tools: [{ name: "search_products", calls: 7, errors: 1, ms_p50: 320 }],
  recent_errors: [{ at: "2026-12-11T05:03:00Z", route: "agent", status: "error" }],
};
const EMPTY = {
  days: [],
  total: { requests: 0, errors: 0, limited: 0, input_tokens: 0, output_tokens: 0, calls: 0, cache_hits: 0, cost_usd: 0 },
  purposes: [],
  tools: [],
  recent_errors: [],
};

const show = (over = {}) => renderAt("/ops", "/ops", <Ops />, fakeData(over));
const DENIED = "볼 수 없는 화면이에요";

// 중괄호를 빼면 mock 이 반환돼 vitest 가 정리 함수로 한 번 더 부른다
beforeEach(() => {
  rpc.mockReset();
});

describe("운영 현황 /ops", () => {
  it("운영자: 최근 7일 합계·날짜 막대·목적별 토큰·도구·최근 오류를 보여 준다", async () => {
    rpc.mockResolvedValue({ data: SUMMARY, error: null });
    const r = show();
    await r.findByText("최근 7일");
    expect(rpc).toHaveBeenCalledWith("ops_summary", { days: 7 });
    const stat = (name: string) => r.getByText(name, { selector: "dt" }).nextElementSibling!.textContent;
    expect(stat("요청")).toBe("12");
    expect(stat("오류")).toBe("1");
    expect(stat("한도 거절")).toBe("2");
    expect(stat("입력 토큰")).toBe("4,000");
    expect(stat("출력 토큰")).toBe("1,000");
    expect(stat("캐시 적중률")).toBe("25%");
    // 응답 시간은 합계가 없어서 요청이 있는 마지막 날의 값
    expect(stat("응답 시간 중앙값")).toBe("1.2초");
    expect(stat("느린 5% 기준")).toBe("5.6초");
    expect(stat("기간 합계")).toBe("$0.0070");
    // 일평균 × 30
    expect(stat("30일 예상")).toBe("$0.03");
    r.getByText("NVIDIA 무료 모델이라 실제 요금은 0원. 상용 API였다면의 가정", { exact: false });
    r.getByText("1달러 = 1,400원", { exact: false });
    const bars = r.getByRole("list", { name: "날짜별 요청" }).querySelectorAll<HTMLElement>(".ops-track i");
    expect([...bars].map((b) => b.style.width)).toEqual(["50%", "100%"]);
    expect(r.getByRole("list", { name: "날짜별 토큰" }).textContent).toContain("3,800");
    expect(r.getByRole("list", { name: "목적별 토큰" }).textContent).toContain("ground");
    expect(r.getByRole("list", { name: "도구별 호출" }).textContent).toContain("search_products");
    expect(r.getByRole("list", { name: "최근 오류" }).textContent).toContain("12월 11일 14:03");
  });

  it("비운영자(42501): 볼 수 없는 화면이에요 만 보인다", async () => {
    rpc.mockResolvedValue({ data: null, error: { code: "42501", message: "not admin" } });
    const r = show();
    await r.findByText(DENIED);
    expect(r.queryByText("최근 7일")).toBeNull();
  });

  it.each([
    ["함수가 아직 없음", () => rpc.mockResolvedValue({ data: null, error: { code: "PGRST202", message: "no function" } })],
    ["연결 실패(throw)", () => rpc.mockRejectedValue(new Error("network"))],
    ["모양이 다른 응답", () => rpc.mockResolvedValue({ data: "ok", error: null })],
  ])("%s 이어도 같은 화면이다", async (_, arrange) => {
    arrange();
    const r = show();
    await r.findByText(DENIED);
  });

  it("데이터 0건: 아직 기록이 없다고 알린다", async () => {
    rpc.mockResolvedValue({ data: EMPTY, error: null });
    const r = show();
    await r.findByText("아직 기록이 없어요");
    expect(r.queryByRole("list")).toBeNull();
  });

  it("빠진 칸은 0·빈 목록으로 본다. 토큰이 있는데 비용이 0이면 「가격 미확인」", async () => {
    rpc.mockResolvedValue({ data: { total: { requests: 1, input_tokens: 10 } }, error: null });
    const r = show();
    await r.findByText("최근 7일");
    expect(r.getAllByText("가격 미확인").length).toBe(2);
    expect(r.getByText("캐시 적중률", { selector: "dt" }).nextElementSibling!.textContent).toBe("-");
  });

  it("세션이 준비되기 전에는 부르지 않고 기다린다", () => {
    const r = show({ sessionReady: false });
    r.getByText("불러오는 중이에요");
    expect(rpc).not.toHaveBeenCalled();
  });

  it("로그인에 실패하면 볼 수 없는 화면", async () => {
    const r = show({ sessionReady: false, loadError: "network" });
    await r.findByText(DENIED);
  });
});
