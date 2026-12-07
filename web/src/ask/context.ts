// 지금 보는 화면을 물어보기 맥락으로: 제품 화면이면 제품 id, 성분 화면이면 그 성분의 근거 주제 id(근거 정리가 있을 때만)
import { matchPath } from "react-router-dom";
import { topicIdOfInci } from "../lib/concernEvidence";
import type { AskContext } from "./transport";

/** 주소의 한글 성분 이름은 % 로 적혀 있을 수 있다 */
function decoded(s: string): string {
  try {
    return decodeURIComponent(s);
  } catch {
    return s;
  }
}

export function contextOf(pathname: string): AskContext {
  const prod = matchPath("/product/:id", pathname);
  if (prod?.params.id) return { productId: prod.params.id };
  const ing = matchPath("/ing/:name", pathname);
  const topic = ing?.params.name ? topicIdOfInci(decoded(ing.params.name)) : null;
  return topic ? { topic } : {};
}
