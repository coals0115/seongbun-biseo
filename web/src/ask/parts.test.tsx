import { describe, expect, it } from "vitest";
import { render } from "@testing-library/react";
import { InlineText } from "./parts";

describe("InlineText", () => {
  it("**굵게** 는 strong 으로 그리고 별표를 보이지 않는다", () => {
    const { container } = render(<p><InlineText line="PDRN은 **주사**로는 근거가 있어요" /></p>);
    expect(container.textContent).toBe("PDRN은 주사로는 근거가 있어요");
    expect(container.querySelector("strong")?.textContent).toBe("주사");
  });

  it("https 주소는 새 창 링크로, 끝 마침표는 링크 밖에 둔다", () => {
    const { container } = render(<p><InlineText line="(출처: https://pubmed.ncbi.nlm.nih.gov/39645667/)." /></p>);
    const a = container.querySelector("a")!;
    expect(a.getAttribute("href")).toBe("https://pubmed.ncbi.nlm.nih.gov/39645667/");
    expect(a.getAttribute("target")).toBe("_blank");
    expect(container.textContent).toBe("(출처: https://pubmed.ncbi.nlm.nih.gov/39645667/).");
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
