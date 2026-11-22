/** 물어보기 시트(App)가 이 이벤트를 받아 연다. text 가 있으면 열자마자 그 질문을 보낸다 */
export const ASK_EVENT = "seongbun:ask";

export function openAsk(text?: string): void {
  window.dispatchEvent(new CustomEvent(ASK_EVENT, { detail: { text } }));
}

/** 자국 고민. 지금 처치 화면이 없어 물어보기(서버의 자국 갈래)로 보낸다 */
export const MARK = /자국|흔적/;
