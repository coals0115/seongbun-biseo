import { describe, expect, it } from "vitest";
import { render } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { fakeData } from "../screens/testkit";
import { AppDataContext } from "../state";
import { CONCERN, concernsFromText, type ConcernId } from "@core/mod.ts";
import { InlineText, suggestions, ToolPart } from "./parts";

describe("ToolPart checkRoutine", () => {
  const out = {
    am: [{ id: "a", name: "아침 토너", why: "세안 직후", days: "" }],
    pm: [{ id: "b", name: "저녁 세럼", why: "토너 다음", days: "월·수·금" }, { id: "c", name: "저녁 크림", why: "마지막", days: "" }],
    combos: [],
  };
  const draw = (output: unknown) =>
    render(
      <AppDataContext.Provider value={fakeData()}>
        <MemoryRouter>
          <ToolPart name="checkRoutine" output={output} onOpen={() => {}} />
        </MemoryRouter>
      </AppDataContext.Provider>,
    );

  it("루틴 표: 시간 칸은 묶음의 첫 줄에만 쓰고, 이유와 요일을 한 칸에 적는다", () => {
    const { container } = draw(JSON.stringify(out));
    const rows = [...container.querySelectorAll(".rt-table tbody tr")].map((tr) => [...tr.querySelectorAll("td")].map((td) => td.textContent));
    expect(rows).toEqual([
      ["아침", "아침 토너", "세안 직후"],
      ["저녁", "저녁 세럼", "토너 다음 · 월·수·금"],
      ["", "저녁 크림", "마지막"],
    ]);
  });

  it("담은 제품이 없으면 「내 루틴」에 담으라고 알린다", () => {
    const { getByText } = draw(JSON.stringify({ am: [], pm: [], combos: [] }));
    getByText("내 루틴에 제품을 담으면 아침·저녁 순서를 짜 줘요.");
  });
});

describe("InlineText", () => {
  it("**굵게** 는 strong 으로 그리고 별표를 보이지 않는다", () => {
    const { container } = render(<p><InlineText line="PDRN은 **주사**로는 근거가 있어요" /></p>);
    expect(container.textContent).toBe("PDRN은 주사로는 근거가 있어요");
    expect(container.querySelector("strong")?.textContent).toBe("주사");
  });

  it("https 주소는 사이트 이름만 보이는 새 창 링크로, 끝 마침표는 링크 밖에 둔다", () => {
    const { container } = render(<p><InlineText line="(출처: https://pubmed.ncbi.nlm.nih.gov/39645667/)." /></p>);
    const a = container.querySelector("a")!;
    expect(a.getAttribute("href")).toBe("https://pubmed.ncbi.nlm.nih.gov/39645667/");
    expect(a.getAttribute("target")).toBe("_blank");
    expect(a.getAttribute("rel")).toBe("noopener noreferrer");
    // 주소 전체는 글자로 보이지 않고 사이트 이름만 보인다
    expect(a.textContent).toBe("pubmed.ncbi.nlm.nih.gov");
    expect(a).toHaveClass("src");
    expect(container.textContent).toBe("(출처: pubmed.ncbi.nlm.nih.gov).");
  });

  it("지난 대화의 출처와 서비스 이름을 현재 이름으로 표시한다", () => {
    const { container } = render(<p><InlineText line="성분 비서는 이렇게 답해요. 출처: 근거 정리 (성분 비서)" /></p>);
    expect(container.textContent).toBe("스킨디깅은 이렇게 답해요. 출처: 근거 정리 (스킨디깅)");
  });

  it("주소 앞의 www. 는 뗀다", () => {
    const { container } = render(<p><InlineText line="https://www.mfds.go.kr/brd/m_207/view.do?seq=1" /></p>);
    expect(container.querySelector("a")!.textContent).toBe("mfds.go.kr");
  });

  it("우리 서비스의 근거 정리 주소는 주소 대신 「스킨디깅에서 보기」로 적는다", () => {
    const { container } = render(<p><InlineText line="출처: 비타민C 근거 정리 (스킨디깅) https://seongbun-biseo.vercel.app/topic/vc" /></p>);
    const a = container.querySelector("a")!;
    expect(a.textContent).toBe("스킨디깅에서 보기");
    expect(a.getAttribute("href")).toBe("https://seongbun-biseo.vercel.app/topic/vc");
  });

  it("http·javascript 주소는 링크로 만들지 않는다", () => {
    const { container } = render(<p><InlineText line="http://x.com javascript:alert(1)" /></p>);
    expect(container.querySelector("a")).toBeNull();
  });

  it("줄 머리 # 제목 기호를 뗀다", () => {
    const { container } = render(<p><InlineText line="## 근거 요약" /></p>);
    expect(container.textContent).toBe("근거 요약");
  });
});

describe("suggestions: 고민별 예시 질문", () => {
  it("고민마다의 첫 질문은 그 고민 낱말로 읽힌다(서버가 같은 코어 낱말로 고민을 읽는다)", () => {
    for (const c of Object.keys(CONCERN) as ConcernId[]) {
      const q = suggestions({}, false, [c])[0];
      expect(concernsFromText(q).map((x) => x.id), `${c}: ${q}`).toContain(c);
    }
  });
});
