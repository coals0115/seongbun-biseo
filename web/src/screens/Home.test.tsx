import { afterEach, describe, expect, it, vi } from "vitest";
import { act, fireEvent, render, within } from "@testing-library/react";
import { useState, type ReactNode } from "react";
import { MemoryRouter, Route, Routes, useLocation } from "react-router-dom";
import { CONCERN, customRuleId, type ConcernId, type RuleId } from "@core/mod.ts";
import { AppDataContext, type AppData } from "../state";
import { concernProducts, findIng, hasFragrance } from "../lib/fit";
import Home, { slotNow } from "./Home";
import { fakeData, TEST_PRODUCTS } from "./testkit";

function Where() {
  const l = useLocation();
  return <p data-testid="where">{decodeURIComponent(l.pathname) + decodeURIComponent(l.search)}</p>;
}

interface Saved {
  concerns: ConcernId[][];
  rules: [RuleId, boolean][];
}

/** 고민·기준을 누르면 실제로 바뀌는 가짜 저장소 */
function Store({ over, saved, children }: { over: Partial<AppData>; saved: Saved; children: ReactNode }) {
  const [concerns, setC] = useState<ConcernId[]>(over.concerns ?? []);
  const [rules, setR] = useState<Set<RuleId>>(new Set(over.rules ?? []));
  const data = fakeData({
    ...over,
    concerns,
    rules,
    setConcerns: over.setConcerns ?? (async (ids) => {
      saved.concerns.push(ids);
      setC(ids);
    }),
    setRule: async (id, on) => {
      saved.rules.push([id, on]);
      setR((r) => {
        const n = new Set(r);
        if (on) n.add(id);
        else n.delete(id);
        return n;
      });
    },
  });
  return <AppDataContext.Provider value={data}>{children}</AppDataContext.Provider>;
}

function home(over: Partial<AppData> = {}) {
  const saved: Saved = { concerns: [], rules: [] };
  const r = render(
    <Store over={over} saved={saved}>
      <MemoryRouter initialEntries={["/"]}>
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="*" element={<Where />} />
        </Routes>
      </MemoryRouter>
    </Store>,
  );
  return { ...r, saved };
}
const press = async (el: HTMLElement) => {
  await act(async () => {
    fireEvent.click(el);
  });
};
const having = (c: ConcernId) => TEST_PRODUCTS.filter((p) => CONCERN[c].ings.some((i) => findIng(p.inci, i)));

afterEach(() => vi.useRealTimers());

describe("홈 / — 고민이 없을 때", () => {
  it("질문과 고민 칩 8개가 보이고 「다음」은 꺼져 있다", () => {
    const r = home();
    r.getByRole("heading", { level: 1, name: "요즘 어떤 피부 고민이 있나요" });
    r.getByText("여러 개 골라도 돼요");
    const chips = within(r.getByRole("group", { name: "내 고민" })).getAllByRole("button");
    expect(chips.map((b) => b.textContent)).toEqual((Object.keys(CONCERN) as ConcernId[]).map((c) => CONCERN[c].t));
    expect(r.getByRole("button", { name: "다음" })).toBeDisabled();
    r.getByText("고민을 1개 이상 골라 주세요");
  });

  it("검색 칸이 질문보다 위에 있고, 안내 글자는 「제품 이름, 올리브영 링크」다", () => {
    const r = home();
    const box = r.getByLabelText("검색");
    expect(box).toHaveAttribute("placeholder", "제품 이름, 올리브영 링크");
    expect(box.compareDocumentPosition(r.getByRole("heading", { level: 1 })) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  it("칩을 누르면 저장하고 「다음」이 켜진다. 질문은 「다음」을 누를 때까지 남는다", async () => {
    const r = home();
    await press(r.getByRole("button", { name: "건조" }));
    expect(r.saved.concerns).toEqual([["dry"]]);
    expect(r.getByRole("button", { name: "건조" })).toHaveAttribute("aria-pressed", "true");
    expect(r.getByRole("button", { name: "다음" })).toBeEnabled();
    expect(r.queryByText("고민을 1개 이상 골라 주세요")).toBeNull();
    r.getByRole("heading", { level: 1, name: "요즘 어떤 피부 고민이 있나요" });
    await press(r.getByRole("button", { name: "다음" }));
    expect(r.getByTestId("where").textContent).toBe("/start");
  });

  it("고른 칩을 다시 눌러 다 지우면 「다음」이 다시 꺼진다", async () => {
    const r = home();
    await press(r.getByRole("button", { name: "건조" }));
    await press(r.getByRole("button", { name: "건조" }));
    expect(r.saved.concerns).toEqual([["dry"], []]);
    expect(r.getByRole("button", { name: "다음" })).toBeDisabled();
  });

  it("여드름·트러블을 누르면 모공 막는 성분 감점이 같이 켜지고 그렇게 알린다", async () => {
    const r = home();
    await press(r.getByRole("button", { name: "여드름·트러블" }));
    expect(r.saved.rules).toEqual([["come", true]]);
    r.getByText("모공 막는 성분 감점도 같이 켰어요. 내 피부에서 끌 수 있어요.");
  });

  it("저장하지 못하면 다시 눌러 달라고 알린다", async () => {
    const r = home({ setConcerns: async () => Promise.reject(new Error("x")) });
    await press(r.getByRole("button", { name: "건조" }));
    r.getByText("저장하지 못했어요. 다시 눌러 주세요.");
  });

  it("「고민 없이 둘러보기」는 모든 제품 목록으로 간다", async () => {
    const r = home();
    await press(r.getByRole("button", { name: "고민 없이 둘러보기" }));
    expect(r.getByTestId("where").textContent).toBe("/search?all=1");
  });

  it("지금 인기 있는 제품은 올리브영 인기순으로 3개, 종류가 겹치지 않는다", () => {
    const ps = TEST_PRODUCTS.map((p, i) => ({ ...p, rank: i + 1 }));
    const r = home({ products: ps });
    const rows = within(r.getByLabelText("지금 인기 있는 제품")).getAllByRole("button");
    expect(rows).toHaveLength(3);
    const cats = rows.map((b) => ps.find((p) => b.getAttribute("aria-label")!.startsWith(p.displayName))!.cat);
    expect(new Set(cats).size).toBe(3);
  });

  it("없앤 것: 큰 제목, 내 기준 정하기 버튼, 종류 칩, 전성분 버튼, 피부 타입", () => {
    const r = home({ skin: "건성" });
    expect(r.queryByText(/사기 전에/)).toBeNull();
    expect(r.queryByRole("button", { name: "30초 만에 내 기준 정하기" })).toBeNull();
    expect(r.queryByRole("button", { name: "전성분으로 확인하기" })).toBeNull();
    expect(r.queryByText(/건성 피부/)).toBeNull();
    // 피부 타입만 고른 사람은 고민이 없는 사람이다
    r.getByRole("heading", { level: 1, name: "요즘 어떤 피부 고민이 있나요" });
  });

  it("많이 묻는 성분 카드는 성분 화면으로 간다", async () => {
    const r = home();
    await press(r.getByRole("button", { name: /^살리실산/ }));
    expect(r.getByTestId("where").textContent).toBe("/ing/살리실릭애씨드");
  });
});

describe("홈 / — 검색 칸", () => {
  it("올리브영 링크를 넣으면 제품으로 간다", async () => {
    const p = TEST_PRODUCTS[0];
    const r = home();
    fireEvent.change(r.getByLabelText("검색"), { target: { value: `https://www.oliveyoung.co.kr/store/goods/getGoodsDetail.do?goodsNo=${p.id}` } });
    await press(r.getByRole("button", { name: "검색" }));
    expect(r.getByTestId("where").textContent).toBe(`/product/${p.id}`);
  });

  it("글자를 넣으면 검색으로 간다", async () => {
    const r = home();
    fireEvent.change(r.getByLabelText("검색"), { target: { value: "어성초 토너" } });
    await press(r.getByRole("button", { name: "검색" }));
    expect(r.getByTestId("where").textContent).toBe("/search?q=어성초 토너");
  });
});

describe("홈 / — 고민이 있을 때", () => {
  it("질문은 없고, 고민마다 「○○에 맞는 제품」 묶음 3줄과 「N개 보기」가 있다", async () => {
    const r = home({ concerns: ["acne"], rules: new Set<RuleId>(["come"]) });
    expect(r.queryByText("여러 개 골라도 돼요")).toBeNull();
    expect(r.queryByRole("button", { name: "다음" })).toBeNull();
    r.getByText("여드름·트러블에 맞는 제품");
    const rows = within(r.getByLabelText("여드름·트러블에 맞는 제품")).getAllByRole("button");
    expect(rows).toHaveLength(3);
    // 줄마다 이 고민의 성분 수가 붙는다
    for (const b of rows) expect(b.getAttribute("aria-label")).toMatch(/여드름 성분 \d/);
    const n = having("acne").length;
    await press(r.getByRole("button", { name: `${n}개 보기` }));
    expect(r.getByTestId("where").textContent).toBe("/concern/acne");
  });

  it("묶음의 제품 수는 고민 화면·검색과 같은 함수(concernProducts)로 센다", () => {
    const r = home({ concerns: ["dry", "red"] });
    for (const c of ["dry", "red"] as ConcernId[]) {
      const n = concernProducts(TEST_PRODUCTS, [c]).length;
      r.getByRole("button", { name: `${n.toLocaleString("ko-KR")}개 보기` });
    }
  });

  it("붉은기 고민 묶음 1위에는 향 성분이 든 제품을 두지 않는다(향 피하기를 꺼 둬도)", () => {
    const r = home({ concerns: ["red"] });
    const first = within(r.getByLabelText("붉은기에 맞는 제품")).getAllByRole("button")[0];
    const p = TEST_PRODUCTS.find((x) => first.getAttribute("aria-label")!.startsWith(x.displayName + ","))!;
    expect(hasFragrance(p.inci)).toBe(false);
  });

  it("내 피부 한 줄에 고민 이름과 켠 기준 수가 있고, 「바꾸기」는 내 피부로 간다", async () => {
    const r = home({ concerns: ["dry", "acne"], rules: new Set<RuleId>(["come", "frag"]) });
    r.getByText("여드름·트러블 · 건조 · 피하는 것 2개");
    await press(r.getByRole("button", { name: "바꾸기" }));
    expect(r.getByTestId("where").textContent).toBe("/me");
  });

  it("묶음은 내 고민 2개까지고, 세 번째부터는 칩으로 고민 화면에 간다", async () => {
    const r = home({ concerns: ["acne", "dry", "red", "pore"] });
    r.getByLabelText("여드름·트러블에 맞는 제품");
    r.getByLabelText("건조에 맞는 제품");
    expect(r.queryByLabelText("붉은기에 맞는 제품")).toBeNull();
    const more = within(r.getByRole("group", { name: "다른 내 고민" })).getAllByRole("button");
    expect(more.map((b) => b.textContent)).toEqual(["붉은기에 맞는 제품", "모공에 맞는 제품"]);
    await press(more[0]);
    expect(r.getByTestId("where").textContent).toBe("/concern/red");
  });

  it("묶음에 제외 제품은 넣지 않는다", () => {
    const ps = having("dry");
    const r = home({ concerns: ["dry"], rules: new Set<RuleId>(["frag", "alc", "talc"]) });
    const rows = within(r.getByLabelText("건조에 맞는 제품")).getAllByRole("button");
    expect(ps.length).toBeGreaterThan(3);
    for (const b of rows) expect(b.className).not.toMatch(/dim/);
  });

  it("고민 성분이 든 제품이 모두 제외면 안내와 「피하고 싶은 것 바꾸기」를 보인다", async () => {
    const p = having("acne")[0];
    const r = home({ concerns: ["acne"], products: [p], rules: new Set<RuleId>([customRuleId(p.inci[0], "out")]) });
    r.getByText(/여드름·트러블에 쓰는 성분이 든 제품 중에 내 기준에 맞는 것이 아직 없어요\./);
    await press(r.getByRole("button", { name: "피하고 싶은 것 바꾸기" }));
    expect(r.getByTestId("where").textContent).toBe("/me");
  });

  it("내 루틴 한 줄: 담은 제품이 없으면 안내를 보이고, 누르면 내 루틴으로 간다", async () => {
    const r = home({ concerns: ["dry"] });
    const line = r.getByRole("button", { name: /내 루틴/ });
    expect(line.textContent).toContain("쓰는 제품을 담으면 아침·저녁 순서를 짜 줘요");
    await press(line);
    expect(r.getByTestId("where").textContent).toBe("/shelf");
  });

  it("내 루틴 한 줄: 담은 제품이 있으면 지금 시간대의 단계 수를 적는다", () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date(2026, 11, 7, 21, 0)); // 월요일 저녁
    const cream = TEST_PRODUCTS.find((p) => p.cat === "크림")!;
    const serum = TEST_PRODUCTS.find((p) => p.cat === "세럼")!;
    const r = home({ concerns: ["dry"], shelf: [cream.id, serum.id] });
    expect(r.getByRole("button", { name: /내 루틴/ }).textContent).toMatch(/오늘 저녁 \d단계/);
  });

  it("최근 본 제품은 3개까지다", () => {
    const r = home({ concerns: ["dry"], recent: TEST_PRODUCTS.slice(0, 5).map((p) => p.id) });
    expect(within(r.getByLabelText("최근 본 제품")).getAllByRole("button")).toHaveLength(3);
  });

  it("고민을 다 지운 사람에게는 다시 질문을 보인다", () => {
    const r = home({ concerns: [], rules: new Set<RuleId>(["frag"]) });
    r.getByRole("heading", { level: 1, name: "요즘 어떤 피부 고민이 있나요" });
  });
});

describe("지금 시간대", () => {
  it("04-15시는 아침, 그 밖은 저녁이다", () => {
    const at = (h: number) => slotNow(new Date(2026, 11, 7, h, 0));
    expect([3, 4, 14, 15, 23].map(at)).toEqual(["pm", "am", "am", "pm", "pm"]);
  });
});
