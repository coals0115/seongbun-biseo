import { AIMessageChunk } from "@langchain/core/messages";
import { END, MessagesAnnotation, START, StateGraph } from "@langchain/langgraph";
import type { LangGraphRunnableConfig } from "@langchain/langgraph";
import { toBaseMessages, toUIMessageStream } from "@ai-sdk/langchain";
import { createUIMessageStreamResponse } from "ai";

async function ready(_state: typeof MessagesAnnotation.State, config: LangGraphRunnableConfig) {
  // toUIMessageStream이 type 앞에 "data-"를 붙인다. "data-progress"로 쓰면 "data-data-progress"가 된다
  config.writer?.({ type: "progress", step: "ready" });
  // AIMessage로 돌려주면 toUIMessageStream이 text-delta를 안 낸다(AIMessageChunk만 글로 바꾼다)
  return { messages: [new AIMessageChunk("성분 비서 런타임 확인")] };
}

const graph = new StateGraph(MessagesAnnotation)
  .addNode("ready", ready)
  .addEdge(START, "ready")
  .addEdge("ready", END)
  .compile();

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return new Response("POST only", { status: 405, headers: cors });
  const { messages } = await req.json();
  const stream = await graph.stream(
    { messages: await toBaseMessages(messages) },
    { streamMode: ["values", "messages", "custom"] },
  );
  return createUIMessageStreamResponse({ stream: toUIMessageStream(stream), headers: cors });
});
