// chat Edge Function. 요청 처리는 handler.ts. 여기서는 환경값을 읽고 모델·임베딩을 모듈에서 한 번 만든다
// (router 의 예시 임베딩 캐시가 임베더 인스턴스마다라서, 요청마다 만들면 매번 예시 61개를 다시 임베딩한다)
//
// 인증: config.toml 의 [functions.chat] verify_jwt = false 로 게이트웨이 검사를 끄고, 이 함수가 직접
// auth.getUser(jwt) 로 확인한다(lib/auth.ts). DB 는 그 JWT 를 실은 anon 클라이언트로만 읽는다
import { ChatOpenAI } from "@langchain/openai";
import { makeHandler } from "./handler.ts";
import type { Llm } from "./handler.ts";
import { makeLlmRoute } from "./router.ts";
import { nvidiaEmbedder } from "./lib/embed.ts";
import { userClient } from "./lib/auth.ts";
import { supabaseStore } from "./lib/supabase_store.ts";

const CHAT_MODEL = "nvidia/nemotron-3.5-super-vl-120b-a12b";
const BASE_URL = "https://integrate.api.nvidia.com/v1";

function llmFromEnv(): Llm | null {
  const apiKey = Deno.env.get("NVIDIA_API_KEY");
  if (!apiKey) return null;
  const chat = (temperature: number) =>
    new ChatOpenAI({ model: CHAT_MODEL, apiKey, temperature, configuration: { baseURL: BASE_URL } });
  const model = chat(0.3);
  const checker = chat(0);
  return { model, checker, embed: nvidiaEmbedder(apiKey), llmRoute: makeLlmRoute(checker) };
}

const llm = llmFromEnv();
if (!llm) console.warn("chat: NVIDIA_API_KEY 가 없다. 피부과 안내·되묻기만 돌고 나머지는 고정 문장으로 답한다");

Deno.serve(makeHandler({ auth: (req) => userClient(req), store: supabaseStore, llm }));
