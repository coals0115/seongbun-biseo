import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent } from "@testing-library/react";
import type { IngInfo } from "../data/ingInfo";

const dict = vi.hoisted(() => ({
  info: { info: null, loading: false, failed: false } as { info: unknown; loading: boolean; failed: boolean },
  purposes: { purposes: [] as [string, string[]][], known: 0, loading: false, failed: false },
}));
vi.mock("../data/ingInfo", () => ({ useIngInfo: () => dict.info, usePurposes: () => dict.purposes }));

import { IngredientSheet } from "./IngredientSheet";
import { PurposeSummary } from "./PurposeSummary";
import { fakeData, renderAt } from "../screens/testkit";

const SRC = "식품의약품안전처 화장품 원료성분정보 · 하는 일은 EU CosIng";
const info = (over: Partial<IngInfo>): IngInfo => ({ name: "", en: null, purpose: null, definition: null, cas: null, source: SRC, ...over });
const open = (name: string) => renderAt("/", "/", <IngredientSheet name={name} onClose={() => {}} />, fakeData());

beforeEach(() => {
  dict.info = { info: null, loading: false, failed: false };
  dict.purposes = { purposes: [], known: 0, loading: false, failed: false };
});

describe("성분 설명 시트", () => {
  it("1,2-헥산다이올: 쉬운 한 줄을 맨 위에, 사전 원문(「이 원료는 …이다」)과 출처는 「자세히」를 눌러야 보인다", () => {
    dict.info.info = info({ name: "1,2-헥산다이올", en: "1,2-Hexanediol", purpose: "용제", definition: "이 원료는 유기화합물이다." });
    const r = open("1,2-헥산다이올");
    r.getByText("다른 성분을 녹이려고 넣어요");
    expect(r.queryByText(/이 원료는/)).toBeNull();
    expect(r.queryByText(SRC)).toBeNull();
    fireEvent.click(r.getByRole("button", { name: "자세히" }));
    r.getByText(/이 원료는 유기화합물이다/);
    r.getByText("사전에 적힌 하는 일(원문): 용제");
    r.getByText(SRC);
  });

  it("「자세히」 안에서도 쉬운 말이 먼저고, 사전 원문(영어 기능 이름을 옮긴 말·정의)은 그 뒤에 「원문」이라고 적는다", () => {
    dict.info.info = info({ name: "아무산", purpose: "비듬방지제, 각질제거제, 마스킹제", definition: "이 원료는 방향족 산이다." });
    const r = open("아무산");
    fireEvent.click(r.getByRole("button", { name: "자세히" }));
    const texts = [...r.container.ownerDocument.querySelectorAll(".ing-small")].map((e) => e.textContent ?? "");
    const easy = texts.findIndex((t) => t.startsWith("하는 일: 묵은 각질을 떼어 내려고 넣어요. 원료 냄새를 가리려고 넣어요."));
    const rawP = texts.findIndex((t) => t === "사전에 적힌 하는 일(원문): 비듬방지제, 각질제거제, 마스킹제");
    const rawD = texts.findIndex((t) => t === "사전의 정의(원문): 이 원료는 방향족 산이다.");
    expect(easy).toBeGreaterThanOrEqual(0);
    expect(rawP).toBeGreaterThan(easy);
    expect(rawD).toBeGreaterThan(easy);
    // 머리카락용 일은 쉬운 말 줄에 「머리카락용 제품에서」라고 밝힌다
    expect(texts[easy]).toContain("머리카락용 제품에서 비듬을 줄이려고 넣어요.");
  });

  it("멘톨: 얼굴 제품에서 뜻이 적은 일(변성제)은 요약 줄에서 빼고, 「먹지 못하게」라고 쓰지 않는다", () => {
    dict.info.info = info({ name: "멘톨", purpose: "청량제, 마스킹제, 변성제" });
    const r = open("멘톨");
    r.getByText("시원한 느낌을 주려고 넣어요");
    r.getByText("이런 일로도 넣어요: 냄새 가리기");
    expect(r.queryByText(/먹지 못하게/)).toBeNull();
    fireEvent.click(r.getByRole("button", { name: "자세히" }));
    expect(r.queryByText(/먹지 못하게/)).toBeNull();
  });

  it("판테놀: 근거 요약을 그대로 쓰고, 「이 원료는 알코올이다」는 처음 화면에 없다. 머리카락용 일은 따로 적는다", () => {
    dict.info.info = info({ name: "판테놀", en: "Panthenol", purpose: "대전방지제, 헤어컨디셔닝제, 피부컨디셔닝제", definition: "이 원료는 알코올이다." });
    const r = open("판테놀");
    r.getByText(/보습하려고 넣는 성분이에요/);
    expect(r.queryByText(/알코올이다/)).toBeNull();
    expect(r.queryByText(/대전방지제/)).toBeNull();
    r.getByText("제품에서 하는 일: 촉촉하게");
    r.getByText("머리카락용 제품에서는: 머릿결 정돈, 정전기 줄이기");
  });

  it("살리실릭애씨드(근거 요약이 없을 때의 모양): 하는 일이 여럿이면 앞의 것을 크게, 나머지는 한 줄로", () => {
    dict.info.info = info({ name: "아무산", purpose: "비듬방지제, 헤어컨디셔닝제, 각질제거제, 마스킹제, 보존제, 피부컨디셔닝제", definition: "이 원료는 방향족 산이다." });
    const r = open("아무산");
    r.getByText("묵은 각질을 떼어 내려고 넣어요");
    r.getByText("이런 일로도 넣어요: 촉촉하게, 변질 막기, 냄새 가리기");
    r.getByText("머리카락용 제품에서는: 머릿결 정돈, 비듬 줄이기");
  });

  it("「하는 일」이 없는 향 오일: 이름 끝말로 한 줄을 만들고, 왜 넣는지는 모른다고 적는다", () => {
    dict.info.info = info({ name: "광곽향오일", definition: "이 원료는 광곽향 Pogostemon patchouli의 전초에서 얻은 휘발성 오일이다.", source: "식품의약품안전처 화장품 원료성분정보" });
    const r = open("광곽향오일");
    r.getByText("향이 나는 식물 오일(에센셜오일)이에요.");
    r.getByText("왜 넣는지는 성분 사전에 아직 설명이 없어요.");
    expect(r.queryByText(/휘발성 오일이다/)).toBeNull();
  });

  it("「하는 일」도 없고 이름으로도 알 수 없으면 지어내지 않고 설명이 없다고 적는다", () => {
    dict.info.info = info({ name: "하이드로제네이티드레시틴", definition: "이 원료는 레시틴을 수소 첨가한 것이다." });
    const r = open("하이드로제네이티드레시틴");
    r.getByText(/쉬운 설명이 아직 없어요/);
    fireEvent.click(r.getByRole("button", { name: "자세히" }));
    r.getByText(/레시틴을 수소 첨가한 것이다/);
  });

  it("근거 정리가 있는 성분: 제목에 흔한 이름을 먼저 적고, 쉬운 한 줄 아래에 근거 정리의 한 줄과 근거 세기를 붙인다", () => {
    dict.info.info = info({ name: "살리실릭애씨드", purpose: "각질제거제", definition: "이 원료는 방향족 산이다." });
    const r = open("살리실릭애씨드");
    r.getByRole("dialog", { name: "살리실산(살리실릭애씨드)" });
    r.getByText("묵은 각질을 떼어 내려고 넣어요");
    r.getByText("여드름 병변(피부에 이상이 생긴 자리)을 줄이는 데 근거가 있지만 근거의 질은 높지 않아요.");
    r.getByText("근거 있음");
    r.getByRole("button", { name: "근거와 이 성분이 든 제품 보기" });
  });

  it("성분 설명이 근거 세기까지 말한 성분(나이아신아마이드)은 근거 정리의 한 줄을 되풀이하지 않는다", () => {
    const r = open("나이아신아마이드");
    r.getByText(/2-5%에서 피지와 붉은기를 줄인다는 게 임상시험으로 확인됐어요/);
    expect(r.queryByText("피지와 붉은기를 줄이는 데 근거가 있는 성분이에요.")).toBeNull();
  });

  it("내 기준에 걸리는 성분은 걸린 기준을 내 말로 적는다(제외는 피하기로 한, 감점은 피하고 싶은)", () => {
    const at = (name: string, rules: string[]) =>
      renderAt("/", "/", <IngredientSheet name={name} onClose={() => {}} />, fakeData({ rules: new Set(rules) as never }));
    const out = at("향료", ["frag"]);
    out.getByText("내가 피하기로 한 성분이에요 · 향이 들어간 건 피하고 싶어요");
    out.getByRole("button", { name: "이 성분이 든 제품 보기" });
    out.unmount();
    at("변성알코올", ["alc"]).getByText("내가 피하고 싶은 성분이에요 · 바르면 건조해지는 알코올은 싫어요");
  });

  it("사전에 없는 성분은 「자세히」가 없고, 사전에 없다고 적는다", () => {
    const r = open("아무도모르는성분");
    r.getByText("성분 사전에 아직 설명이 없는 성분이에요.");
    expect(r.queryByRole("button", { name: "자세히" })).toBeNull();
  });
});

describe("성분 구성", () => {
  const set = () => {
    dict.purposes = {
      purposes: [
        ["피부컨디셔닝제", ["글리세린", "판테놀", "알란토인"]],
        ["점도조절제", ["잔탄검", "카보머"]],
        ["헤어컨디셔닝제", ["판테놀", "살리실릭애씨드"]],
        ["마스킹제", ["살리실릭애씨드"]],
        ["대전방지제", ["판테놀"]],
      ],
      known: 6,
      loading: false,
      failed: false,
    };
  };
  const show = (onPick = (_: string) => {}) =>
    renderAt("/", "/", <PurposeSummary inci={["글리세린", "판테놀", "알란토인", "잔탄검", "카보머", "살리실릭애씨드"]} onPick={onPick} />, fakeData());

  // 묶음 D 가 성분 구성을 전성분 구역(이미 펼친 곳) 안으로 옮기면서 따로 접지 않게 바꿨다
  it("쉬운 묶음 이름의 칩으로 보여 준다(사전 이름·머리카락용 기능 이름은 안 보인다)", () => {
    set();
    const r = show();
    r.getByRole("group", { name: "하는 일별 성분 수" });
    expect(r.queryByText(/피부컨디셔닝제|헤어컨디셔닝제|대전방지제/)).toBeNull();
    r.getByText("전성분 6개 중 성분 사전에서 하는 일을 찾은 6개를 셌어요. 한 성분이 여러 일을 하면 각각 세요.");
  });

  it("머리카락용 기능은 「그 밖에」로 모인다. 칩을 누르면 쉬운 설명과 성분이 나온다", () => {
    set();
    const picked: string[] = [];
    const r = show((n) => picked.push(n));
    expect(r.getByRole("button", { name: "촉촉하게 3" })).toBeTruthy();
    expect(r.getByRole("button", { name: "그 밖에 2" })).toBeTruthy();
    expect(r.queryByRole("button", { name: /헤어|머릿결|정전기/ })).toBeNull();
    fireEvent.click(r.getByRole("button", { name: "질감 잡기 2" }));
    r.getByText("질감을 묽거나 되게 맞추려고 넣어요.");
    fireEvent.click(r.getByRole("button", { name: "잔탄검" }));
    expect(picked).toEqual(["잔탄검"]);
    fireEvent.click(r.getByRole("button", { name: "그 밖에 2" }));
    r.getByText(/성분 사전에 머리카락용 제품에서 하는 일이나 드문 일만 적힌 성분이에요: 헤어컨디셔닝제, 대전방지제/);
  });
});
