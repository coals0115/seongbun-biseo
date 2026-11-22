/** 물어보기 시트(App)가 이 이벤트를 받아 연다. text 가 있으면 열자마자 그 질문을 보낸다 */
export const ASK_EVENT = "seongbun:ask";

// 받는 쪽(App 의 Shell)이 리스너를 달기 전에 열면(깊은 링크 /search?q=…) 이벤트를 놓친다.
// 그래서 연 질문을 하나 남겨 두고, 받는 쪽은 이벤트에서든 처음 붙을 때든 여기서 꺼내 간다
let pending: { text?: string } | null = null;

export function openAsk(text?: string): void {
  pending = { text };
  window.dispatchEvent(new CustomEvent(ASK_EVENT, { detail: { text } }));
}

/** 남아 있는 여는 요청을 꺼낸다(한 번만) */
export function takePendingAsk(): { text?: string } | null {
  const p = pending;
  pending = null;
  return p;
}

/** 자국 고민. 지금 처치 화면이 없어 물어보기(서버의 자국 갈래)로 보낸다 */
export const MARK = /자국|흔적/;
