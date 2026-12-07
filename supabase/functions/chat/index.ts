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
  // 함수 벽시계 한도가 150초라 한 번 부를 때 20초에서 끊고 한 번만 다시 시도한다. 이 시간은 답 글이 다 흐를 때까지를 잰다:
  // 10초로 줄였더니 전성분 60개를 옮기는 긴 답이 두 번 다 끊겨 오류 안내로 끝났다(2026-12-07 실측 22.5초).
  // 생각을 끈 뒤로 호출 하나는 0.5-5초다. 30초로 두면 NVIDIA 쪽이 멈춘 호출 하나가 답을 40초 넘게 붙잡았다(2026-12-07 실측 42.9초)
  // 이 모델은 기본으로 답 앞에 「생각」 글을 길게 쓴다. 실측(2026-12-07): 답 하나에 생각 12초 + 글 1.4초,
  // 근거 검사 20-45초. 생각을 끄면 같은 질문에 도구 호출 0.5초·답 0.5초였다. 요청마다 끄는 값은 NVIDIA NIM
  // 문서(get-started-nemotron-3.5-super-vl)의 chat_template_kwargs.enable_thinking 이다
  const chat = (temperature: number) =>
    new ChatOpenAI({
      model: CHAT_MODEL,
      apiKey,
      temperature,
      timeout: 20_000,
      maxRetries: 1,
      modelKwargs: { chat_template_kwargs: { enable_thinking: false } },
      configuration: { baseURL: BASE_URL },
    });
  const model = chat(0.3);
  // checker 는 근거 검사(graph.ts)와 3층 분류(makeLlmRoute)에서 withStructuredOutput 으로 쓴다.
  // @langchain/openai 는 gpt 가 아닌 모델에 기본으로 method "jsonSchema"(response_format json_schema)를 고른다.
  // NVIDIA NIM 에서 아직 확인하지 못했다. 키가 생겨 구조화 출력이 깨지면 withStructuredOutput(schema,
  // { method: "functionCalling" }) 다음 "jsonMode" 순서로 바꿔 본다
  const checker = chat(0);
  return { model, checker, embed: nvidiaEmbedder(apiKey), llmRoute: makeLlmRoute(checker) };
}

const llm = llmFromEnv();
if (!llm) console.warn("chat: NVIDIA_API_KEY 가 없다. 피부과 안내·되묻기만 돌고 나머지는 고정 문장으로 답한다");

Deno.serve(makeHandler({ auth: (req) => userClient(req), store: supabaseStore, llm }));
