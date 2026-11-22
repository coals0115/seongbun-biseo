// 지금 보는 화면을 물어보기 맥락으로: 제품 화면이면 제품 id, 주제 화면이면 주제 id
import { matchPath } from "react-router-dom";
import type { AskContext } from "./transport";

export function contextOf(pathname: string): AskContext {
  const prod = matchPath("/product/:id", pathname);
  if (prod?.params.id) return { productId: prod.params.id };
  const topic = matchPath("/topic/:id", pathname);
  if (topic?.params.id) return { topic: topic.params.id };
  return {};
}
