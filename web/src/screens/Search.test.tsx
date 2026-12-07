import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, waitFor } from "@testing-library/react";
import { MemoryRouter, Route, Routes, useLocation } from "react-router-dom";
import type { Product, RuleId } from "@core/mod.ts";
import type { PendingProduct } from "../data/pending";
import Search, { ASK_EVENT } from "./Search";
import { AppDataContext } from "../state";
import { fakeData, TEST_PRODUCTS } from "./testkit";

// 영문 성분 이름은 성분 사전(서버)에서 읽는다. 테스트에서는 정해 둔 답을 준다
const { loadByEnglish } = vi.hoisted(() => ({ loadByEnglish: vi.fn(async (_names: string[]) => new Map<string, string>()) }));
vi.mock("../data/ingInfo", async (orig) => ({ ...(await orig<typeof import("../data/ingInfo")>()), loadByEnglish }));

// 「전성분 준비 중」 목록도 서버에서 읽는다. 테스트마다 정해 둔 목록을 준다
const pendingState = vi.hoisted(() => ({ list: [] as unknown[] }));
vi.mock("../data/pending", async (orig) => ({
  ...(await orig<typeof import("../data/pending")>()),
  usePending: (on: boolean) => (on ? pendingState.list : []),
}));
const pend = (id: string, name: string, cat = "토너"): PendingProduct => ({
  id,
  brand: "준비",
  name,
  price: 12000,
  cat,
  img: null,
  rank: 1,
  url: "",
  key: `준비${name}${cat}`.replace(/\s+/g, "").toLowerCase(),
});

beforeEach(() => {
  sessionStorage.clear();
  localStorage.clear();
  loadByEnglish.mockClear();
  pendingState.list = [];
});

function listenAsk() {
  const texts: (string | undefined)[] = [];
  const on = (e: Event) => texts.push((e as CustomEvent<{ text?: string }>).detail?.text);
  window.addEventListener(ASK_EVENT, on);
  return { texts, off: () => window.removeEventListener(ASK_EVENT, on) };
}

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
const at = (r: { getByTestId: (id: string) => HTMLElement }) => decodeURIComponent(r.getByTestId("where").textContent ?? "");
const search = (q: string) => `/search?q=${encodeURIComponent(q)}`;
/** 구역 제목(「제품 71」). 개수는 따로 감싸여 있어 글자를 이어서 본다 */
const hasSec = (text: string) => [...document.querySelectorAll(".eyebrow span")].some((n) => n.textContent === text);
const names = (c: HTMLElement) => [...c.querySelectorAll(".row .nm")].map((n) => n.textContent);
const jumps = (c: HTMLElement) => [...c.querySelectorAll(".jump .jump-t")].map((n) => n.textContent);

describe("고민 낱말만 넣으면 고민 화면으로 넘긴다", () => {
  let off = () => {};
  afterEach(() => off());

  it("「건조해요」는 건조 고민 화면으로 넘어가고, 검색한 말을 그대로 붙인다", () => {
    expect(at(renderSearch(search("건조해요")))).toBe("/concern/dry?q=건조해요");
  });

  it("「여드름」, 「턱에 뾰루지 났어」는 여드름·트러블 고민 화면으로 넘어간다(상태 고르기가 거기 있다)", () => {
    expect(at(renderSearch(search("여드름"), fakeData()))).toBe("/concern/acne?q=여드름");
    cleanup();
    expect(at(renderSearch(search("턱에 뾰루지 났어"), fakeData()))).toBe("/concern/acne?q=턱에 뾰루지 났어");
    cleanup();
    // 고민 낱말이 없는 트러블 말도 여드름·트러블로 읽는다
    expect(at(renderSearch(search("어제 짰어요")))).toBe("/concern/acne?q=어제 짰어요");
  });

  it("「여드름 자국」은 물어보기를 열지 않고 자국·톤 고민 화면으로 넘어간다", () => {
    const ask = listenAsk();
    off = ask.off;
    expect(at(renderSearch(search("여드름 자국"), fakeData()))).toBe("/concern/tone?q=여드름 자국");
    expect(ask.texts).toEqual([]);
  });

  it("검색 예시 「여드름 자국」을 눌러도 자국·톤 고민 화면으로 간다", () => {
    const r = renderSearch("/search", fakeData());
    fireEvent.click(r.getByRole("button", { name: /고민 · 자국/ }));
    expect(at(r)).toBe("/concern/tone?q=여드름 자국");
  });

  it("「어성초 토너」처럼 제품을 찾는 말은 넘어가지 않는다", () => {
    const products = [...MANY, mk({ id: "H1", brand: "시험", displayName: "시험 어성초 토너", inci: ["정제수", "약모밀추출물"] })];
    const r = renderSearch(search("어성초 토너"), fakeData({ products }));
    expect(at(r)).toBe("/search?q=어성초 토너");
    expect(names(r.container)).toEqual(["시험 어성초 토너"]);
    expect(jumps(r.container)).toEqual([]);
  });

  it("종류를 같이 적으면(「건조 크림」) 넘어가지 않고, 고민 카드와 그 종류 제품을 보여 준다", () => {
    const r = renderSearch(search("건조 크림"));
    expect(at(r)).toBe("/search?q=건조 크림");
    expect(jumps(r.container)).toEqual(["고민건조"]);
    expect(names(r.container)).toEqual(["시험 수분 크림"]);
    fireEvent.click(r.container.querySelector(".jump")!);
    expect(at(r)).toBe("/concern/dry");
  });

  it("이름에 그 말이 든 제품이 있으면 넘어가지 않고, 고민 카드를 맨 위에 둔다", () => {
    const products = [...MANY, mk({ id: "D1", brand: "시험", displayName: "시험 건조 진정 미스트", cat: "미스트", inci: ["정제수"] })];
    const r = renderSearch(search("건조"), fakeData({ products }));
    expect(at(r)).toBe("/search?q=건조");
    expect(names(r.container)).toContain("시험 건조 진정 미스트");
  });

  it("고민을 2개 읽으면 넘어가지 않고 고민 카드 2장을 보여 준다(「건조하고 가끔 붉어져요」)", () => {
    // 고민 성분은 홈·고민 화면과 같은 함수로 센다(판테놀만 든 토너 70개도 건조 결과다). 고민 성분이 둘 든 세럼이 앞에 온다
    const products = [...MANY, mk({ id: "R1", brand: "시험", displayName: "시험 진정 세럼", cat: "세럼", inci: ["정제수", "병풀추출물", "나이아신아마이드"] })];
    const r = renderSearch(search("건조하고 가끔 붉어져요"), fakeData({ products }));
    expect(at(r)).toBe("/search?q=건조하고 가끔 붉어져요");
    expect(jumps(r.container)).toEqual(["고민건조", "고민붉은기"]);
    expect(names(r.container)).toContain("시험 진정 세럼");
    expect(names(r.container)).toContain("시험 수분 크림");
    // 줄마다 왜 맞는지와, 추천순이 무슨 기준인지 적는다
    expect(r.container.querySelector(".row .fact.good")!.textContent).toMatch(/성분 \d · /);
    r.getByText(/추천순은 이 고민 성분이 든 것 → 걸리는 성분이 없는 것 → 올리브영 인기 순서예요/);
    fireEvent.click(r.container.querySelectorAll(".jump")[1]);
    expect(at(r)).toBe("/concern/red");
  });

  it("검색 결과에 트러블 상태 고르기를 펼치지 않는다", () => {
    const products = [...MANY, mk({ id: "T1", brand: "시험", displayName: "시험 트러블 패치", cat: "패치", inci: ["정제수"] })];
    const r = renderSearch(search("트러블 패치"), fakeData({ products }));
    expect(at(r)).toBe("/search?q=트러블 패치");
    expect(r.container.querySelector(".states")).toBeNull();
    expect(jumps(r.container)).toEqual(["고민여드름·트러블"]);
    expect(names(r.container)).toEqual(["시험 트러블 패치"]);
  });
});

describe("바로 가기 카드", () => {
  it("성분 이름으로 찾으면 성분 화면으로 가는 카드가 3장까지 나온다", () => {
    const r = renderSearch(search("세라마이드"));
    expect(jumps(r.container).length).toBeGreaterThan(0);
    expect(jumps(r.container).length).toBeLessThanOrEqual(3);
    expect(jumps(r.container).every((t) => t!.startsWith("성분"))).toBe(true);
    fireEvent.click(r.container.querySelector(".jump")!);
    expect(at(r)).toMatch(/^\/ing\/세라마이드/);
  });
  it("근거 정리가 있는 성분은 한 줄 요약과 근거 세기를 같이 적는다", () => {
    const r = renderSearch(search("나이아신아마이드"), fakeData());
    const card = r.container.querySelector(".jump")!;
    expect(card.querySelector(".grade")).not.toBeNull();
    fireEvent.click(card);
    expect(at(r)).toBe("/ing/나이아신아마이드");
  });
});

describe("검색어가 없을 때", () => {
  it("결과가 나오는 예시만 보여 주고, 링크 예시는 실제로 있는 제품 주소다", () => {
    const r = renderSearch("/search");
    // MANY 에는 라운드랩·히알루론산·선크림·PDRN 이 없다
    expect(r.queryByRole("button", { name: /브랜드 \+ 종류/ })).toBeNull();
    expect(r.queryByRole("button", { name: /제품 종류/ })).toBeNull();
    // 「하얘지고 싶어」는 고민(톤)으로 읽지만 MANY 에 그 성분이 든 제품이 없어 빠진다
    expect(r.queryByRole("button", { name: /고민 · 미백/ })).toBeNull();
    r.getByRole("button", { name: /고민 · 트러블/ });
    fireEvent.click(r.getByRole("button", { name: /올리브영 링크 붙여 넣기/ }));
    expect(at(r)).toBe("/product/A000000000000");
  });
  it("실제 제품 자료에서는 모든 예시가 결과를 낸다", () => {
    const { getAllByRole } = renderSearch("/search", fakeData());
    const labels = getAllByRole("button").map((b) => b.textContent ?? "").filter((t) => t.includes(" · "));
    expect(labels.some((t) => t.startsWith("고민 · 미백"))).toBe(true);
  });
  it("종류로 둘러보기와, 올리브영에 없는 제품을 전성분으로 확인하는 길이 있다", () => {
    const r = renderSearch("/search");
    expect(hasSec("종류로 둘러보기")).toBe(true);
    r.getByRole("button", { name: "토너 70" });
    r.getByText(/전성분은 상자에 적힌 성분 전체 목록이에요/);
    fireEvent.click(r.getByRole("button", { name: "전성분으로 확인하기" }));
    expect(at(r)).toBe("/check");
  });
  it("최근 검색은 다시 누를 수 있고 지울 수 있다", () => {
    localStorage.setItem("seongbun.searches", JSON.stringify(["시험 토너"]));
    const r = renderSearch("/search");
    expect(hasSec("최근 검색")).toBe(true);
    fireEvent.click(r.getByRole("button", { name: "지우기" }));
    expect(hasSec("최근 검색")).toBe(false);
    expect(localStorage.getItem("seongbun.searches")).toBeNull();
  });
  it("공백만 넣은 검색은 빈 검색 화면이다", () => {
    const { getByText } = renderSearch("/search?q=%20%20");
    getByText("이렇게 검색해 보세요");
  });
});

describe("영어·오타·결과 없음", () => {
  let off = () => {};
  afterEach(() => off());

  it("모르는 영어 성분 이름은 성분 사전에서 한글 이름을 읽어 와 다시 찾는다", async () => {
    loadByEnglish.mockResolvedValueOnce(new Map([["ceramide np", "세라마이드엔피"]]));
    const { container, getByText } = renderSearch("/search?q=Ceramide%20NP");
    getByText(/찾은 제품이 없어요/);
    await waitFor(() => expect(names(container)).toEqual(["시험 수분 크림"]));
    expect(loadByEnglish.mock.calls[0][0]).toContain("ceramide np");
  });
  it("오타를 고쳐 찾았으면 무엇으로 찾았는지 알린다", () => {
    const { getByText, container } = renderSearch(search("쎄라마이드"));
    getByText("‘쎄라마이드’ 대신 ‘세라마이드’로 찾았어요.");
    expect(names(container)).toEqual(["시험 수분 크림"]);
  });
  it("결과가 없으면 검색어를 되읽고, 전성분으로 확인하기와 이대로 물어보기를 준다", () => {
    const ask = listenAsk();
    off = ask.off;
    const r = renderSearch(search("없는제품이름"));
    r.getByText("‘없는제품이름’으로 찾은 제품이 없어요. 전성분을 붙여 넣으면 바로 확인할 수 있어요.");
    fireEvent.click(r.getByRole("button", { name: "이대로 물어보기" }));
    expect(ask.texts).toEqual(["없는제품이름"]);
    fireEvent.click(r.getByRole("button", { name: "전성분으로 확인하기" }));
    expect(at(r)).toBe("/check");
  });
});

describe("전성분 준비 중 제품", () => {
  it("판정된 제품이 0개면 「결과 없음」보다 먼저 준비 중 제품을 보여 준다", () => {
    pendingState.list = [pend("B000000000001", "준비 수분 앰플", "세럼"), pend("B000000000002", "준비 수분 미스트", "미스트")];
    const r = renderSearch(search("준비 수분"));
    expect(hasSec("전성분 준비 중 2")).toBe(true);
    expect(r.queryByText(/찾은 제품이 없어요/)).toBeNull();
    // 판정 배지와 「맞는 점」은 그리지 않고, 바로 할 수 있는 일을 적는다
    const row = r.container.querySelector(".row")!;
    expect(row.textContent).toContain("전성분 준비 중 · 사진으로 확인할 수 있어요");
    expect(row.querySelector(".stamp, .fact.good")).toBeNull();
    fireEvent.click(row);
    expect(at(r)).toBe("/product/B000000000001");
  });
  it("판정된 제품이 있으면 그 아래에 따로 묶는다", () => {
    pendingState.list = [pend("B000000000003", "시험 토너 준비판")];
    const r = renderSearch(search("시험 토너"));
    expect(hasSec("제품 70")).toBe(true);
    expect(hasSec("전성분 준비 중 1")).toBe(true);
    const secs = [...r.container.querySelectorAll(".eyebrow span")].map((n) => n.textContent);
    expect(secs.indexOf("제품 70")).toBeLessThan(secs.indexOf("전성분 준비 중 1"));
  });
  it("이미 전성분이 있는 제품은 준비 중에 다시 넣지 않고, 준비 중도 없으면 「결과 없음」을 말한다", () => {
    pendingState.list = [pend("C1", "시험 수분 크림", "크림")];
    const r = renderSearch(search("준비 크림"));
    expect(hasSec("전성분 준비 중 1")).toBe(false);
    r.getByText(/찾은 제품이 없어요/);
  });
  it("10개씩 보이고 「더 보기」로 펼친다", () => {
    pendingState.list = Array.from({ length: 25 }, (_, i) => pend(`B${String(i).padStart(12, "0")}`, `준비 묶음 ${i}`));
    const r = renderSearch(search("준비 묶음"));
    expect(names(r.container)).toHaveLength(10);
    fireEvent.click(r.getByRole("button", { name: "더 보기 (10/25)" }));
    expect(names(r.container)).toHaveLength(25);
  });
});

describe("링크", () => {
  it("올리브영 상품 주소를 넣으면 그 제품으로 간다", () => {
    const r = renderSearch(search("https://www.oliveyoung.co.kr/store/goods/getGoodsDetail.do?goodsNo=A000000000005"));
    expect(at(r)).toBe("/product/A000000000005");
  });
  it("상품 번호만 넣어도(소문자여도) 그 제품으로 간다", () => {
    expect(at(renderSearch("/search?q=a000000000003"))).toBe("/product/A000000000003");
  });
  it("성분 비서에 없는 상품 주소면 전성분으로 확인하라고 알린다", () => {
    const r = renderSearch(search("https://www.oliveyoung.co.kr/store/goods/getGoodsDetail.do?goodsNo=A999999999999"));
    r.getByText("아직 성분 비서에 없는 제품이에요. 상세페이지의 전성분을 복사해 붙여 넣으면 바로 확인해요.");
    r.getByRole("button", { name: "전성분으로 확인하기" });
  });
  it("상품 번호를 읽을 수 없는 링크에는 「없는 제품」이 아니라 찾을 수 있는 주소를 알려 준다", () => {
    const { getByText, queryByText } = renderSearch(search("https://oy.run/abc"));
    getByText(/상품 번호가 든 올리브영 주소\(goodsNo=…\)만 찾을 수 있어요/);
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
    const { getByRole, getByText, getByTestId } = renderSearch(search("시험"));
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
  it("거르기 단추를 내놓지 않고, 고민을 고르라는 안내를 목록 위에 한 번만 적는다", () => {
    const q = search("시험");
    const off = renderSearch(q);
    // 기준이 없으면 「걸리는 성분 없는 것만」을 내놓지 않는다(안전 규칙만 본 결과다)
    expect(off.queryByRole("button", { name: /걸리는 성분 없는 것만|통과만/ })).toBeNull();
    expect(off.getAllByText(/고민을 고르면 줄마다 나한테 맞는 점을 보여 줘요/)).toHaveLength(1);
    off.getByRole("button", { name: "고민 고르기" });
    // 줄마다 같은 안내를 되풀이하지 않는다
    expect(off.container.querySelector(".list")!.textContent).not.toMatch(/내 기준을 정하면|고민을 고르면/);
    cleanup();
    const on = renderSearch(q, fakeData({ products: MANY, rules: new Set<RuleId>(["frag"]) }));
    on.getByRole("button", { name: "걸리는 성분 없는 것만 71" });
    expect(on.queryByText(/고민을 고르면 줄마다/)).toBeNull();
  });
  it("「전체」 칩은 종류 줄에 한 번만 나오고, 판정 줄은 켜고 끄는 단추 하나다", () => {
    const data = fakeData({ products: [...MANY, mk({ id: "F1", brand: "시험", displayName: "시험 향 토너", inci: ["정제수", "향료"] })], rules: new Set<RuleId>(["frag"]) });
    const { getAllByRole, getByRole, container } = renderSearch(search("시험"), data);
    expect(getAllByRole("button", { name: /^전체 / })).toHaveLength(1);
    const pass = getByRole("button", { name: "걸리는 성분 없는 것만 71" });
    expect(pass.getAttribute("aria-pressed")).toBe("false");
    fireEvent.click(pass);
    expect(pass.getAttribute("aria-pressed")).toBe("true");
    expect(names(container)).not.toContain("시험 향 토너");
    fireEvent.click(pass);
    expect(pass.getAttribute("aria-pressed")).toBe("false");
  });
  it("추천순이 무슨 기준인지 정렬 아래에 한 줄로 적고, 다른 정렬에서는 적지 않는다", () => {
    const { getByText, queryByText, getByRole } = renderSearch(search("시험"), fakeData({ products: MANY, rules: new Set<RuleId>(["frag"]) }));
    getByText("추천순은 이름이 바로 맞는 것 → 걸리는 성분이 없는 것 → 올리브영 인기 순서예요. 가격은 따지지 않아요.");
    fireEvent.change(getByRole("combobox", { name: "정렬" }), { target: { value: "price" } });
    expect(queryByText(/추천순은/)).toBeNull();
  });
  it("주소에 sort=perMl 이 있으면 ml당 가격순으로 연다(제품 화면의 「더 보기」)", () => {
    const { getByRole, container } = renderSearch(`/search?cat=${encodeURIComponent("토너")}&sort=perMl`);
    expect((getByRole("combobox", { name: "정렬" }) as HTMLSelectElement).value).toBe("perMl");
    expect(names(container)[0]).toBe("시험 토너 69번");
    // 주소로 받은 정렬은 다음 검색까지 따라가지 않는다(직접 고른 정렬만 잇는다)
    fireEvent.change(getByRole("textbox", { name: "검색" }), { target: { value: "시험" } });
    fireEvent.submit(container.querySelector("form.search")!);
    expect((getByRole("combobox", { name: "정렬" }) as HTMLSelectElement).value).toBe("best");
  });
});

describe("뒤로 왔을 때", () => {
  const q = search("시험 토너");
  it("정렬·걸리는 성분 없는 것만·더 보기로 펼친 개수가 그대로다", () => {
    const withRule = () => fakeData({ products: MANY, rules: new Set<RuleId>(["frag"]) });
    const first = renderSearch(q, withRule());
    fireEvent.change(first.getByRole("combobox", { name: "정렬" }), { target: { value: "price" } });
    fireEvent.click(first.getByRole("button", { name: /^걸리는 성분 없는 것만/ }));
    fireEvent.click(first.getByRole("button", { name: "더 보기 (30/70)" }));
    expect(names(first.container)).toHaveLength(60);
    // 제품 화면에 다녀오면 검색 화면은 새로 그려진다(같은 방문 기록 칸)
    cleanup();
    const back = renderSearch(q, withRule());
    expect((back.getByRole("combobox", { name: "정렬" }) as HTMLSelectElement).value).toBe("price");
    expect(back.getByRole("button", { name: /^걸리는 성분 없는 것만/ }).getAttribute("aria-pressed")).toBe("true");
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
    const other = renderSearch(search("시험"));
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
});

// TEST_PRODUCTS 는 위 「실제 제품 자료」 테스트가 쓴다
void TEST_PRODUCTS;

describe("검색: 웹 동작 고친 것(2026-12 재시찰)", () => {
  it("「토너」 검색에 제품 종류 이름과 같은 성분(전성분에 잘못 적힌 「토너」)을 성분 칩으로 세우지 않는다", () => {
    const products = [...MANY, mk({ id: "T1", brand: "시험", displayName: "시험 이상한 크림", cat: "크림", inci: ["정제수", "토너"] })];
    const r = renderSearch(search("토너"), fakeData({ products }));
    expect(jumps(r.container).some((j) => j?.includes("토너"))).toBe(false);
  });

  it("영문 브랜드(dalba)로 준비 중 제품도 찾는다", () => {
    pendingState.list = [{ ...pend("D9", "퍼스트 스프레이 세럼", "세럼"), brand: "달바", key: "달바퍼스트스프레이세럼세럼" }];
    const r = renderSearch(search("dalba"));
    expect(names(r.container)).toEqual(["달바 퍼스트 스프레이 세럼"]);
  });

  it("준비 중 제품에 전성분을 넣어 확인했으면, 검색 목록 줄에도 그 결과(걸리는 성분·확인했다는 말)가 남는다", () => {
    pendingState.list = [pend("P9", "확인한 토너"), pend("P8", "안 한 토너")];
    sessionStorage.setItem("seongbun.check.for.P9", JSON.stringify({ text: "정제수, 향료", inci: ["정제수", "향료"], pct: {} }));
    const r = renderSearch(search("준비"), fakeData({ products: MANY, rules: new Set<RuleId>(["frag"]) }));
    const rows = [...r.container.querySelectorAll("[aria-label='전성분 준비 중'] .row")];
    const checked = rows.find((x) => x.textContent!.includes("확인한 토너"))!;
    expect(checked.textContent).toContain("내가 넣은 전성분으로 확인했어요");
    expect(checked.querySelector(".fact.out")!.textContent).toContain("향료");
    const other = rows.find((x) => x.textContent!.includes("안 한 토너"))!;
    expect(other.textContent).toContain("전성분 준비 중");
  });
});
