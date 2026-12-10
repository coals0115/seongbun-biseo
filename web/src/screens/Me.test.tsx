import { describe, expect, it, vi } from "vitest";
import { fireEvent, within } from "@testing-library/react";
import { judge, type RuleId } from "@core/mod.ts";
import Me from "./Me";
import { fakeData, renderAt, TEST_PRODUCTS } from "./testkit";

describe("내 피부 /me", () => {
  it("「향이 들어간 건 피하고 싶어요」를 켜면 setRule(frag, true)", () => {
    const setRule = vi.fn(async () => {});
    const { getByRole } = renderAt("/me", "/me", <Me />, fakeData({ setRule }));
    const sw = getByRole("switch", { name: /향이 들어간 건 피하고 싶어요/ });
    expect(sw).toHaveAttribute("aria-checked", "false");
    fireEvent.click(sw);
    expect(setRule).toHaveBeenCalledWith("frag", true);
  });

  it("제목은 「내 피부」고 첫 구역이 내 고민이다. 피부 타입 칸은 없다", () => {
    const setSkin = vi.fn(async () => {});
    const { getByRole, queryByRole, queryByText, container } = renderAt("/me", "/me", <Me />, fakeData({ setSkin, skin: "건성" }));
    expect(getByRole("heading", { level: 1 }).textContent).toBe("내 피부");
    expect(container.querySelector("main .note")!.textContent).toBe("여기서 고른 대로 모든 화면의 제품을 다시 판정해요");
    expect(queryByText("피부 타입")).toBeNull();
    for (const t of ["건성", "중성", "복합성", "지성"]) expect(queryByRole("button", { name: t })).toBeNull();
    const titles = [...container.querySelectorAll("main .eyebrow > span, main .fold-h > span:first-child")].map((e) => e.textContent!.replace(/ \d+$/, ""));
    expect(titles).toEqual(["내 고민", "피하고 싶은 것", "더 골라서 피하기 · 0개 켬", "내가 고른 성분", "항상 보는 안전 규칙", "판정 보는 법"]);
    // 내 고민: 칩 8개와 직접 적기
    expect(within(getByRole("group", { name: "내 고민" })).getAllByRole("button")).toHaveLength(8);
    getByRole("button", { name: "고민 넣기" });
  });

  it("「더 골라서 피하기」는 접혀 있고 켠 수를 적는다. 펼치면 스위치 8개가 나온다", () => {
    const { getAllByRole, getByRole, getByText } = renderAt(
      "/me",
      "/me",
      <Me />,
      fakeData({ rules: new Set<RuleId>(["paraben", "peg", "frag"]) }),
    );
    // 처음에는 피하고 싶은 것 4개만 보인다
    expect(getAllByRole("switch")).toHaveLength(4);
    const fold = getByRole("button", { name: /더 골라서 피하기 · 2개 켬/ });
    expect(fold).toHaveAttribute("aria-expanded", "false");
    fireEvent.click(fold);
    expect(getAllByRole("switch")).toHaveLength(12);
    getByText("해로운 성분이라는 뜻이 아니에요. 피하고 싶은 사람만 켜면 그 성분이 든 제품을 감점으로 보여 줘요.");
    expect(getByRole("switch", { name: "파라벤 감점" })).toHaveAttribute("aria-checked", "true");
  });

  it("안전 규칙 칸은 스위치가 없고 잠금 표시", () => {
    const { getByText } = renderAt("/me", "/me", <Me />, fakeData());
    const lock = getByText("스테로이드 제외").closest(".sw")!;
    expect(lock).toHaveClass("locked");
    expect(lock.getAttribute("role")).toBeNull();
    expect(lock.textContent).toContain("항상 켜져 있어요");
  });

  it("켠 규칙은 aria-checked 로 보이고, 끄면 setRule(id, false)", () => {
    const setRule = vi.fn(async () => {});
    const { getByRole } = renderAt(
      "/me",
      "/me",
      <Me />,
      fakeData({ rules: new Set<RuleId>(["alc"]), setRule }),
    );
    const sw = getByRole("switch", { name: /바르면 건조해지는 알코올은 싫어요/ });
    expect(sw).toHaveAttribute("aria-checked", "true");
    fireEvent.click(sw);
    expect(setRule).toHaveBeenCalledWith("alc", false);
  });

  it("여드름 고민을 켜면 「모공 막는 성분 감점」도 같이 켜고, 켰다고 알린다", async () => {
    const setRule = vi.fn(async () => {});
    const setConcerns = vi.fn(async () => {});
    const { getByRole, findByText } = renderAt("/me", "/me", <Me />, fakeData({ setRule, setConcerns }));
    fireEvent.click(getByRole("button", { name: "여드름·트러블" }));
    expect(setConcerns).toHaveBeenCalledWith(["acne"]);
    expect(setRule).toHaveBeenCalledWith("come", true);
    await findByText("모공 막는 성분 감점도 같이 켰어요. 내 피부에서 끌 수 있어요.");
  });

  it("고민 칩이 기준을 같이 켜서 판정이 바뀌면, 스위치를 누르지 않았어도 바뀐 제품 수를 알린다", async () => {
    const before = fakeData({ concerns: [] });
    const hit = TEST_PRODUCTS.filter((p) => judge(p, new Set<RuleId>()).level !== judge(p, new Set<RuleId>(["come"])).level);
    expect(hit.length).toBeGreaterThan(0);
    const { rerenderWith, findByText, getByRole } = renderAt("/me", "/me", <Me />, before);
    // 이 화면에서 고민 칩을 눌렀다(저장이 끝나 기준이 바뀌어 들어온다)
    fireEvent.click(getByRole("button", { name: "여드름·트러블" }));
    rerenderWith(fakeData({ concerns: ["acne"], rules: new Set<RuleId>(["come"]) }));
    await findByText(`판정이 바뀐 제품이 ${hit.length}개 있어요`);
  });

  it("화면을 열기만 했을 때 저장된 기준을 늦게 읽어 와도 「판정이 바뀐 제품」 알림을 띄우지 않는다", async () => {
    const { rerenderWith, queryByText } = renderAt("/me", "/me", <Me />, fakeData({ concerns: [] }));
    rerenderWith(fakeData({ concerns: ["dry", "red"], rules: new Set<RuleId>(["frag", "alc"]) }));
    await new Promise((r) => setTimeout(r, 20));
    expect(queryByText(/판정이 바뀐 제품/)).toBeNull();
  });

  it("붉은기를 고르면 향 피하기를 같이 켜고, 켰다고 알린다", async () => {
    const setRule = vi.fn(async () => {});
    const { getByRole, findByText } = renderAt("/me", "/me", <Me />, fakeData({ setRule }));
    fireEvent.click(getByRole("button", { name: "붉은기" }));
    expect(setRule).toHaveBeenCalledWith("frag", true);
    await findByText("향료·착향제·에센셜오일 제외도 같이 켰어요. 내 피부에서 끌 수 있어요.");
  });

  it("「트러블이 덜 나게 고르고 싶어요」 스위치는 여드름·트러블 고민과 묶여 있다", () => {
    const setRule = vi.fn(async () => {});
    const setConcerns = vi.fn(async () => {});
    const a = renderAt("/me", "/me", <Me />, fakeData({ setRule, setConcerns, concerns: ["dry"] }));
    fireEvent.click(a.getByRole("switch", { name: "트러블이 덜 나게 고르고 싶어요" }));
    expect(setRule).toHaveBeenCalledWith("come", true);
    expect(setConcerns).toHaveBeenCalledWith(["acne", "dry"]);
    a.unmount();
    const b = renderAt("/me", "/me", <Me />, fakeData({ setRule, setConcerns, concerns: ["acne", "dry"], rules: new Set<RuleId>(["come"]) }));
    fireEvent.click(b.getByRole("switch", { name: "트러블이 덜 나게 고르고 싶어요" }));
    expect(setRule).toHaveBeenLastCalledWith("come", false);
    expect(setConcerns).toHaveBeenLastCalledWith(["dry"]);
  });

  it("「넣기」는 첫 추천이 아니라 입력한 글 그대로 넣는다", () => {
    const setRule = vi.fn(async () => {});
    const { getByLabelText, getByRole } = renderAt("/me", "/me", <Me />, fakeData({ setRule }));
    // 「글라이콜」이 든 성분은 많지만(부틸렌글라이콜 등) 그 가운데 하나를 대신 넣지 않는다
    fireEvent.change(getByLabelText("피할 성분 이름"), { target: { value: "글라이콜" } });
    fireEvent.click(getByRole("button", { name: "넣기" }));
    expect(setRule).toHaveBeenCalledTimes(1);
    expect(setRule).toHaveBeenCalledWith("x:out:글라이콜", true);
  });

  it("「넣기」: 띄어쓰기만 다른 같은 이름이 제품 전성분에 있으면 그 이름으로 넣고, 추천을 누르면 그 추천을 넣는다", () => {
    const setRule = vi.fn(async () => {});
    const name = TEST_PRODUCTS.flatMap((p) => p.inci).find((i) => i === "부틸렌글라이콜")!;
    const { getByLabelText, getByRole, getAllByRole } = renderAt("/me", "/me", <Me />, fakeData({ setRule }));
    fireEvent.change(getByLabelText("피할 성분 이름"), { target: { value: "부틸렌 글라이콜" } });
    fireEvent.click(getByRole("button", { name: "넣기" }));
    expect(setRule).toHaveBeenLastCalledWith(`x:out:${name}`, true);

    fireEvent.change(getByLabelText("피할 성분 이름"), { target: { value: "나이아신" } });
    fireEvent.click(getAllByRole("button", { name: /^나이아신아마이드 · 제품/ })[0]);
    expect(setRule).toHaveBeenLastCalledWith("x:out:나이아신아마이드", true);
  });

  it("이미 넣어 둔 성분은 다시 넣지 않는다(표기만 다른 것도)", async () => {
    const setRule = vi.fn(async () => {});
    const { getByLabelText, getByRole, findByText } = renderAt(
      "/me",
      "/me",
      <Me />,
      fakeData({ setRule, rules: new Set<RuleId>(["x:out:다이메티콘"]) }),
    );
    fireEvent.change(getByLabelText("피할 성분 이름"), { target: { value: "디메치콘" } });
    fireEvent.click(getByRole("button", { name: "넣기" }));
    await findByText("이미 넣어 둔 성분이에요");
    expect(setRule).not.toHaveBeenCalled();
  });

  it("내가 고른 성분: 제외 ↔ 감점으로 바꾸고, 뺄 수 있다", async () => {
    const setRule = vi.fn(async () => {});
    const { getByRole, getByText } = renderAt(
      "/me",
      "/me",
      <Me />,
      fakeData({ setRule, rules: new Set<RuleId>(["x:out:다이메티콘"]) }),
    );
    getByText("있으면 제외");
    expect(getByText("내가 고른 성분").closest(".eyebrow")!.textContent).toBe("내가 고른 성분 1");
    fireEvent.click(getByRole("button", { name: "감점으로 바꾸기" }));
    await Promise.resolve();
    await Promise.resolve();
    expect(setRule.mock.calls).toEqual([["x:out:다이메티콘", false], ["x:cut:다이메티콘", true]]);
    fireEvent.click(getByRole("button", { name: "다이메티콘 빼기" }));
    expect(setRule).toHaveBeenLastCalledWith("x:out:다이메티콘", false);
  });

  it("스위치를 누르면 저장을 먼저 부르고, 판정이 바뀐 제품 수는 그 뒤에 세어 알린다", async () => {
    const order: string[] = [];
    const setRule = vi.fn(async () => {
      order.push("setRule");
    });
    const n = TEST_PRODUCTS.filter((p) => p.inci.some((i) => i === "향료" || i === "리모넨")).length;
    expect(n).toBeGreaterThan(0);
    const { getByRole, findByText, queryByText } = renderAt("/me", "/me", <Me />, fakeData({ setRule }));
    fireEvent.click(getByRole("switch", { name: /향이 들어간 건 피하고 싶어요/ }));
    // 누른 그 자리에서는 저장만 불렀고, 아직 세지 않았다
    expect(order).toEqual(["setRule"]);
    expect(queryByText(/판정이 바뀐 제품/)).toBeNull();
    await findByText(/판정이 바뀐 제품이 \d+개 있어요/);
  });

  it("글자를 누르면 스위치는 그대로고 설명이 펼쳐진다. 스위치만 켜고 끈다", () => {
    const setRule = vi.fn(async () => {});
    const { getByRole, queryByText, getByText } = renderAt("/me", "/me", <Me />, fakeData({ setRule }));
    fireEvent.click(getByRole("button", { name: /더 골라서 피하기/ }));
    const label = getByRole("button", { name: /^파라벤 감점/ });
    expect(label).toHaveAttribute("aria-expanded", "false");
    expect(queryByText(/이름이 「파라벤」으로 끝나는 성분을 찾아요/)).toBeNull();
    fireEvent.click(label);
    expect(setRule).not.toHaveBeenCalled();
    expect(label).toHaveAttribute("aria-expanded", "true");
    getByText(/이름이 「파라벤」으로 끝나는 성분을 찾아요/);
    expect(getByRole("switch", { name: "파라벤 감점" })).toHaveAttribute("aria-checked", "false");
    fireEvent.click(getByRole("switch", { name: "파라벤 감점" }));
    expect(setRule).toHaveBeenCalledWith("paraben", true);
    // 다시 누르면 접힌다
    fireEvent.click(label);
    expect(queryByText(/이름이 「파라벤」으로 끝나는 성분을 찾아요/)).toBeNull();
  });

  it("골라 켜는 기준 8개는 이름을 되풀이하지 않고 무엇인지를 한 줄로 적는다(해롭다고 단정하지 않는다)", () => {
    const { getAllByRole, getByRole } = renderAt("/me", "/me", <Me />, fakeData());
    fireEvent.click(getByRole("button", { name: /더 골라서 피하기/ }));
    const rows = getAllByRole("button", { expanded: false }).filter((b) => b.classList.contains("sw-txt")).slice(4);
    expect(rows).toHaveLength(8);
    for (const row of rows) {
      const small = row.querySelector("small")!.textContent!;
      expect(small).not.toMatch(/피하고 싶을 때$/);
      expect(small).toMatch(/이에요|예요|넣어요/);
      expect(small).not.toMatch(/해롭|해로운|유해|위험/);
      fireEvent.click(row);
      // 펼치면 누가 왜 피하는지가 나온다
      expect(row.closest(".sw")!.parentElement!.querySelector("p.note")!.textContent).toMatch(/피해요|피하는 사람|켜요/);
    }
  });

  it("피하고 싶은 것 4개는 내 말투 문구로 적고, 글자를 누르면 무엇을 찾는지 펼쳐진다", () => {
    const { getByRole, getByText } = renderAt("/me", "/me", <Me />, fakeData());
    const row = getByRole("button", { name: /^바르면 건조해지는 알코올은 싫어요/ });
    expect(row.querySelector("small")!.textContent).toContain("변성알코올 감점");
    fireEvent.click(row);
    getByText(/전성분에 「변성알코올」로 적힌 것만 찾아요/);
  });

  it("「변성알코올」과 「에탄올」 스위치가 따로 있는 이유는 펼친 곳에, 감점·제외의 뜻은 「판정 보는 법」에 적어 둔다", () => {
    const { getByText, getByRole, container } = renderAt("/me", "/me", <Me />, fakeData());
    fireEvent.click(getByRole("button", { name: /더 골라서 피하기/ }));
    getByText(/「변성알코올 감점」은 변성알코올만 보고, 여기 「에탄올 감점」은 에탄올·아이소프로필알코올까지 넓게 봐요/);
    const legend = [...container.querySelectorAll(".howread > div")].map((d) => d.textContent);
    expect(legend).toEqual([
      "걸리는 성분 없음내가 피하는 성분이 없어요",
      "감점피하고 싶은 성분이 들었어요",
      "제외피하기로 한 성분이나 안전 규칙에 걸렸어요",
      "칸이 많을수록 연구 근거가 탄탄해요",
    ]);
  });

  it("판정이 바뀌면 알림의 「보기」로 바뀐 제품 목록을 볼 수 있다", async () => {
    const hit = TEST_PRODUCTS.filter((p) => judge(p, new Set<RuleId>()).level !== judge(p, new Set<RuleId>(["frag"])).level);
    expect(hit.length).toBeGreaterThan(5);
    const { getByRole, findByRole, findByText, container, queryByText } = renderAt("/me", "/me", <Me />, fakeData());
    expect(queryByText(/방금 판정이 바뀐 제품/)).toBeNull();
    fireEvent.click(getByRole("switch", { name: /향이 들어간 건 피하고 싶어요/ }));
    await findByText(`판정이 바뀐 제품이 ${hit.length}개 있어요`);
    const view = await findByRole("button", { name: "보기" });
    const list = container.querySelector('[aria-label="판정이 바뀐 제품"]')!;
    expect(list.querySelectorAll(".row").length).toBe(Math.min(5, hit.length));
    expect(list.closest("div[tabindex]")!.textContent).toContain(`방금 판정이 바뀐 제품 ${hit.length}`);
    fireEvent.click(view);
    expect(document.activeElement).toBe(list.closest("div[tabindex]"));
  });

  it("맨 아래에 작은 「운영 현황」 링크가 있다", () => {
    const { getByRole, container } = renderAt("/me", "/me", <Me />, fakeData());
    const link = getByRole("link", { name: "운영 현황" });
    expect(link).toHaveAttribute("href", "/ops");
    expect(container.querySelector("main")!.lastElementChild!.contains(link)).toBe(true);
  });

  it("판정이 바뀐 제품이 없으면 없다고 알린다", async () => {
    const { getByRole, findByText } = renderAt("/me", "/me", <Me />, fakeData({ products: [] }));
    fireEvent.click(getByRole("switch", { name: /향이 들어간 건 피하고 싶어요/ }));
    await findByText("판정이 바뀐 제품은 없어요");
  });
});
