// 모델 응답에서 전성분 글을 꺼낸다. 못 꺼내면 상태 코드와 사용자에게 보일 문장

export const TRUNCATED_TEXT = "글이 길어 다 읽지 못했어요. 나눠 찍어 주세요";
const NOT_FOUND_TEXT = "사진에서 전성분을 찾지 못했어요. 전성분 글자가 크게 보이게 다시 찍어 주세요.";

export interface ModelReply {
  choices?: { finish_reason?: string; message?: { content?: string } }[];
}

export type LabelResult = { text: string } | { status: number; error: string; code?: string };

export function labelResult(out: ModelReply): LabelResult {
  const choice = out.choices?.[0];
  // 잘린 목록은 뒤쪽 성분이 빠져 있어, 그대로 주면 걸러야 할 성분이 없는 것처럼 확인된다
  if (choice?.finish_reason === "length") return { status: 422, error: TRUNCATED_TEXT, code: "truncated" };
  const text = (choice?.message?.content ?? "").replace(/^\s*전\s*성분\s*[:：]\s*/u, "").trim();
  if (!text || /^[「"']?없음[」"']?\.?$/.test(text) || !text.includes(",")) return { status: 422, error: NOT_FOUND_TEXT };
  return { text: text.slice(0, 8000) };
}
