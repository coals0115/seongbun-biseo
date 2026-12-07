import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, waitFor } from "@testing-library/react";
import type { RuleId } from "@core/mod.ts";
import type { IngInfo } from "../data/ingInfo";

const dict = vi.hoisted(() => ({ info: null as unknown, loading: false, failed: false }));
vi.mock("../data/ingInfo", () => ({
  useIngInfo: () => ({ info: dict.info, loading: dict.loading, failed: dict.failed }),
}));

import Ingredient from "./Ingredient";
import { ALL_RULES, fakeData, renderAt, TEST_PRODUCTS } from "./testkit";

const SALICYLIC: IngInfo = { name: "살리실릭애씨드", en: "Salicylic Acid", purpose: "각질제거제", definition: "이 원료는 방향족 산이다.", cas: null, source: "식약처" };

const base = TEST_PRODUCTS[0];
const products = [
  { ...base, id: "S1", displayName: "살리실산 2% 토너", pa: null, pct: null, fn: null, inci: ["정제수", "살리실릭애씨드"] },
  { ...base, id: "S2", displayName: "바하 토너", pa: null, pct: null, fn: null, inci: ["정제수", "글리세린", "향료", "살리실릭애씨드"] },
];
const at = (name: string, over = {}, query = "") =>
  renderAt(`/ing/${encodeURIComponent(name)}${query}`, "/ing/:name", <Ingredient />, fakeData({ products, ...over }));
const rel = (c: HTMLElement) => c.querySelector('[aria-label="나와의 관계"]')!;

beforeEach(() => {
  dict.info = SALICYLIC;
  dict.loading = false;
  dict.failed = false;
});

describe("성분 화면 /ing/:name", () => {
  it("근거 정리가 있는 성분: 한 화면에 요약 → 나와의 관계 → 근거 표 → 연구로 확인된 함량 → 제품 → 성분 사전이 다 있다", () => {
    const { getByRole, container, queryByRole } = at("살리실릭애씨드");
    getByRole("heading", { name: "살리실산(살리실릭애씨드)" });
    const text = container.textContent!;
    const order = [
      "여드름 병변(피부에 이상이 생긴 자리)을 줄이는 데 근거가 있지만",
      "고민을 고르면 나와 어떤 관계인지 알려 줘요",
      "어디에 근거가 있나요",
      "여드름이 고민이면 0.5-2% 제품에 근거가 있고",
      "연구로 확인된 함량",
      "쓸 때",
      "이 성분이 든 제품",
      "성분 사전",
    ].map((s) => text.indexOf(s));
    expect(order.every((n) => n > -1)).toBe(true);
    expect([...order].sort((a, b) => a - b)).toEqual(order);
    expect(text).toContain("0.5-2% · 0.5%와 2% 제형으로");
    // 근거를 보러 다른 화면으로 가는 버튼이 없다
    expect(queryByRole("button", { name: /근거 자세히 보기|가성비 비교 보기/ })).toBeNull();
    expect(container.querySelectorAll(".brow")).toHaveLength(5);
  });

  it("어려운 낱말(병변·위약·코크란 고찰·대조군)은 화면에서 처음 나올 때만 쉬운 말을 붙인다", () => {
    const { container } = at("살리실릭애씨드");
    const text = container.textContent!;
    for (const easy of ["병변(피부에 이상이 생긴 자리)", "위약(성분 없는 가짜 약) 대조", "코크란 고찰(여러 연구를 모아 평가한 국제 검토)은", "대조군(비교하려고 그 성분을 안 쓴 사람들)이"]) {
      expect(text.split(easy).length - 1).toBe(1);
    }
    // 문장의 사실 내용(숫자·출처)은 그대로다
    expect(text).toContain("연구 3건에서 여드름 병변 수를 줄였어요");
    expect(text).toContain("피지가 23.65% 줄었지만");
  });

  it("「이 결과를 어떻게 찾았나요」가 이 성분 주제의 설명을 연다", () => {
    const { getByRole } = at("살리실릭애씨드");
    fireEvent.click(getByRole("button", { name: "이 결과를 어떻게 찾았나요" }));
    expect(getByRole("dialog", { name: "이 결과를 어떻게 찾았나요" }).textContent).toContain("전성분에 살리실릭애씨드이 든 제품을 찾았어요");
  });

  it("목록 줄마다 그 성분의 함량(알면 숫자, 모르면 함량 모름)과 전성분 자리를 적는다", () => {
    const { container } = at("살리실릭애씨드", { rules: new Set(["frag"]) });
    const lines = [...container.querySelectorAll(".row")].map((r) => [...r.querySelectorAll(".fact")].map((n) => n.textContent));
    // 함량 줄은 걸리는 점과 따로 적는다(걸린 줄에는 배지 + 성분, 그 아래 함량)
    expect(lines).toEqual([["2% · 전성분 2번째"], ["제외향료", "함량 모름 · 전성분 4번째"]]);
    expect(container.textContent).toContain("추천순은 걸리는 성분이 없는 것 → 올리브영 인기 순서예요. 함량 순서가 아니에요.");
  });

  it("성분 사전은 접혀 있고, 펼치면 사전에 적힌 하는 일·정의·출처가 나온다", () => {
    const { getByRole, queryByText, getByText } = at("살리실릭애씨드");
    const fold = getByRole("button", { name: /성분 사전/ });
    expect(fold).toHaveAttribute("aria-expanded", "false");
    // 접힌 줄에는 쉬운 한 줄만 보인다
    getByText("묵은 각질을 떼어 내려고 넣어요");
    expect(queryByText(/이 원료는 방향족 산이다/)).toBeNull();
    fireEvent.click(fold);
    getByText(/이 원료는 방향족 산이다/);
    getByText(/각질제거제/);
    getByText("식약처");
  });
});

describe("나와의 관계", () => {
  it("고민도 기준도 없으면 고민을 고르라고 하고 「고민 고르기」를 둔다", () => {
    const { container, getByRole } = at("살리실릭애씨드");
    expect(rel(container).textContent).toContain("고민을 고르면 나와 어떤 관계인지 알려 줘요");
    expect([...rel(container).querySelectorAll("button")].map((b) => b.textContent)).toEqual(["고민 고르기", "피하고 싶은 성분에 넣기"]);
    getByRole("button", { name: "피하고 싶은 성분에 넣기" });
  });

  it("내 고민에 쓰는 성분이면 고민 이름과, 그 고민으로 본 근거 세기를 적는다", () => {
    const { container, getByRole, queryByRole } = at("살리실릭애씨드", { concerns: ["acne", "dry"] });
    const t = rel(container).textContent!;
    expect(t).toContain("내 고민 여드름·트러블에 쓰는 성분이에요");
    expect(t).toContain("여드름 병변");
    expect(t).toContain("근거 있음");
    getByRole("button", { name: "피하고 싶은 성분에 넣기" });
    expect(queryByRole("button", { name: "고민 고르기" })).toBeNull();
    expect(rel(container).querySelectorAll("button")).toHaveLength(1);
  });

  it("고민이나 기준은 있는데 이 성분과 상관없으면 그렇게 적는다", () => {
    const { container } = at("살리실릭애씨드", { concerns: ["dry"] });
    expect(rel(container).textContent).toContain("내 고민이나 피하고 싶은 것과 상관없는 성분이에요");
    const byRule = at("살리실릭애씨드", { rules: new Set<RuleId>(["frag"]) });
    expect(rel(byRule.container).textContent).toContain("내 고민이나 피하고 싶은 것과 상관없는 성분이에요");
  });

  it("내 기준에 걸리면 고민 성분이어도 걸린다는 말이 먼저고, 묶음 기준이면 빼기 버튼이 없다", () => {
    const { container, queryByRole } = at("향료", { rules: new Set<RuleId>(["frag"]), concerns: ["acne"] });
    expect(rel(container).textContent).toBe("내가 피하기로 한 성분이에요 · 향이 들어간 건 피하고 싶어요");
    expect(queryByRole("button", { name: /피하고 싶은 성분에/ })).toBeNull();
    const cut = at("변성알코올", { rules: new Set<RuleId>(["alc"]) });
    expect(rel(cut.container).textContent).toBe("내가 피하고 싶은 성분이에요 · 바르면 건조해지는 알코올은 싫어요");
  });

  it("넣기: 내가 고른 성분으로 저장하고 알린다. 저장하지 못하면 다시 누르라고 알린다", async () => {
    const setRule = vi.fn(async () => {});
    const ok = at("글리세린", { setRule, concerns: ["acne"] });
    fireEvent.click(ok.getByRole("button", { name: "피하고 싶은 성분에 넣기" }));
    expect(setRule).toHaveBeenCalledWith("x:out:글리세린", true);
    await waitFor(() => expect(document.body.textContent).toContain("피하고 싶은 성분에 넣었어요. 이 성분이 든 제품은 제외로 보여요"));
    ok.unmount();

    const fail = at("글리세린", { setRule: async () => Promise.reject(new Error("x")) });
    fireEvent.click(fail.getByRole("button", { name: "피하고 싶은 성분에 넣기" }));
    await waitFor(() => expect(document.body.textContent).toContain("저장하지 못했어요. 다시 눌러 주세요"));
  });

  it("빼기: 내가 고른 성분이면 「피하고 싶은 성분에서 빼기」가 있고, 누르면 끄고 알린다", async () => {
    const setRule = vi.fn(async () => {});
    const { container, getByRole } = at("글리세린", { setRule, rules: new Set<RuleId>(["x:out:글리세린"]) });
    expect(rel(container).textContent).toContain("내가 피하기로 한 성분이에요");
    fireEvent.click(getByRole("button", { name: "피하고 싶은 성분에서 빼기" }));
    expect(setRule).toHaveBeenCalledWith("x:out:글리세린", false);
    await waitFor(() => expect(document.body.textContent).toContain("피하고 싶은 성분에서 뺐어요"));
  });
});

describe("근거 정리가 없는 성분", () => {
  it("성분 설명(ING)이 있으면 그 한 줄과 출처만 쓰고, 근거 표와 함량 구역은 없다", () => {
    dict.info = { name: "향료", en: "Fragrance", purpose: "착향제", definition: null, cas: null, source: "식약처" };
    const { container, getByRole } = at("향료");
    getByRole("heading", { name: "향료" });
    const text = container.textContent!;
    expect(text).toContain("여러 향 원료를 한 이름으로 묶어 적은 거라, 무엇이 들었는지 알 수 없어요.");
    expect(text).toContain("식약처 기준");
    expect(text).not.toContain("어디에 근거가 있나요");
    expect(text).not.toContain("연구로 확인된 함량");
    expect(text).not.toContain("이 결과를 어떻게 찾았나요");
    expect(text).toContain("이 성분이 든 제품 1");
  });

  it("성분 설명이 없으면 사전의 「하는 일」을 쉬운 한 줄로 머리에 쓴다(접힌 사전 줄에 되풀이하지 않는다)", () => {
    dict.info = { name: "글리세린", en: "Glycerin", purpose: "보습제, 변성제", definition: "이 원료는 다가 알코올이다.", cas: null, source: "식약처" };
    const { container, getByRole } = at("글리세린");
    getByRole("heading", { name: "글리세린" });
    expect(container.querySelector(".ihead")!.textContent).toContain("수분을 붙잡아 촉촉하게 하려고 넣어요");
    expect(container.textContent!.split("수분을 붙잡아 촉촉하게 하려고 넣어요").length - 1).toBe(1);
  });

  it("사전에도 없으면 안내 문구를 쓰고 성분 사전 구역을 그리지 않는다. 든 제품이 없으면 없다고 적는다", () => {
    dict.info = null;
    const { container, queryByRole } = at("아무도모르는성분");
    const text = container.textContent!;
    expect(text).toContain("성분 사전에 아직 설명이 없는 성분이에요. 든 제품은 아래에서 볼 수 있어요.");
    expect(text).toContain("이 성분이 든 제품이 아직 없어요.");
    expect(queryByRole("button", { name: /성분 사전/ })).toBeNull();
  });

  it("사전을 읽는 중·못 읽었을 때를 구별해 적는다", () => {
    dict.info = null;
    dict.loading = true;
    expect(at("아무도모르는성분").container.textContent).toContain("성분 사전에서 찾는 중이에요.");
    dict.loading = false;
    dict.failed = true;
    expect(at("아무도모르는성분").container.textContent).toContain("성분 사전을 불러오지 못했어요. 새로고침해 주세요.");
  });
});

describe("같은 근거 정리에 묶인 성분", () => {
  it("병풀추출물: 든 제품이 있는 다른 표기만 버튼으로 낸다", () => {
    dict.info = null;
    const ps = [
      { ...base, id: "C1", pa: null, pct: null, fn: null, inci: ["정제수", "병풀추출물"] },
      { ...base, id: "C2", pa: null, pct: null, fn: null, inci: ["정제수", "마데카소사이드"] },
    ];
    const { getByRole, queryByRole } = at("병풀추출물", { products: ps });
    getByRole("heading", { name: "병풀·시카(병풀추출물)" });
    const group = getByRole("group", { name: "병풀·시카 근거 정리에 같이 묶인 성분" });
    expect([...group.querySelectorAll("button")].map((b) => b.textContent)).toEqual(["마데카소사이드"]);
    expect(queryByRole("button", { name: "아시아티코사이드" })).toBeNull();
  });
});

describe("가성비 주제(비타민C·레티놀·나이아신아마이드)", () => {
  const value = (name: string, over = {}, query = "") => {
    dict.info = null;
    return at(name, { products: TEST_PRODUCTS, ...over }, query);
  };
  const pressed = (c: HTMLElement, group: string) =>
    [...c.querySelectorAll(`[aria-label="${group}"] button[aria-pressed="true"]`)].map((b) => b.textContent);

  it("나이아신아마이드: 근거 표 아래에 가성비 비교가 있다. 함량 확인 칸 첫 제품이 더마팩토리, 함량 옆 *, 함량 모름 칸에는 ml당 계산 글이 없다", () => {
    const { container, getByText, getByRole } = value("나이아신아마이드", { rules: new Set(ALL_RULES) });
    getByRole("heading", { name: "나이아신아마이드" });
    getByText("어디에 근거가 있나요");
    getByText("나이아신아마이드 가성비 비교");

    const known = container.querySelector('[aria-label="함량 확인됨"]')!;
    expect(known).not.toBeNull();
    const first = known.querySelector(".row")!;
    expect(first.querySelector(".nm")!.textContent).toMatch(/^더마팩토리/);
    expect(first.querySelector(".fact:last-child > span:last-child")!.textContent).toBe("20%* · 나이아신아마이드");
    expect(first.querySelector(".pr small")!.textContent).toBe("190원/ml");
    // 범위 밖 * 설명이 목록 아래에 있다
    getByText(/\* 표시는 이 함량으로 시험한 연구가 없다는 뜻이에요/);

    const unknown = container.querySelector('[aria-label="함량 모름"]')!;
    expect(unknown).not.toBeNull();
    const rows = [...unknown.querySelectorAll(".row")];
    expect(rows.length).toBeGreaterThan(0);
    for (const r of rows) expect(r.querySelector(".fact:last-child > span:last-child")!.textContent).toBe("함량 모름 · 나이아신아마이드");
    // 함량 모름 설명은 실제로 읽은 제품 수로 말한다(예시 숫자 없음)
    expect(container.textContent).not.toContain("160개 중 17%");
    const total = Number(container.textContent!.match(/이 [^ ]+ 세럼 \d+개 중 (\d+)개예요/)![1]);
    // 가성비를 못 따지는 묶음은 처음에 5개만 보이고 「더 보기」로 펼친다
    expect(rows).toHaveLength(Math.min(5, total));
    if (total > 5) {
      fireEvent.click(getByRole("button", { name: `더 보기 (5/${total})` }));
      expect(unknown.querySelectorAll(".row")).toHaveLength(Math.min(35, total));
    }
  });

  it("「걸리는 성분 없는 것만」·「연구된 함량만 보기」 토글이 있다. 기준이 없으면 「안전 규칙 통과만 보기」", () => {
    const on = value("나이아신아마이드", { rules: new Set<RuleId>(["frag"]) });
    expect(on.getByRole("button", { name: "걸리는 성분 없는 것만" })).toHaveAttribute("aria-pressed", "true");
    expect(on.getByRole("button", { name: "연구된 함량만 보기" })).toHaveAttribute("aria-pressed", "false");
    on.unmount();
    const off = value("나이아신아마이드");
    expect(off.getByRole("button", { name: "안전 규칙 통과만 보기" })).toHaveAttribute("aria-pressed", "true");
  });

  it("유도체 표기로 들어오면 그 주제의 근거 표를 보이고, 가성비 비교가 그 형태로 열린다", () => {
    const { container, getByRole, getByText } = value("에틸아스코빌에텔");
    getByRole("heading", { name: "에틸아스코빌에텔" });
    getByText("비타민C · 유도체");
    getByText("비타민C 가성비 비교");
    expect(pressed(container, "형태")).toEqual(["유도체"]);
    expect(pressed(container, "종류")).toEqual(["세럼"]);
  });

  it("대표 표기(아스코빅애씨드)는 흔한 이름을 제목에 적고 순수 비타민C 형태로 연다", () => {
    const { container, getByRole } = value("아스코빅애씨드");
    getByRole("heading", { name: "비타민C(아스코빅애씨드)" });
    expect(pressed(container, "형태")).toEqual(["순수 비타민C"]);
  });

  it("그 형태가 세럼에 없으면 그 형태가 있는 종류에서 연다", () => {
    const { container } = value("레티닐팔미테이트");
    expect(pressed(container, "종류")).toEqual(["패치"]);
    expect(container.textContent).toContain("함량 모름 · 레티닐팔미테이트");
  });

  it("주소의 ?cat·?form 을 읽는다(옛 /topic/vc?cat=크림&form=유도체 에서 넘어온 주소)", () => {
    const { container } = value("아스코빅애씨드", {}, `?cat=${encodeURIComponent("크림")}&form=${encodeURIComponent("유도체")}`);
    expect(pressed(container, "종류")).toEqual(["크림"]);
    expect(pressed(container, "형태")).toEqual(["유도체"]);
  });
});
