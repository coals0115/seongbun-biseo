import { describe, expect, it } from "vitest";
import type { UIMessage } from "ai";
import { howSteps } from "./HowFound";

type Part = UIMessage["parts"][number];
const ground = (data: Record<string, unknown>): Part => ({
  type: "data-ground",
  id: `ground-${data.draftId}`,
  data: { type: "ground", id: `ground-${data.draftId}`, data },
} as Part);

describe("howSteps", () => {
  it("분류 progress, 도구, 근거 검사(다시 쓰기)를 차례로", () => {
    const m: UIMessage = {
      id: "a",
      role: "assistant",
      parts: [
        { type: "dynamic-tool", toolName: "searchEvidence", toolCallId: "c", state: "output-available", input: { query: "PDRN" }, output: "{}" } as Part,
        { type: "text", text: "초안", providerMetadata: { seongbun: { id: "d1", kind: "draft" } } },
        ground({ draftId: "d1", pass: false, unsupported: ["x"] }),
        { type: "text", text: "답", providerMetadata: { seongbun: { id: "d2", kind: "draft" } } },
        ground({ draftId: "d2", pass: true, unsupported: [], replaces: "d1" }),
      ],
    };
    const s = howSteps([{ step: "classify", route: "evidence", layer: 3 }], m);
    // 근거 확인은 마지막 결과 한 줄만 보인다
    expect(s.map(([t, k]) => `${t}/${k}`)).toEqual([
      "질문을 읽었어요/llm",
      "논문과 식약처 기준에서 근거를 찾았어요/rag",
      "답을 출처와 맞춰 봤어요/chk",
    ]);
    expect(howSteps([{ step: "classify", route: "derm", layer: 1 }], undefined)[0][1]).toBe("db");
    expect(s[1][2]).toBe("찾은 말: PDRN");
    expect(s[2][2]).toContain("고친 뒤");
    // 개발 낱말과 도구 인자 이름이 화면 글에 없다
    expect(JSON.stringify(s)).not.toMatch(/LLM|DB|RAG|CHECK|query|category|분류|검사/);
  });

  it("이어서 할 일 버튼은 단계가 아니다. 상태를 되묻던 옛 대화의 버튼만 단계로 보인다", () => {
    const ask = (question: string): Part => ({
      type: "data-ask",
      id: "ask-1",
      data: { type: "ask", id: "ask-1", data: { question, options: ["a"] } },
    } as Part);
    const m = (question: string): UIMessage => ({ id: "a", role: "assistant", parts: [ask(question)] });
    expect(howSteps([], m("이어서 물어보기"))).toEqual([]);
    expect(howSteps([], m("지금 상태가 어떤가요?")).length).toBe(1);
  });

  it("고정 글(키 없음 문장)의 검사 결과는 단계로 안 보인다", () => {
    const m: UIMessage = {
      id: "a",
      role: "assistant",
      parts: [
        { type: "text", text: "지금은 AI 연결 키가 없어 답할 수 없어요", providerMetadata: { seongbun: { id: "r1", kind: "fixed" } } },
        ground({ draftId: "r1", pass: true, unsupported: [] }),
      ],
    };
    expect(howSteps([], m)).toEqual([]);
  });
});
