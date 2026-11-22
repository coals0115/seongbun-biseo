// NVIDIA_API_KEY 가 없을 때 그래프의 대화 모델·근거 검사 모델 자리에 넣는 모델. 네트워크를 쓰지 않는다.
// - 대화 모델: 늘 같은 고정 문장을 AIMessageChunk 로 흘린다(도구 호출 없음). 그래서 LLM 이 필요한 길은 이 문장으로 끝난다
// - 근거 검사(withStructuredOutput): 늘 { unsupported: [] }. 고정 문장에는 제품·가격·출처가 없다
import { BaseChatModel } from "@langchain/core/language_models/chat_models";
import { AIMessage, AIMessageChunk } from "@langchain/core/messages";
import { ChatGenerationChunk } from "@langchain/core/outputs";
import type { ChatResult } from "@langchain/core/outputs";
import { RunnableLambda } from "@langchain/core/runnables";

export class NoKeyChatModel extends BaseChatModel {
  constructor(private readonly text: string) {
    super({});
  }

  _llmType(): string {
    return "no-key";
  }

  _generate(): Promise<ChatResult> {
    return Promise.resolve({ generations: [{ text: this.text, message: new AIMessage(this.text) }] });
  }

  override async *_streamResponseChunks(): AsyncGenerator<ChatGenerationChunk> {
    yield new ChatGenerationChunk({ text: this.text, message: new AIMessageChunk(this.text) });
  }

  // deno-lint-ignore no-explicit-any
  override bindTools(_tools: unknown[]): any {
    return this;
  }

  // deno-lint-ignore no-explicit-any
  override withStructuredOutput(_schema: unknown): any {
    return RunnableLambda.from(() => ({ unsupported: [] as string[] }));
  }
}
