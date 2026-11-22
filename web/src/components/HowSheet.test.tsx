import { describe, expect, it } from "vitest";
import { render } from "@testing-library/react";
import { judge, RULES } from "@core/mod.ts";
import { TEST_PRODUCTS } from "../screens/testkit";
import { HOW, HowSheet } from "./HowSheet";

// 화면들은 AI·문서 찾기·근거 검사·식약처 API 를 부르지 않는다. 설명도 그 단계를 말하지 않아야 한다
const NOT_RUN = /RAG|LLM|CHECK|근거 검사|논문 초록|식약처|공공 API|멀티턴|에이전트/;

describe("HowSheet", () => {
  it("모든 화면 설명이 실제로 하는 단계(제품 DB·규칙 검사·출처 이름)만 말한다", () => {
    for (const topic of Object.keys(HOW)) {
      const { container, unmount } = render(<HowSheet topic={topic} onClose={() => {}} />);
      const text = container.ownerDocument.body.textContent ?? "";
      expect(text, topic).not.toMatch(NOT_RUN);
      expect(container.ownerDocument.querySelectorAll(".step").length, topic).toBeGreaterThan(0);
      unmount();
    }
  });

  it("제품 화면은 걸린 규칙 이름을 규칙 검사 단계에 적는다", () => {
    const frag = new Set(["frag"] as const);
    const p = TEST_PRODUCTS.find((x) => judge(x, frag).level === "out")!;
    const j = judge(p, frag);
    const { baseElement } = render(<HowSheet topic="prod" judgement={j} onClose={() => {}} />);
    const label = RULES.find((r) => r.id === "frag")!.label;
    expect(baseElement.textContent).toContain(label);
    expect(baseElement.textContent).toContain(j.found[0].items[0]);
  });
});
