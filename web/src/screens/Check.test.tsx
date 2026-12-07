import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, waitFor } from "@testing-library/react";
import type { RuleId } from "@core/mod.ts";

// 성분 사전은 네트워크를 쓰므로 없는 것으로 둔다
const dict = vi.hoisted(() => ({
  /** 영문명(소문자) → 한글 이름. 테스트마다 바꾼다 */
  en: {} as Record<string, string>,
  fail: false,
  info: { info: null, loading: false, failed: false } as { info: null; loading: boolean; failed: boolean },
  purposes: { purposes: [] as [string, string[]][], known: 0, loading: false, failed: false },
}));
vi.mock("../data/ingInfo", () => ({
  useIngInfo: () => dict.info,
  usePurposes: () => dict.purposes,
  loadByEnglish: async (names: string[]) => {
    if (dict.fail) throw new Error("끊김");
    return new Map(names.filter((n) => dict.en[n.toLowerCase()]).map((n) => [n, dict.en[n.toLowerCase()]]));
  },
}));

import Check, { fewKnown } from "./Check";
import Ingredient from "./Ingredient";
import { fakeData, renderAt, TEST_PRODUCTS } from "./testkit";

beforeEach(() => {
  sessionStorage.clear();
  dict.en = {};
  dict.fail = false;
  dict.info = { info: null, loading: false, failed: false };
  dict.purposes = { purposes: [], known: 0, loading: false, failed: false };
});

const paste = (r: ReturnType<typeof renderAt>, text: string) => {
  fireEvent.change(r.getByLabelText("전성분"), { target: { value: text } });
  fireEvent.click(r.getByRole("button", { name: "내 기준으로 확인하기" }));
};

describe("전성분 확인 /check", () => {
  it("향료가 든 전성분은 향료 기준을 켠 사람에게 제외로 나온다", () => {
    const { getByLabelText, getByRole, getByText, getAllByText } = renderAt(
      "/check",
      "/check",
      <Check />,
      fakeData({ rules: new Set<RuleId>(["frag"]) }),
    );
    fireEvent.change(getByLabelText("전성분"), { target: { value: "전성분: 정제수, 글리세린, 향료, 리모넨" } });
    fireEvent.click(getByRole("button", { name: "내 기준으로 확인하기" }));
    getByText("제외 기준에 걸렸어요");
    getByText("전성분 4개");
    expect(getAllByText("향료").length).toBeGreaterThan(0);
  });

  it("기준이 없으면 통과이고, 내 기준을 정하라고 안내한다", () => {
    const { getByRole, getByText } = renderAt("/check", "/check", <Check />, fakeData());
    fireEvent.click(getByRole("button", { name: "예시로 해 보기" }));
    getByText("내 기준을 통과했어요");
    getByRole("button", { name: "내 기준 정하기" });
  });

  it("성분으로 읽을 수 없는 글은 안내를 보여 준다", () => {
    const { getByLabelText, getByRole, getByText } = renderAt("/check", "/check", <Check />, fakeData());
    fireEvent.change(getByLabelText("전성분"), { target: { value: "이거 좋아요?" } });
    fireEvent.click(getByRole("button", { name: "내 기준으로 확인하기" }));
    getByText(/성분을 나누지 못했어요/);
  });

  it("띄어 쓴 이름·옛 표기도 내 기준에 걸리고, 적힌 이름 그대로 보여 준다", () => {
    const r = renderAt("/check", "/check", <Check />, fakeData({ rules: new Set<RuleId>(["alc", "silicone", "talc"]) }));
    paste(r, "정제수, 변성 알코올, 디메치콘, 탈크");
    r.getByText("감점 기준에 걸렸어요");
    for (const n of ["변성 알코올", "디메치콘", "탈크"]) {
      expect(r.getByRole("button", { name: `${n}, 감점 기준` })).toBeInTheDocument();
    }
  });

  it("영문 전성분은 한글 이름으로 바꿔서 판정하고, 몇 개를 찾았는지 알린다. 못 찾은 이름은 그대로 흐리게 둔다", async () => {
    dict.en = {
      water: "정제수",
      "alcohol denat": "변성알코올",
      fragrance: "향료",
      "citrus limon (lemon) peel oil": "레몬껍질오일",
      dimethicone: "다이메티콘",
    };
    const r = renderAt("/check", "/check", <Check />, fakeData({ rules: new Set<RuleId>(["frag", "alc"]) }));
    // 낱말이 다섯 개인 영문 이름(Citrus Limon (Lemon) Peel Oil)도 한 성분으로 읽는다
    paste(r, "Ingredients: Water (Aqua), Alcohol Denat., Fragrance (Parfum), Citrus Limon (Lemon) Peel Oil, Dimethicone, Mystery Extract");
    // 바꾸기 전에는 통과라고 말하지 않는다
    r.getByText(/한글 이름으로 바꾸는 중이에요/);
    expect(r.queryByText("내 기준을 통과했어요")).toBeNull();
    await r.findByText(/영문 전성분을 한글 이름으로 바꿔서 확인했어요. 6개 중 5개를 찾았어요/);
    r.getByText("제외 기준에 걸렸어요");
    r.getByRole("button", { name: "향료, 제외 기준" });
    r.getByRole("button", { name: "레몬껍질오일, 제외 기준" });
    r.getByText("전성분 6개");
    r.getByRole("button", { name: "변성알코올, 감점 기준" });
    const dim = r.getByRole("button", { name: "Mystery Extract, 한글 이름을 못 찾았어요" });
    expect(dim.style.opacity).toBe("0.5");
    expect(r.getByRole("button", { name: "정제수" }).style.opacity).toBe("");
  });

  it("영문 이름을 못 바꾸면(사전 요청 실패) 그대로 판정하고 놓쳤을 수 있다고 알린다", async () => {
    dict.fail = true;
    const r = renderAt("/check", "/check", <Check />, fakeData({ rules: new Set<RuleId>(["frag"]) }));
    paste(r, "Water, Glycerin, Fragrance");
    await r.findByText(/영문 이름을 한글 이름으로 바꾸지 못했어요/);
    r.getByText("전성분 3개");
  });

  it("한글 전성분은 사전에 영문명을 묻지 않는다", () => {
    const r = renderAt("/check", "/check", <Check />, fakeData());
    paste(r, "정제수, 글리세린, Aqua, 판테놀");
    r.getByText("전성분 4개");
    expect(r.queryByText(/영문 전성분/)).toBeNull();
  });

  it("글은 20,000자까지만 받고, 성분이 300개를 넘으면 앞 300개만 판정한다고 알린다", () => {
    const r = renderAt("/check", "/check", <Check />, fakeData({ rules: new Set<RuleId>(["frag"]), products: [] }));
    const many = Array.from({ length: 320 }, (_, i) => `성분${i}`);
    paste(r, [...many.slice(0, 310), "향료", ...many.slice(310)].join(", "));
    r.getByText("성분이 321개라 앞 300개만 확인했어요.");
    r.getByText("전성분 300개");
    // 301번째 뒤에 있는 향료는 보지 않았다
    r.getByText("내 기준을 통과했어요");

    const box = r.getByLabelText("전성분") as HTMLTextAreaElement;
    fireEvent.change(box, { target: { value: "가".repeat(25000) } });
    expect(box.value.length).toBe(20000);
    r.getByText("글이 길어서 앞 20,000자만 남겼어요.");
  });

  it("성분 설명 시트: 사전 요청이 실패하면 「없는 성분」이 아니라 불러오지 못했다고 말한다", () => {
    const r = renderAt("/check", "/check", <Check />, fakeData());
    paste(r, "정제수, 아무도모르는성분, 글리세린");
    fireEvent.click(r.getByRole("button", { name: "아무도모르는성분" }));
    r.getByText("성분 사전에 아직 설명이 없는 성분이에요.");
    fireEvent.click(r.getByRole("button", { name: "닫기" }));
    dict.info = { info: null, loading: false, failed: true };
    fireEvent.click(r.getByRole("button", { name: "아무도모르는성분" }));
    r.getByText(/성분 사전을 불러오지 못했어요/);
    expect(r.queryByText("성분 사전에 아직 설명이 없는 성분이에요.")).toBeNull();
  });

  it("성분 구성: 사전 요청이 실패하면 말없이 사라지지 않고 한 줄로 알린다", async () => {
    dict.purposes = { purposes: [], known: 0, loading: false, failed: true };
    const r = renderAt("/check", "/check", <Check />, fakeData());
    paste(r, "정제수, 글리세린, 판테놀");
    await waitFor(() => r.getByText("성분 구성"));
    r.getByText(/성분 사전을 불러오지 못했어요/);
  });
});

describe("성분 화면 /ing/:name", () => {
  it("그 성분이 든 제품을 보여 주고, 피할 성분에 넣으면 setRule 을 부른다", () => {
    const calls: [string, boolean][] = [];
    const n = TEST_PRODUCTS.filter((p) => p.inci.includes("나이아신아마이드")).length;
    const { getByRole, getByText } = renderAt(
      `/ing/${encodeURIComponent("나이아신아마이드")}`,
      "/ing/:name",
      <Ingredient />,
      fakeData({
        setRule: async (id, on) => {
          calls.push([id, on]);
        },
      }),
    );
    getByRole("heading", { name: "나이아신아마이드" });
    getByText(String(n));
    fireEvent.click(getByRole("button", { name: "피할 성분에 넣기" }));
    expect(calls).toEqual([["x:out:나이아신아마이드", true]]);
  });

  it("내가 넣은 피할 성분이면 빼기 버튼이 나온다", () => {
    const { getByRole } = renderAt(
      `/ing/${encodeURIComponent("판테놀")}`,
      "/ing/:name",
      <Ingredient />,
      fakeData({ rules: new Set<RuleId>(["x:cut:판테놀"]) }),
    );
    getByRole("button", { name: "피할 성분에서 빼기" });
  });
});

describe("전성분이 아닌 글 걸러 내기", () => {
  const known = new Set(["정제수", "글리세린", "향료", ...Array.from({ length: 300 }, (_, i) => `성분${i}`)]);
  it("아는 성분 이름이 거의 없으면 전성분이 아닌 글로 본다", () => {
    expect(fewKnown(["배송이 빨라요", "촉촉하고 좋아요", "재구매 의사 있음", "향은 별로"], known)).toBe(true);
    expect(fewKnown(["정제수", "글리세린", "처음 보는 성분"], known)).toBe(false);
  });
  it("아는 이름 목록이 작으면(제품을 못 읽었으면) 판단하지 않는다", () => {
    expect(fewKnown(["아무", "글이나"], new Set(["정제수"]))).toBe(false);
  });
});
