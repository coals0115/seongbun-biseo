// 테스트용 가짜 NVIDIA 서버(fetch). 실제 ChatOpenAI 를 그대로 거쳐야 스트리밍·usage·캐시 키가 확인된다(대본 모델은 건너뛴다).
// 도구를 묶은 첫 호출은 findCategory 를 부르고, 도구 결과를 받은 뒤에는 글. 구조화 출력은 요청한 칸을 보고 읽기·답·확인을 돌려준다
import { nvidiaChat } from "./chat_model.ts";
import type { BaseCache } from "@langchain/core/caches";
import { fakeEmbedder } from "./embed.ts";
import type { Llm } from "../handler.ts";

export const ANSWER = "골라 봤어요.";

const READ = {
  offTopic: false,
  skin: [],
  concerns: [],
  reaction: "",
  owned: [],
  candidates: [],
  ingredients: [],
  asks: [{ kind: "recommend", text: "세럼" }],
  wantsProducts: true,
  constraints: { avoid: [], maxPrice: 0, texture: "" },
  outOfScope: [],
};
const REPLY = {
  understood: ANSWER,
  answers: [{ ask: "세럼", verdict: "아래에서 보세요.", why: "" }],
  skip: "",
  todo: "",
  products: [],
  next: [],
  outOfScopeNote: "",
  sources: [],
};
export const USAGE = { prompt_tokens: 100, completion_tokens: 10, total_tokens: 110 };

interface Body {
  stream?: boolean;
  tools?: unknown[];
  response_format?: unknown;
  messages: { role: string; content: unknown }[];
}

let replies = 0;

function sse(delta: Record<string, unknown>, finish: string, usage: unknown): Response {
  // 실제 서버처럼 응답마다 다른 id(메시지 id 가 된다)
  const id = `chatcmpl-${++replies}`;
  const chunk = (x: Record<string, unknown>) => `data: ${JSON.stringify({ id, object: "chat.completion.chunk", model: "m", ...x })}\n\n`;
  const text = chunk({ choices: [{ index: 0, delta: { role: "assistant", ...delta }, finish_reason: null }] }) +
    chunk({ choices: [{ index: 0, delta: {}, finish_reason: finish }] }) +
    (usage ? chunk({ choices: [], usage }) : "") + "data: [DONE]\n\n";
  return new Response(text, { headers: { "content-type": "text/event-stream" } });
}

export function fakeNvidia(opts: { usage?: boolean; problems?: { item: string; reason: string }[] } = {}) {
  const bodies: Body[] = [];
  let toolId = 0;
  const fetch = ((_url: string, init: RequestInit) => {
    const body = JSON.parse(String(init.body)) as Body;
    bodies.push(body);
    const usage = opts.usage === false ? undefined : USAGE;
    if (body.response_format) {
      const schema = JSON.stringify(body.response_format);
      const out = schema.includes("offTopic") ? READ : schema.includes("understood") ? REPLY : { problems: opts.problems ?? [] };
      return Promise.resolve(sse({ content: JSON.stringify(out) }, "stop", usage));
    }
    if (body.tools && !body.messages.some((m) => m.role === "tool")) {
      const call = { index: 0, id: `call_${++toolId}`, type: "function", function: { name: "findCategory", arguments: '{"category":"세럼"}' } };
      return Promise.resolve(sse({ content: null, tool_calls: [call] }, "tool_calls", usage));
    }
    return Promise.resolve(sse({ content: ANSWER }, "stop", usage));
  }) as typeof globalThis.fetch;
  const models = (cache?: BaseCache) => ({
    model: nvidiaChat("k", 0.3, { fetch, cache }),
    checker: nvidiaChat("k", 0, { fetch, cache }),
  });
  const llm: Llm = { ...models(), embed: fakeEmbedder(), cached: models };
  return { llm, bodies };
}
