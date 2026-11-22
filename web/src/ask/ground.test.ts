// 근거 검사 약속(계획 3 graph.ts 맨 위 주석)을 가짜 UIMessage 로 확인한다
import { describe, expect, it } from "vitest";
import type { UIMessage } from "ai";
import { UNCONFIRMED_TEXT, visibleText } from "./ground";

type Part = UIMessage["parts"][number];

const text = (id: string, t: string, kind: "draft" | "fixed" = "draft"): Part => ({
  type: "text",
  text: t,
  state: "done",
  providerMetadata: { seongbun: { id, kind } },
});
const ground = (data: Record<string, unknown>): Part => ({
  type: "data-ground",
  id: `ground-${data.draftId}`,
  data: { type: "ground", id: `ground-${data.draftId}`, data },
} as Part);
const msg = (...parts: Part[]): UIMessage => ({ id: "a1", role: "assistant", parts });

describe("visibleText", () => {
  it("ground 가 아직 없으면 초안은 checking", () => {
    expect(visibleText(msg(text("d1", "나이아신아마이드는 피지를 줄여요.")))).toEqual([
      { id: "d1", text: "나이아신아마이드는 피지를 줄여요.", state: "checking" },
    ]);
  });

  it("pass: true 면 ok", () => {
    const m = msg(text("d1", "답"), ground({ draftId: "d1", pass: true, unsupported: [] }));
    expect(visibleText(m)).toEqual([{ id: "d1", text: "답", state: "ok" }]);
  });

  it("pass: false 인 초안은 숨기고 replaces 로 이어진 새 답을 보인다", () => {
    const m = msg(
      text("d1", "틀린 초안"),
      ground({ draftId: "d1", pass: false, unsupported: ["틀린 초안"] }),
      text("d2", "고친 답"),
      ground({ draftId: "d2", pass: true, unsupported: [], replaces: "d1" }),
    );
    expect(visibleText(m)).toEqual([{ id: "d2", text: "고친 답", state: "ok" }]);
  });

  it("다시 쓴 답이 검사 중이어도 초안은 이미 숨는다", () => {
    const m = msg(
      text("d1", "틀린 초안"),
      ground({ draftId: "d1", pass: false, unsupported: ["틀린 초안"] }),
      text("d2", "고친 답"),
    );
    expect(visibleText(m)).toEqual([{ id: "d2", text: "고친 답", state: "checking" }]);
  });

  it("scrub: ground 의 text 로 바꾼다", () => {
    const m = msg(
      text("d2", "맞는 문장. 지울 문장."),
      ground({ draftId: "d2", pass: true, unsupported: [], scrubbed: ["지울 문장."], text: "맞는 문장." }),
    );
    expect(visibleText(m)).toEqual([{ id: "d2", text: "맞는 문장.", state: "ok" }]);
  });

  it("머리말(preamble)·빈 초안·오류로 숨긴 초안은 안 보인다", () => {
    const m = msg(
      text("p1", "찾아볼게요"),
      ground({ draftId: "p1", pass: false, unsupported: [], preamble: true }),
      text("e1", "  "),
      ground({ draftId: "e1", pass: false, unsupported: [], empty: true }),
      text("x1", "쓰다 만 답"),
      ground({ draftId: "x1", pass: false, unsupported: [], error: true }),
      text("fixed-err", "답을 만드는 중에 문제가 생겼어요.", "fixed"),
    );
    expect(visibleText(m)).toEqual([{ id: "fixed-err", text: "답을 만드는 중에 문제가 생겼어요.", state: "ok" }]);
  });

  it("피부과 안내·되묻기 고정 문장은 ground 없이 바로 ok", () => {
    const m = msg(text("fixed-1", "피부과에 가 보세요.", "fixed"));
    expect(visibleText(m)).toEqual([{ id: "fixed-1", text: "피부과에 가 보세요.", state: "ok" }]);
  });

  it("고정 글의 ground 가 글 파트보다 먼저 와도 맞춘다(fallback 이 초안을 바꾼다)", () => {
    const m = msg(
      text("d1", "초안"),
      ground({ draftId: "d1", pass: false, unsupported: ["초안"] }),
      ground({ draftId: "fixed-f", pass: true, unsupported: [], fixed: true, replaces: "d1" }),
      text("fixed-f", "근거를 찾지 못했어요.", "fixed"),
    );
    expect(visibleText(m)).toEqual([{ id: "fixed-f", text: "근거를 찾지 못했어요.", state: "ok" }]);
  });

  it("표시(providerMetadata.seongbun)가 없는 글은 보이지 않는다", () => {
    const m = msg({ type: "text", text: "분류 모델 출력" });
    expect(visibleText(m)).toEqual([]);
  });

  it("user 메시지는 글 그대로 ok", () => {
    const m: UIMessage = { id: "u1", role: "user", parts: [{ type: "text", text: "질문" }] };
    expect(visibleText(m)).toEqual([{ id: "u1-0", text: "질문", state: "ok" }]);
  });
  it("끝난 메시지(final)에서 ground 를 못 받은 초안은 숨기고, 남는 글이 없으면 고정 문장", () => {
    const m = msg(text("d1", "검사 못 받은 답"));
    expect(visibleText(m, { final: true })).toEqual([{ id: "a1-unconfirmed", text: UNCONFIRMED_TEXT, state: "ok" }]);
  });

  it("끝난 메시지에 확정 글이 있으면 그 글만 보이고 고정 문장은 없다", () => {
    const m = msg(
      text("d1", "답"),
      ground({ draftId: "d1", pass: true, unsupported: [] }),
      text("d2", "검사 못 받은 덧말"),
    );
    expect(visibleText(m, { final: true })).toEqual([{ id: "d1", text: "답", state: "ok" }]);
  });
});
