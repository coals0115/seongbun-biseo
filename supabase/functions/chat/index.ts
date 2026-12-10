// chat Edge Function. 요청 처리는 handler.ts. 여기서는 환경값을 읽고 모델·임베딩을 모듈에서 한 번 만든다
// (router 의 예시 임베딩 캐시가 임베더 인스턴스마다라서, 요청마다 만들면 매번 예시 61개를 다시 임베딩한다)
//
// 인증: config.toml 의 [functions.chat] verify_jwt = false 로 게이트웨이 검사를 끄고, 이 함수가 직접
// auth.getUser(jwt) 로 확인한다(lib/auth.ts). DB 는 그 JWT 를 실은 anon 클라이언트로만 읽는다
import type { BaseCache } from "@langchain/core/caches";
import { makeHandler } from "./handler.ts";
import type { Llm } from "./handler.ts";
import { makeLlmRoute } from "./router.ts";
import { nvidiaEmbedder } from "./lib/embed.ts";
import { nvidiaChat } from "./lib/chat_model.ts";
import { userClient } from "./lib/auth.ts";
import { supabaseStore } from "./lib/supabase_store.ts";
import { serviceClient, supabaseSink } from "./lib/service.ts";
import { cacheDbFromEnv } from "./lib/cache_db.ts";

function llmFromEnv(): Llm | null {
  const apiKey = Deno.env.get("NVIDIA_API_KEY");
  if (!apiKey) return null;
  // 캐시를 단 모델은 요청마다 새로 만든다(생성 비용은 작다). 임베더는 한 번만(예시 임베딩이 인스턴스마다라서)
  const models = (cache?: BaseCache) => {
    const checker = nvidiaChat(apiKey, 0, { cache });
    return { model: nvidiaChat(apiKey, 0.3, { cache }), checker, llmRoute: makeLlmRoute(checker) };
  };
  // checker 는 근거 검사(graph.ts)와 3층 분류(makeLlmRoute)에서 withStructuredOutput 으로 쓴다.
  // @langchain/openai 는 gpt 가 아닌 모델에 기본으로 method "jsonSchema"(response_format json_schema)를 고른다.
  // NVIDIA NIM 에서 아직 확인하지 못했다. 키가 생겨 구조화 출력이 깨지면 withStructuredOutput(schema,
  // { method: "functionCalling" }) 다음 "jsonMode" 순서로 바꿔 본다
  return { ...models(), embed: nvidiaEmbedder(apiKey), cached: models };
}

const llm = llmFromEnv();
if (!llm) console.warn("chat: NVIDIA_API_KEY 가 없다. 피부과 안내·되묻기만 돌고 나머지는 고정 문장으로 답한다");

// 서비스 키는 기록·캐시에만 쓴다(lib/service.ts). 없으면 둘 다 꺼지고 답은 그대로 나간다
const service = serviceClient();

Deno.serve(makeHandler({
  auth: (req) => userClient(req),
  store: supabaseStore,
  llm,
  record: service && supabaseSink(service),
  cache: cacheDbFromEnv(service),
}));
