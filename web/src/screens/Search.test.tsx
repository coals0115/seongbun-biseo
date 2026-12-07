import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, waitFor } from "@testing-library/react";
import { MemoryRouter, Route, Routes, useLocation } from "react-router-dom";
import type { Product, RuleId } from "@core/mod.ts";
import Search, { ASK_EVENT } from "./Search";
import Home from "./Home";
import { ValueCompare } from "../components/ValueCompare";
import { AppDataContext } from "../state";
import { fakeData, renderAt, TEST_PRODUCTS } from "./testkit";

// 영문 성분 이름은 성분 사전(서버)에서 읽는다. 테스트에서는 정해 둔 답을 준다
const { loadByEnglish } = vi.hoisted(() => ({ loadByEnglish: vi.fn(async (_names: string[]) => new Map<string, string>()) }));
vi.mock("../data/ingInfo", async (orig) => ({ ...(await orig<typeof import("../data/ingInfo")>()), loadByEnglish }));

beforeEach(() => {
  sessionStorage.clear();
  localStorage.clear();
  loadByEnglish.mockClear();
});

function listenAsk() {
  const texts: (string | undefined)[] = [];
  const on = (e: Event) => texts.push((e as CustomEvent<{ text?: string }>).detail?.text);
  window.addEventListener(ASK_EVENT, on);
  return { texts, off: () => window.removeEventListener(ASK_EVENT, on) };
}

describe("자국 고민은 물어보기로", () => {
  let off = () => {};
  afterEach(() => off());

  it("「여드름 자국」 검색은 트러블 상태 고르기가 아니라 물어보기를 그 질문으로 연다(한 번만)", () => {
    const ask = listenAsk();
    off = ask.off;
    const { queryByText, getByRole } = renderAt(
      `/search?q=${encodeURIComponent("여드름 자국")}`,
      "/search",
      <Search />,
      fakeData(),
    );
    expect(queryByText("트러블이 났나요? 상태를 골라 주세요")).toBeNull();
    expect(ask.texts).toEqual(["여드름 자국"]);
    // 닫은 뒤 다시 열 수 있다
    fireEvent.click(getByRole("button", { name: "물어보기로 질문하기" }));
    expect(ask.texts).toEqual(["여드름 자국", "여드름 자국"]);
  });

  it("추천 검색어 「여드름 자국」을 누르면 물어보기를 연다", () => {
    const ask = listenAsk();
    off = ask.off;
    const { getByRole, queryByText } = renderAt("/search", "/search", <Search />, fakeData());
    fireEvent.click(getByRole("button", { name: /고민 · 자국/ }));
    expect(queryByText("트러블이 났나요? 상태를 골라 주세요")).toBeNull();
    expect(ask.texts).toEqual(["여드름 자국"]);
  });

  it("「턱에 뾰루지 났어」는 그대로 트러블 상태 고르기", () => {
    const ask = listenAsk();
    off = ask.off;
    const { getByText } = renderAt(
      `/search?q=${encodeURIComponent("턱에 뾰루지 났어")}`,
      "/search",
      <Search />,
      fakeData(),
    );
    getByText("트러블이 났나요? 상태를 골라 주세요");
    expect(ask.texts).toEqual([]);
  });

  it("홈의 「자국·톤 고민」 칩은 물어보기를 자국 질문으로 연다", () => {
    const ask = listenAsk();
    off = ask.off;
    const { getByRole } = renderAt("/", "/", <Home />, fakeData());
    fireEvent.click(getByRole("button", { name: "자국·톤 고민" }));
    expect(ask.texts).toEqual(["여드름 자국 지울 수 있어?"]);
  });
});


const mk = (over: Partial<Product>): Product => ({
  id: "X1",
  name: "",
  displayName: "",
  brand: "",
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
/** 토너 70개(가격은 뒤로 갈수록 싸다) + 크림 1개 */
const MANY: Product[] = [
  ...Array.from({ length: 70 }, (_, i) =>
    mk({ id: `A${String(i).padStart(12, "0")}`, brand: "시험", displayName: `시험 토너 ${i}번`, price: 50000 - i * 100, rank: i + 1, inci: ["정제수", "판테놀"] })),
  mk({ id: "C1", brand: "시험", displayName: "시험 수분 크림", cat: "크림", inci: ["정제수", "세라마이드엔피"], rank: 99 }),
];

function Where() {
  const loc = useLocation();
  return <output data-testid="where">{loc.pathname + loc.search}</output>;
}
function renderSearch(path: string, data = fakeData({ products: MANY })) {
  return render(
    <AppDataContext.Provider value={data}>
      <MemoryRouter initialEntries={[path]}>
        <Routes>
          <Route path="/search" element={<><Search /><Where /></>} />
          <Route path="*" element={<Where />} />
        </Routes>
      </MemoryRouter>
    </AppDataContext.Provider>,
  );
}
/** 구역 제목(「제품 71」). 개수는 따로 감싸여 있어 글자를 이어서 본다 */
const hasSec = (text: string) => [...document.querySelectorAll(".eyebrow span")].some((n) => n.textContent === text);
const names = (c: HTMLElement) => [...c.querySelectorAll(".row .nm")].map((n) => n.textContent);

describe("검색 예시", () => {
  it("결과가 나오는 예시만 보여 주고, 링크 예시는 실제로 있는 제품 주소다", () => {
    const { getByRole, queryByRole, getByTestId } = renderSearch("/search");
    // MANY 에는 라운드랩·히알루론산·선크림·PDRN 이 없다
    expect(queryByRole("button", { name: /브랜드 \+ 종류/ })).toBeNull();
    expect(queryByRole("button", { name: /제품 종류/ })).toBeNull();
    // 「하얘지고 싶어」는 고민(톤)으로 읽지만 MANY 에 그 성분이 든 제품이 없어 빠진다
    expect(queryByRole("button", { name: /고민 · 미백/ })).toBeNull();
    getByRole("button", { name: /고민 · 트러블/ });
    fireEvent.click(getByRole("button", { name: /올리브영 링크 붙여넣기/ }));
    expect(getByTestId("where").textContent).toBe("/product/A000000000000");
  });
  it("실제 제품 자료에서는 모든 예시가 결과를 낸다", () => {
    const { getAllByRole } = renderSearch("/search", fakeData());
    const labels = getAllByRole("button").map((b) => b.textContent ?? "").filter((t) => t.includes(" · "));
    expect(labels.some((t) => t.startsWith("고민 · 미백"))).toBe(true);
  });
});

describe("고민 검색", () => {
  it("「건조해요」는 그 고민에 쓰는 성분과, 그 성분이 든 제품을 보여 준다", () => {
    const { getByText, getByRole, container } = renderSearch(`/search?q=${encodeURIComponent("건조해요")}`);
    getByText("건조 고민에 쓰는 성분");
    getByRole("button", { name: "세라마이드엔피" });
    getByRole("button", { name: "내 고민 물어보기" });
    // 판테놀은 MANY 의 제품 대부분(70/71)에 들어 가르는 힘이 없어서 빼고, 세라마이드엔피가 든 것만 남는다
    expect(names(container)).toEqual(["시험 수분 크림"]);
    expect(hasSec("제품 1")).toBe(true);
  });
  it("「여드름」은 상태 고르기와 함께 고민 성분도 보여 준다", () => {
    const { getByText } = renderSearch(`/search?q=${encodeURIComponent("여드름")}`, fakeData());
    getByText("트러블이 났나요? 상태를 골라 주세요");
    getByText("여드름·트러블 고민에 쓰는 성분");
  });
});

describe("영어·오타", () => {
  it("모르는 영어 성분 이름은 성분 사전에서 한글 이름을 읽어 와 다시 찾는다", async () => {
    loadByEnglish.mockResolvedValueOnce(new Map([["ceramide np", "세라마이드엔피"]]));
    const { container, getByText } = renderSearch("/search?q=Ceramide%20NP");
    getByText(/검색 결과가 없어요/);
    await waitFor(() => expect(names(container)).toEqual(["시험 수분 크림"]));
    expect(loadByEnglish.mock.calls[0][0]).toContain("ceramide np");
  });
  it("오타를 고쳐 찾았으면 무엇으로 찾았는지 알린다", () => {
    const { getByText, container } = renderSearch(`/search?q=${encodeURIComponent("쎄라마이드")}`);
    getByText("「쎄라마이드」 대신 「세라마이드」 검색 결과를 보여 드려요.");
    expect(names(container)).toEqual(["시험 수분 크림"]);
  });
  it("공백만 넣은 검색은 빈 검색 화면이다", () => {
    const { getByText } = renderSearch("/search?q=%20%20");
    getByText("이렇게 검색해 보세요");
  });
});

describe("링크", () => {
  it("상품 번호만 넣어도(소문자여도) 그 제품으로 간다", () => {
    const { getByTestId } = renderSearch("/search?q=a000000000003");
    expect(getByTestId("where").textContent).toBe("/product/A000000000003");
  });
  it("올리브영 상품 주소가 아닌 링크에는 「없는 제품」이 아니라 찾을 수 있는 주소를 알려 준다", () => {
    const { getByText, queryByText } = renderSearch(`/search?q=${encodeURIComponent("https://oy.run/abc")}`);
    getByText(/상품 번호가 든 올리브영 상품 주소/);
    expect(queryByText(/아직 성분 비서에 없는 제품/)).toBeNull();
  });
});

describe("「전체」 칩과 검색어 지우기", () => {
  it("종류만 보다가 「전체」를 누르면 빈 검색 화면이 아니라 전체 제품을 본다", () => {
    const { getByRole, getByTestId, queryByText } = renderSearch(`/search?cat=${encodeURIComponent("크림")}`);
    expect(hasSec("크림 1")).toBe(true);
    fireEvent.click(getByRole("button", { name: "전체 71" }));
    expect(getByTestId("where").textContent).toBe("/search?all=1");
    expect(hasSec("제품 71")).toBe(true);
    expect(queryByText("이렇게 검색해 보세요")).toBeNull();
  });
  it("검색어가 있을 때 「전체」는 그 검색의 모든 종류로 돌아간다", () => {
    const q = encodeURIComponent("시험");
    const { getByRole, getByTestId } = renderSearch(`/search?q=${q}&cat=${encodeURIComponent("크림")}`);
    fireEvent.click(getByRole("button", { name: "전체 71" }));
    expect(getByTestId("where").textContent).toBe(`/search?q=${q}`);
  });
  it("지우기(X)는 글자와 함께 결과·주소도 치우고 입력 칸에 초점을 둔다", () => {
    const { getByRole, getByText, getByTestId } = renderSearch(`/search?q=${encodeURIComponent("시험")}`);
    expect(hasSec("제품 71")).toBe(true);
    fireEvent.click(getByRole("button", { name: "검색어 지우기" }));
    expect(getByTestId("where").textContent).toBe("/search");
    getByText("이렇게 검색해 보세요");
    const input = getByRole("textbox", { name: "검색" }) as HTMLInputElement;
    expect(input.value).toBe("");
    expect(document.activeElement).toBe(input);
  });
});

describe("기준을 하나도 안 켰을 때", () => {
  it("「통과만」이라고 하지 않고 안전 규칙만 봤다고 알린다", () => {
    const q = `/search?q=${encodeURIComponent("시험")}`;
    const off = renderSearch(q);
    off.getByRole("button", { name: "걸림 없음 71" });
    off.getByText("아직 내 기준이 없어요. 지금은 안전 규칙만 봤어요.");
    cleanup();
    const on = renderSearch(q, fakeData({ products: MANY, rules: new Set<RuleId>(["frag"]) }));
    on.getByRole("button", { name: "통과만 71" });
    expect(on.queryByText(/아직 내 기준이 없어요/)).toBeNull();
  });
  it("가성비 비교도 「내 기준 통과만」 대신 「안전 규칙 통과만」", () => {
    const ui = (rules: Set<RuleId>) => (
      <AppDataContext.Provider value={fakeData({ rules })}>
        <MemoryRouter><ValueCompare topicId="nia" /></MemoryRouter>
      </AppDataContext.Provider>
    );
    const off = render(ui(new Set()));
    off.getByRole("button", { name: "안전 규칙 통과만" });
    cleanup();
    render(ui(new Set<RuleId>(["frag"]))).getByRole("button", { name: "내 기준 통과만" });
  });
});

describe("뒤로 왔을 때", () => {
  const q = `/search?q=${encodeURIComponent("시험 토너")}`;
  it("정렬·통과만·더 보기로 펼친 개수가 그대로다", () => {
    const first = renderSearch(q);
    fireEvent.change(first.getByRole("combobox", { name: "정렬" }), { target: { value: "price" } });
    fireEvent.click(first.getByRole("button", { name: /^걸림 없음/ }));
    fireEvent.click(first.getByRole("button", { name: "더 보기 (30/70)" }));
    expect(names(first.container)).toHaveLength(60);
    // 제품 화면에 다녀오면 검색 화면은 새로 그려진다(같은 방문 기록 칸)
    cleanup();
    const back = renderSearch(q);
    expect((back.getByRole("combobox", { name: "정렬" }) as HTMLSelectElement).value).toBe("price");
    expect(back.getByRole("button", { name: /^걸림 없음/ }).getAttribute("aria-pressed")).toBe("true");
    back.getByRole("button", { name: "더 보기 (60/70)" });
    expect(names(back.container)[0]).toBe("시험 토너 69번");
  });
  it("정렬을 바꾸면 펼친 개수는 처음으로 돌아간다", () => {
    const { getByRole } = renderSearch(q);
    fireEvent.click(getByRole("button", { name: "더 보기 (30/70)" }));
    fireEvent.change(getByRole("combobox", { name: "정렬" }), { target: { value: "perMl" } });
    getByRole("button", { name: "더 보기 (30/70)" });
  });
  it("다른 검색어의 상태와 섞이지 않는다", () => {
    const first = renderSearch(q);
    fireEvent.click(first.getByRole("button", { name: "더 보기 (30/70)" }));
    cleanup();
    const other = renderSearch(`/search?q=${encodeURIComponent("시험")}`);
    other.getByRole("button", { name: "더 보기 (30/71)" });
  });
  it("스크롤 위치로 돌아간다", () => {
    vi.useFakeTimers();
    try {
      const first = renderSearch(q);
      const main = first.container.querySelector("main")!;
      main.scrollTop = 840;
      fireEvent.scroll(main);
      act(() => {
        vi.advanceTimersByTime(200);
      });
      cleanup();
      const back = renderSearch(q);
      expect(back.container.querySelector("main")!.scrollTop).toBe(840);
    } finally {
      vi.useRealTimers();
    }
  });
  it("가성비 비교에서 고른 종류·조건도 그대로다", () => {
    const ui = () => (
      <AppDataContext.Provider value={fakeData()}>
        <MemoryRouter initialEntries={["/topic/nia"]}><ValueCompare topicId="nia" /></MemoryRouter>
      </AppDataContext.Provider>
    );
    const first = render(ui());
    const pass = first.getByRole("button", { name: "안전 규칙 통과만" });
    expect(pass.getAttribute("aria-pressed")).toBe("true");
    fireEvent.click(pass);
    fireEvent.click(first.getByRole("button", { name: "근거 범위 안만" }));
    cleanup();
    const back = render(ui());
    expect(back.getByRole("button", { name: "안전 규칙 통과만" }).getAttribute("aria-pressed")).toBe("false");
    expect(back.getByRole("button", { name: "근거 범위 안만" }).getAttribute("aria-pressed")).toBe("true");
  });
});

// TEST_PRODUCTS 는 위 「실제 제품 자료」 테스트가 쓴다
void TEST_PRODUCTS;
