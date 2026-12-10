import { describe, expect, it } from "vitest";
import { act, fireEvent, render, within } from "@testing-library/react";
import { useState } from "react";
import { MemoryRouter, Route, Routes, useLocation, useNavigate } from "react-router-dom";
import { AVOID, type ConcernId, type RuleId } from "@core/mod.ts";
import { AppDataContext, type AppData } from "../state";
import Start from "./Start";
import { fakeData } from "./testkit";

function Where() {
  const l = useLocation();
  const navigate = useNavigate();
  return (
    <>
      <p data-testid="where">{l.pathname + decodeURIComponent(l.search)}</p>
      <button type="button" onClick={() => navigate(-1)}>브라우저 뒤로</button>
    </>
  );
}

function start(over: Partial<AppData> = {}) {
  const saved: [RuleId, boolean][] = [];
  function Store() {
    const [rules, setR] = useState<Set<RuleId>>(new Set(over.rules ?? []));
    const data = fakeData({
      ...over,
      rules,
      setRule: over.setRule ?? (async (id, on) => {
        saved.push([id, on]);
        setR((r) => {
          const n = new Set(r);
          if (on) n.add(id);
          else n.delete(id);
          return n;
        });
      }),
    });
    return (
      <AppDataContext.Provider value={data}>
        {/* 홈에서 「다음」을 눌러 들어온 것처럼 방문 기록에 홈을 먼저 둔다 */}
        <MemoryRouter initialEntries={["/", "/start"]} initialIndex={1}>
          <Routes>
            <Route path="/start" element={<Start />} />
            <Route path="*" element={<Where />} />
          </Routes>
        </MemoryRouter>
      </AppDataContext.Provider>
    );
  }
  return { ...render(<Store />), saved };
}
const press = async (el: HTMLElement) => {
  await act(async () => {
    fireEvent.click(el);
  });
};
const where = (r: ReturnType<typeof start>) => r.getByTestId("where").textContent;

describe("첫 진입 /start", () => {
  it("제목과 설명, 내 말투 문구 4개가 보인다", () => {
    const r = start({ concerns: ["dry"] });
    r.getByRole("heading", { level: 1, name: "피하고 싶은 게 있나요" });
    r.getByText("성분 이름을 몰라도 괜찮아요. 고른 대로 제품을 걸러 줘요.");
    const rows = within(r.getByRole("group", { name: "피하고 싶은 것" })).getAllByRole("button");
    expect(rows.map((b) => b.textContent)).toEqual(AVOID.map((a) => a.text));
    for (const b of rows) expect(b).toHaveAttribute("aria-pressed", "false");
  });

  it("줄을 누르면 바로 저장하고 켜진 것으로 보인다. 다시 누르면 끈다", async () => {
    const r = start({ concerns: ["dry"] });
    const row = () => r.getByRole("button", { name: AVOID[0].text });
    await press(row());
    expect(r.saved).toEqual([[AVOID[0].rule, true]]);
    expect(row()).toHaveAttribute("aria-pressed", "true");
    await press(row());
    expect(r.saved).toEqual([[AVOID[0].rule, true], [AVOID[0].rule, false]]);
  });

  it("여드름·트러블을 골랐으면 「트러블이 덜 나게…」가 켜져 있고 이유를 적는다", () => {
    const r = start({ concerns: ["acne"], rules: new Set<RuleId>(["come"]) });
    const row = r.getByRole("button", { name: /트러블이 덜 나게 고르고 싶어요/ });
    expect(row).toHaveAttribute("aria-pressed", "true");
    expect(row.textContent).toContain("여드름·트러블을 골라서 켜 뒀어요");
  });

  it("저장하지 못하면 다시 눌러 달라고 알린다", async () => {
    const r = start({ concerns: ["dry"], setRule: async () => Promise.reject(new Error("x")) });
    await press(r.getByRole("button", { name: AVOID[0].text }));
    r.getByText("저장하지 못했어요. 다시 눌러 주세요.");
  });

  it("고민이 1개면 「맞는 제품 보기」가 그 고민 화면으로 간다", async () => {
    const r = start({ concerns: ["dry"] });
    await press(r.getByRole("button", { name: "맞는 제품 보기" }));
    expect(where(r)).toBe("/concern/dry");
  });

  it("고민이 2개 이상이면 고민별 제품 화면(/concern)으로 간다", async () => {
    const r = start({ concerns: ["acne", "dry"] });
    await press(r.getByRole("button", { name: "맞는 제품 보기" }));
    expect(where(r)).toBe("/concern");
  });

  it("넘어갈 때 방문 기록을 바꿔 써서, 뒤로 가도 이 화면으로 돌아오지 않는다", async () => {
    const r = start({ concerns: ["dry"] });
    await press(r.getByRole("button", { name: "맞는 제품 보기" }));
    await press(r.getByRole("button", { name: "브라우저 뒤로" }));
    expect(where(r)).toBe("/");
    expect(r.queryByRole("heading", { name: "피하고 싶은 게 있나요" })).toBeNull();
  });

  it.each<[string, ConcernId[], string]>([
    ["건너뛰기", ["red"], "/concern/red"],
    ["없어요, 그냥 볼게요", ["red"], "/concern/red"],
    ["건너뛰기", ["red", "pore"], "/concern"],
    ["없어요, 그냥 볼게요", [], "/"],
  ])("「%s」는 아무것도 저장하지 않고 떨어지는 곳으로 간다 (%j → %s)", async (name, concerns, to) => {
    const r = start({ concerns });
    await press(r.getByRole("button", { name }));
    expect(r.saved).toEqual([]);
    expect(where(r)).toBe(to);
  });
});
