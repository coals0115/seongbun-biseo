import { describe, expect, it, vi } from "vitest";
import { fireEvent, render } from "@testing-library/react";
import { useState } from "react";
import type { ConcernId, RuleId } from "@core/mod.ts";
import { fitOf } from "../lib/fit";
import { fakeData, renderAt } from "../screens/testkit";
import { AppDataContext } from "../state";
import { FitCard } from "./FitCard";
import { AvoidList } from "./pickers";
import { QuickProfile, resetQuickProfile } from "./QuickProfile";

const INCI = ["정제수", "변성알코올", "살리실릭애씨드", "나이아신아마이드"];

describe("FitCard", () => {
  it("결론 → 걸리는 점 → 맞는 점 → 모르는 점 순서로 그리고, 빈 구역은 그리지 않는다", () => {
    const fit = fitOf({ inci: INCI, rules: new Set<RuleId>(["alc"]), concerns: ["acne"] });
    const r = render(<FitCard fit={fit} />);
    expect(r.getByRole("heading", { level: 2 }).textContent).toBe("피하고 싶은 성분이 1개 들어 있어요");
    // 판정은 색만이 아니라 글자로도 적는다
    expect(r.container.querySelector(".fit-top .stamp")!.textContent).toBe("감점");
    expect(r.getAllByRole("heading", { level: 3 }).map((h) => h.textContent)).toEqual(["걸리는 점", "맞는 점", "모르는 점"]);
    r.getByText("내가 고른 것: 바르면 건조해지는 알코올은 싫어요");
    r.getByText("근거 있음");
    r.unmount();

    const none = render(<FitCard fit={fitOf({ inci: ["정제수"], rules: new Set<RuleId>(["frag"]), concerns: ["dry"] })} />);
    expect(none.getAllByRole("heading", { level: 3 }).map((h) => h.textContent)).toEqual(["걸리는 점"]);
    expect(none.container.querySelector(".fit-top .stamp")).toBeNull();
  });
  it("성분 이름을 누르면 onIngredient 로 그 이름을 넘긴다", () => {
    const onIngredient = vi.fn();
    const fit = fitOf({ inci: INCI, rules: new Set<RuleId>(["alc"]), concerns: ["acne"] });
    const r = render(<FitCard fit={fit} onIngredient={onIngredient} />);
    // 성분이 하나인 줄은 줄 전체가 버튼
    fireEvent.click(r.getByRole("button", { name: "변성알코올이 들어 있어요, 변성알코올 설명 보기" }));
    expect(onIngredient).toHaveBeenLastCalledWith("변성알코올");
    // 여럿이면 이름마다 버튼
    fireEvent.click(r.getAllByRole("button", { name: "나이아신아마이드 설명 보기" })[0]);
    expect(onIngredient).toHaveBeenLastCalledWith("나이아신아마이드");
  });
  it("구역마다 3줄까지 보이고 넘치면 「N개 더 보기」로 펼친다", () => {
    const fit = fitOf({ inci: ["향료", "변성알코올", "탤크", "페녹시에탄올", "메틸파라벤"], rules: new Set<RuleId>(["frag", "alc", "talc", "phenoxy", "paraben"]), concerns: [] });
    const r = render(<FitCard fit={fit} />);
    const bad = r.container.querySelector(".fit-sec")!;
    expect(bad.querySelectorAll("li")).toHaveLength(3);
    fireEvent.click(r.getByRole("button", { name: "2개 더 보기" }));
    expect(bad.querySelectorAll("li")).toHaveLength(5);
  });
  it("「이 결과를 어떻게 찾았나요」는 onHow 를 줄 때만 그린다", () => {
    const fit = fitOf({ inci: INCI, rules: new Set<RuleId>(), concerns: [] });
    const onHow = vi.fn();
    const r = render(<FitCard fit={fit} onHow={onHow} />);
    fireEvent.click(r.getByRole("button", { name: "이 결과를 어떻게 찾았나요" }));
    expect(onHow).toHaveBeenCalledTimes(1);
  });
});

/** 저장이 실제로 반영되는 가짜 데이터: 칩을 누르면 요약이 바뀌는지 본다 */
function Live({ startRules = [] as RuleId[] }) {
  const [rules, setRules] = useState(new Set<RuleId>(startRules));
  const [concerns, setConcerns] = useState<ConcernId[]>([]);
  const data = fakeData({
    rules,
    concerns,
    setRule: async (id, on) => setRules((s) => {
      const n = new Set(s);
      if (on) n.add(id);
      else n.delete(id);
      return n;
    }),
    setConcerns: async (ids) => setConcerns(ids),
  });
  return (
    <AppDataContext.Provider value={data}>
      <FitCard fit={fitOf({ inci: INCI, rules, concerns })} />
      <QuickProfile />
    </AppDataContext.Provider>
  );
}

describe("QuickProfile: 내 피부에 맞춰 보기", () => {
  it("기준도 고민도 없을 때만 보이고, 칩을 누르면 위 요약이 바로 바뀐다. 고른 뒤에도 이번 방문 동안은 남는다", async () => {
    resetQuickProfile();
    const r = render(<Live />);
    r.getByRole("heading", { name: "내 피부에 맞춰 보기" });
    expect(r.getByRole("group", { name: "내 고민" }).querySelectorAll("button")).toHaveLength(8);
    expect(r.getByRole("group", { name: "피하고 싶은 것" }).querySelectorAll("button")).toHaveLength(4);
    expect(r.getByRole("heading", { level: 2, name: /만 봤어요$/ })).toBeTruthy();
    fireEvent.click(r.getByRole("button", { name: "바르면 건조해지는 알코올은 싫어요" }));
    await r.findByRole("heading", { level: 2, name: "피하고 싶은 성분이 1개 들어 있어요" });
    // 되돌릴 수 있게 남아 있다
    r.getByRole("heading", { name: "내 피부에 맞춰 보기" });
    fireEvent.click(r.getByRole("button", { name: "바르면 건조해지는 알코올은 싫어요" }));
    await r.findByRole("heading", { level: 2, name: /만 봤어요$/ });
  });
  it("여드름·트러블을 고르면 같이 켠 기준을 알린다", async () => {
    resetQuickProfile();
    const r = render(<Live />);
    fireEvent.click(r.getByRole("button", { name: "여드름·트러블" }));
    await r.findByText("모공 막는 성분 감점도 같이 켰어요. 내 피부에서 끌 수 있어요.");
  });
  it("붉은기나 민감·자극을 고르면 향 피하기를 같이 켜고, 켰다고 알린다", async () => {
    resetQuickProfile();
    const r = render(<Live />);
    fireEvent.click(r.getByRole("button", { name: "붉은기" }));
    await r.findByText("향료·착향제·에센셜오일 제외도 같이 켰어요. 내 피부에서 끌 수 있어요.");
    expect(r.getByRole("button", { name: "향이 들어간 건 피하고 싶어요" })).toHaveAttribute("aria-pressed", "true");
  });
  it("이미 기준이 있는 사람에게는 보이지 않는다", () => {
    resetQuickProfile();
    const r = render(<Live startRules={["frag"]} />);
    expect(r.queryByRole("heading", { name: "내 피부에 맞춰 보기" })).toBeNull();
  });
});

describe("AvoidList", () => {
  it("rows: 한 줄이 누르는 칸 하나고, 누르는 즉시 저장한다. 여드름·트러블이 켜 둔 기준은 이유를 적는다", () => {
    const setRule = vi.fn(async () => {});
    const r = renderAt("/", "/", <AvoidList variant="rows" />, fakeData({ setRule, rules: new Set<RuleId>(["come"]), concerns: ["acne"] }));
    const rows = r.getByRole("group", { name: "피하고 싶은 것" }).querySelectorAll("button.tap");
    expect(rows).toHaveLength(4);
    const come = r.getByRole("button", { name: /트러블이 덜 나게 고르고 싶어요/ });
    expect(come).toHaveAttribute("aria-pressed", "true");
    expect(come.textContent).toContain("여드름·트러블을 골라서 켜 뒀어요");
    fireEvent.click(r.getByRole("button", { name: "향이 들어간 건 피하고 싶어요" }));
    expect(setRule).toHaveBeenCalledWith("frag", true);
  });
  it("rows: 붉은기·민감이 켜 둔 향 피하기는 그 고민 이름으로 이유를 적는다", () => {
    const r = renderAt("/", "/", <AvoidList variant="rows" />, fakeData({ rules: new Set<RuleId>(["frag"]), concerns: ["sens", "red"] }));
    const frag = r.getByRole("button", { name: /향이 들어간 건 피하고 싶어요/ });
    expect(frag.textContent).toContain("민감·자극·붉은기를 골라서 켜 뒀어요");
  });
  it("저장에 실패하면 다시 눌러 달라고 알린다", async () => {
    const setRule = vi.fn(async () => {
      throw new Error("x");
    });
    const r = renderAt("/", "/", <AvoidList variant="chips" />, fakeData({ setRule }));
    fireEvent.click(r.getByRole("button", { name: "파우더류가 답답해요" }));
    await r.findByText("저장하지 못했어요. 다시 눌러 주세요.");
  });
});
