// 서비스가 쓰는 채팅 모델. chat 함수와 평가 함수(eval-retrieval)의 리랭킹이 같은 설정을 쓴다
import { ChatOpenAI } from "@langchain/openai";

const CHAT_MODEL = "nvidia/nemotron-3.5-super-vl-120b-a12b";
const BASE_URL = "https://integrate.api.nvidia.com/v1";

// 함수 벽시계 한도가 150초라 한 번 부를 때 20초에서 끊고 한 번만 다시 시도한다. 이 시간은 답 글이 다 흐를 때까지를 잰다:
// 10초로 줄였더니 전성분 60개를 옮기는 긴 답이 두 번 다 끊겨 오류 안내로 끝났다(2026-12-07 실측 22.5초).
// 생각을 끈 뒤로 호출 하나는 0.5-5초다. 30초로 두면 NVIDIA 쪽이 멈춘 호출 하나가 답을 40초 넘게 붙잡았다(2026-12-07 실측 42.9초)
// 이 모델은 기본으로 답 앞에 「생각」 글을 길게 쓴다. 실측(2026-12-07): 답 하나에 생각 12초 + 글 1.4초,
// 근거 검사 20-45초. 생각을 끄면 같은 질문에 도구 호출 0.5초·답 0.5초였다. 요청마다 끄는 값은 NVIDIA NIM
// 문서(get-started-nemotron-3.5-super-vl)의 chat_template_kwargs.enable_thinking 이다
export const nvidiaChat = (apiKey: string, temperature: number): ChatOpenAI =>
  new ChatOpenAI({
    model: CHAT_MODEL,
    apiKey,
    temperature,
    timeout: 20_000,
    maxRetries: 1,
    modelKwargs: { chat_template_kwargs: { enable_thinking: false } },
    configuration: { baseURL: BASE_URL },
  });
