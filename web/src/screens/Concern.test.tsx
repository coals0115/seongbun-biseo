import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, waitFor } from "@testing-library/react";
import { MemoryRouter, Route, Routes, useLocation } from "react-router-dom";
import { CONCERN, type ConcernId, type Product, type RuleId } from "@core/mod.ts";
import { ASK_EVENT } from "../ask/open";
import { concernEvidence } from "../lib/concernEvidence";
import { AppDataContext, type AppData } from "../state";
import Concern from "./Concern";
import { fakeData } from "./testkit";

beforeEach(() => {
  sessionStorage.clear();
  localStorage.clear();
});

const mk = (over: Partial<Product>): Product => ({
  id: "X1",
  name: "",
  displayName: "",
  brand: "시험",
  price: 10000,
  ml: 100,
  cat: "토너",
  kind: "화장품",
  fnAny: false,
  fn: null,
  pa: null,
  pct: null,
  inci: ["정제수"],
  tags: [],
  url: "",
  ...over,
});

/** 살리실릭애씨드 2개, 나이아신아마이드 3개(하나는 살리실릭애씨드와 같이), 레티놀 1개, 고민 성분이 없는 것 1개. 벤조일퍼옥사이드는 0개 */
const PRODUCTS: Product[] = [
  mk({ id: "S1", displayName: "살리 토너", inci: ["정제수", "살리실릭애씨드"], rank: 1 }),
  mk({ id: "S2", displayName: "살리 나이아 세럼", cat: "세럼", inci: ["정제수", "살리실릭애씨드", "나이아신아마이드"], rank: 2 }),
  mk({ id: "N1", displayName: "나이아 토너", inci: ["정제수", "나이아신아마이드"], rank: 3 }),
  mk({ id: "N2", displayName: "나이아 크림", cat: "크림", inci: ["정제수", "나이아신아마이드"], rank: 4 }),
  mk({ id: "R1", displayName: "레티놀 크림", cat: "크림", inci: ["정제수", "레티놀"], rank: 5 }),
  mk({ id: "Z1", displayName: "맹물 토너", inci: ["정제수"], rank: 6 }),
];

function Where() {
  const loc = useLocation();
  return <output data-testid="where">{decodeURIComponent(loc.pathname + loc.search)}</output>;
}
function renderConcern(path: string, data: AppData = fakeData({ products: PRODUCTS })) {
  return render(
    <AppDataContext.Provider value={data}>
      <MemoryRouter initialEntries={[path]}>
        <Routes>
          <Route path="/concern/:id" element={<><Concern /><Where /></>} />
          <Route path="*" element={<Where />} />
        </Routes>
      </MemoryRouter>
    </AppDataContext.Provider>,
  );
}
const ingNames = (c: HTMLElement) => [...c.querySelectorAll(".cing .cing-pick b")].map((n) => n.textContent ?? "");
const productNames = (c: HTMLElement) => [...c.querySelectorAll(".row .nm")].map((n) => n.textContent);
const countOf = (name: string) => PRODUCTS.filter((p) => p.inci.includes(name)).length;

describe("고민 화면 /concern/:id — 이 고민에 쓰는 성분", () => {
  it("성분 줄은 이 고민으로 본 근거 세기가 높은 것 → 든 제품이 많은 것 순서고, 든 제품이 없는 줄은 약국 약 성분만 맨 뒤에 남는다", () => {
    const { container } = renderConcern("/concern/acne");
    const want = [...CONCERN.acne.ings].filter((n) => countOf(n) > 0 || n === "벤조일퍼옥사이드").sort((a, b) =>
      Number(countOf(b) > 0) - Number(countOf(a) > 0) ||
      (concernEvidence("acne", b)?.grade ?? 0) - (concernEvidence("acne", a)?.grade ?? 0) || countOf(b) - countOf(a)
    );
    // 근거 정리가 없는 성분끼리는 든 제품이 많은 것이 앞이다(나이아신아마이드 3개 → 레티놀 1개)
    expect(want.indexOf("나이아신아마이드")).toBeLessThan(want.indexOf("레티놀"));
    const got = ingNames(container);
    expect(got).toHaveLength(want.length);
    got.forEach((text, i) => expect(text).toContain(want[i]));
    // 여드름 병변에 「근거 있음」인 살리실릭애씨드가 맨 앞, 제품이 없는 벤조일퍼옥사이드가 맨 뒤
    expect(got[0]).toBe("살리실산(살리실릭애씨드)");
    expect(got[got.length - 1]).toContain("벤조일퍼옥사이드");
  });

  it("근거 정리가 있는 성분은 근거 세기와 연구로 확인된 함량을, 줄 끝에는 든 제품 수를 적는다", () => {
    const { container } = renderConcern("/concern/acne");
    const first = container.querySelector(".cing")!;
    expect(first.querySelector(".grade")!.textContent).toBe("근거 있음");
    expect(first.querySelector(".cing-ev")!.textContent).toMatch(/연구로 확인된 함량 [\d.]+(-[\d.]+)?%/);
    expect(first.querySelector(".cing-go")!.textContent).toBe("2개");
  });

  it("든 제품이 0개인 성분은 감추고, 약국 약 성분(벤조일퍼옥사이드)만 흐리게 남겨 누를 수 없게 한다", () => {
    const { container, getByText } = renderConcern("/concern/acne");
    const dim = [...container.querySelectorAll(".cing.dim")];
    const bpo = dim.find((n) => n.textContent!.includes("벤조일퍼옥사이드"))!;
    expect((bpo.querySelector(".cing-pick") as HTMLButtonElement).disabled).toBe(true);
    getByText("화장품에는 없어요. 약국 약에 쓰는 성분이에요.");
    // 아젤라익애씨드는 이 자료에서 0개라 줄이 없다
    expect(container.textContent).not.toContain("아젤라익");
  });

  it("성분 줄을 누르면 주소에 ?ing= 이 붙고 아래 제품 목록이 그 성분으로 좁혀진다. 다시 누르면 풀린다", () => {
    const { container, getByTestId, getByRole } = renderConcern("/concern/acne");
    expect(productNames(container)).toHaveLength(5);
    const row = getByRole("button", { name: /^살리실산\(살리실릭애씨드\)근거 있음/ });
    fireEvent.click(row);
    expect(getByTestId("where").textContent).toBe("/concern/acne?ing=살리실릭애씨드");
    expect(row.getAttribute("aria-pressed")).toBe("true");
    expect(productNames(container).sort()).toEqual(["살리 나이아 세럼", "살리 토너"]);
    // 좁힌 목록은 줄마다 그 성분의 함량(모르면 「함량 모름」)을 적는다
    expect(container.querySelector(".list")!.textContent).toContain("함량 모름");
    fireEvent.click(row);
    expect(getByTestId("where").textContent).toBe("/concern/acne");
    expect(productNames(container)).toHaveLength(5);
  });

  it("?ing= 으로 들어오면 처음부터 좁혀져 있고, 목록 위 칩으로 다른 성분으로 바꿀 수 있다", () => {
    const { container, getByRole, getByTestId } = renderConcern(`/concern/acne?ing=${encodeURIComponent("레티놀")}`);
    expect(productNames(container)).toEqual(["레티놀 크림"]);
    const chips = getByRole("group", { name: "성분으로 좁히기" });
    expect(chips.querySelector('[aria-pressed="true"]')!.textContent).toBe("레티놀");
    fireEvent.click(getByRole("button", { name: "성분 전체" }));
    expect(getByTestId("where").textContent).toBe("/concern/acne");
  });

  it("이 고민의 성분이 아니거나 든 제품이 없는 ?ing= 은 받지 않는다", () => {
    const { container } = renderConcern(`/concern/acne?ing=${encodeURIComponent("벤조일퍼옥사이드")}`);
    expect(productNames(container)).toHaveLength(5);
    expect(container.querySelector('.cing-pick[aria-pressed="true"]')).toBeNull();
  });

  it("줄 끝의 「›」는 성분 화면으로 간다", () => {
    const { getByRole, getByTestId } = renderConcern("/concern/acne");
    fireEvent.click(getByRole("button", { name: "살리실산(살리실릭애씨드) 설명 보기" }));
    expect(getByTestId("where").textContent).toBe("/ing/살리실릭애씨드");
  });

  it("제품 목록은 이 화면의 고민으로 「맞는 점」을 세고, 추천순이 무엇인지 한 줄로 적는다", () => {
    const { container, getByText } = renderConcern("/concern/acne");
    expect(container.querySelector(".row .fact.good")!.textContent).toMatch(/^여드름 성분 \d/);
    getByText("추천순은 이 고민 성분이 든 것 → 걸리는 성분이 없는 것 → 올리브영 인기 순서예요. 가격은 따지지 않아요.");
    // 근거 있는 고민 성분(살리실릭애씨드)이 든 제품이 앞에 온다
    expect(productNames(container).slice(0, 2).sort()).toEqual(["살리 나이아 세럼", "살리 토너"]);
  });
});

describe("고민 화면 — 고민마다 다른 구역", () => {
  it("상태 고르기는 여드름·트러블에만 있고, 처음에는 2줄만 보이다가 「더 보기」로 다 펼친다", () => {
    const acne = renderConcern("/concern/acne");
    acne.getByText("지금 올라온 트러블이 있나요");
    expect(acne.container.querySelectorAll(".state")).toHaveLength(2);
    fireEvent.click(acne.getByRole("button", { name: "상태 3개 더 보기" }));
    expect(acne.container.querySelectorAll(".state")).toHaveLength(5);
    fireEvent.click(acne.getByRole("button", { name: /빨갛게 올라옴/ }));
    expect(acne.getByTestId("where").textContent).toBe("/care/red");
    acne.unmount();
    for (const id of ["dry", "tone", "wrinkle"]) {
      const r = renderConcern(`/concern/${id}`);
      expect(r.queryByText("지금 올라온 트러블이 있나요")).toBeNull();
      r.unmount();
    }
  });

  it("트러블 낱말로 검색해서 넘어왔으면 상태 고르기를 다 펼쳐 둔다", () => {
    const { container } = renderConcern(`/concern/acne?q=${encodeURIComponent("턱에 뾰루지 났어")}`);
    expect(container.querySelectorAll(".state")).toHaveLength(5);
  });

  it("선크림 안내는 자국·톤과 주름에만 있다. 근거 문서에 없는 뒤 문장은 쓰지 않는다", () => {
    for (const id of ["tone", "wrinkle"]) {
      const r = renderConcern(`/concern/${id}`);
      r.getByText("이 고민은 선크림이 먼저예요.");
      expect(r.container.textContent).not.toContain("다시 생겨요");
      fireEvent.click(r.getByRole("button", { name: "선크림 보기" }));
      expect(r.getByTestId("where").textContent).toBe("/search?q=선크림");
      r.unmount();
    }
    for (const id of ["acne", "dry", "red"]) {
      const r = renderConcern(`/concern/${id}`);
      expect(r.queryByText(/선크림이 먼저/)).toBeNull();
      r.unmount();
    }
  });

  it("고민 8개가 모두 열린다", () => {
    for (const id of Object.keys(CONCERN) as ConcernId[]) {
      const r = renderConcern(`/concern/${id}`);
      r.getByRole("heading", { level: 1, name: CONCERN[id].t });
      const shown = CONCERN[id].ings.filter((n) => countOf(n) > 0 || n === "벤조일퍼옥사이드").length;
      expect(r.container.querySelectorAll(".cing")).toHaveLength(shown);
      r.unmount();
    }
  });

  it("없는 고민 id 는 안내와 홈으로 가기", () => {
    const { getByText, getByRole, getByTestId } = renderConcern("/concern/constructor");
    getByText("없는 고민이에요.");
    fireEvent.click(getByRole("button", { name: "홈으로 가기" }));
    expect(getByTestId("where").textContent).toBe("/");
  });

  it("제품을 읽는 중이면 성분 줄은 보이고 목록 자리에 읽는 중이라고 적는다", () => {
    const { getByText, container } = renderConcern("/concern/dry", fakeData({ products: [], loading: true }));
    getByText("제품을 불러오는 중이에요.");
    expect(container.querySelectorAll(".cing")).toHaveLength(CONCERN.dry.ings.length);
    expect(container.querySelector(".cing.dim")).toBeNull();
  });
});

describe("고민 화면 — 내 고민에 넣기", () => {
  it("넣으면 저장하고, 여드름·트러블이면 모공 막는 성분 감점도 같이 켰다고 알린다", async () => {
    const setConcerns = vi.fn(async () => {});
    const setRule = vi.fn(async () => {});
    const { getByRole, findByText } = renderConcern("/concern/acne", fakeData({ products: PRODUCTS, setConcerns, setRule }));
    const btn = getByRole("button", { name: "내 고민에 넣기" });
    expect(btn.getAttribute("aria-pressed")).toBe("false");
    fireEvent.click(btn);
    expect(setConcerns).toHaveBeenCalledWith(["acne"]);
    expect(setRule).toHaveBeenCalledWith("come", true);
    await findByText(/도 같이 켰어요\. 내 피부에서 끌 수 있어요\./);
  });

  it("내 고민이면 「내 고민이에요」로 보이고, 누르면 빼고 되돌릴 수 있다", async () => {
    const setConcerns = vi.fn(async () => {});
    const data = fakeData({ products: PRODUCTS, concerns: ["dry", "red"], rules: new Set<RuleId>(["frag"]), setConcerns });
    const { getByRole, findByText } = renderConcern("/concern/dry", data);
    const btn = getByRole("button", { name: "내 고민이에요" });
    expect(btn.getAttribute("aria-pressed")).toBe("true");
    fireEvent.click(btn);
    expect(setConcerns).toHaveBeenLastCalledWith(["red"]);
    await findByText("내 고민에서 뺐어요");
    fireEvent.click(getByRole("button", { name: "되돌리기" }));
    await waitFor(() => expect(setConcerns).toHaveBeenLastCalledWith(["dry", "red"]));
  });

  it("저장하지 못하면 다시 누르라고 알린다", async () => {
    const setConcerns = vi.fn(async () => {
      throw new Error("down");
    });
    const { getByRole, findByText } = renderConcern("/concern/dry", fakeData({ products: PRODUCTS, setConcerns }));
    fireEvent.click(getByRole("button", { name: "내 고민에 넣기" }));
    await findByText("저장하지 못했어요. 다시 눌러 주세요.");
  });
});

describe("고민 화면 — 물어보기", () => {
  let off = () => {};
  afterEach(() => off());
  function listenAsk() {
    const texts: (string | undefined)[] = [];
    const on = (e: Event) => texts.push((e as CustomEvent<{ text?: string }>).detail?.text);
    window.addEventListener(ASK_EVENT, on);
    off = () => window.removeEventListener(ASK_EVENT, on);
    return texts;
  }

  it("예시 질문을 누르면 고민 이름이 든 그 질문으로 물어보기를 열고, 「직접 물어보기」는 빈 시트를 연다", () => {
    const texts = listenAsk();
    const { getByRole } = renderConcern("/concern/acne");
    fireEvent.click(getByRole("button", { name: "여드름·트러블인데 무엇부터 바꿔야 하나요?" }));
    // 둘째 질문은 이 고민으로 근거 세기가 가장 높은 성분의 흔한 이름으로 만든다
    fireEvent.click(getByRole("button", { name: "여드름·트러블에 살리실산이 정말 듣나요?" }));
    fireEvent.click(getByRole("button", { name: "직접 물어보기" }));
    expect(texts).toEqual(["여드름·트러블인데 무엇부터 바꿔야 하나요?", "여드름·트러블에 살리실산이 정말 듣나요?", undefined]);
  });

  it("이 고민으로 본 근거 정리가 있는 성분이 없으면 둘째 질문은 뺀다", () => {
    const ids = (Object.keys(CONCERN) as ConcernId[]).filter((id) => !CONCERN[id].ings.some((i) => concernEvidence(id, i)));
    for (const id of ids) {
      const r = renderConcern(`/concern/${id}`);
      expect(r.container.querySelectorAll(".sugg button")).toHaveLength(1);
      r.unmount();
    }
  });
});
