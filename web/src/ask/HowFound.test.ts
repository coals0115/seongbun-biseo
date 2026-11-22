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
    expect(s.map(([t, k]) => `${t}/${k}`)).toEqual([
      "질문 이해/llm",
      "근거 문서에서 뜻으로 찾기/rag",
      "근거 검사/chk",
      "근거 검사/chk",
    ]);
    expect(howSteps([{ step: "classify", route: "derm", layer: 1 }], undefined)[0][1]).toBe("db");
    expect(s[1][2]).toBe("query: PDRN");
    expect(s[2][2]).toContain("다시 쓰게 함");
    expect(s[3][2]).toContain("다시 쓴 답");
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
