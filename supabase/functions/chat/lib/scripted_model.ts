// 테스트용 가짜 대화 모델. 대본(AIMessage[])을 부를 때마다 하나씩 돌려준다.
// @langchain/core 의 FakeListChatModel 은 tool_calls 를 못 내서 따로 만든다.
// 실제 ChatOpenAI 처럼 스트리밍 경로(_streamResponseChunks)도 있어서, 그래프의 messages 스트림에
// AIMessageChunk 로 흐르고 @ai-sdk/langchain 이 text 파트로 바꾼다
import { BaseChatModel } from "@langchain/core/language_models/chat_models";
import type { BaseMessage } from "@langchain/core/messages";
import { AIMessage, AIMessageChunk } from "@langchain/core/messages";
import { ChatGenerationChunk } from "@langchain/core/outputs";
import type { ChatResult } from "@langchain/core/outputs";
import { RunnableLambda } from "@langchain/core/runnables";

const textOf = (m: BaseMessage): string =>
  typeof m.content === "string"
    ? m.content
    : m.content.map((p) => ("text" in p && typeof p.text === "string" ? p.text : "")).join("");

export class ScriptedChatModel extends BaseChatModel {
  /** 몇 번 불렸는지 */
  calls = 0;
  /** 부를 때마다 받은 메시지 */
  received: BaseMessage[][] = [];
  private script: AIMessage[];

  constructor(script: AIMessage[]) {
    super({});
    this.script = [...script];
  }

  _llmType(): string {
    return "scripted";
  }

  private next(messages: BaseMessage[]): AIMessage {
    this.calls++;
    this.received.push(messages);
    const next = this.script.shift();
    if (!next) throw new Error(`ScriptedChatModel: 대본이 끝났다(${this.calls}번째 부름)`);
    return next;
  }

  _generate(messages: BaseMessage[]): Promise<ChatResult> {
    try {
      const next = this.next(messages);
      // 같은 객체를 그래프 상태에 넣으면 리듀서가 id 를 붙이며 고친다. 복사해서 준다
      const message = new AIMessage({
        content: next.content,
        tool_calls: next.tool_calls,
        ...(next.id ? { id: next.id } : {}),
      });
      return Promise.resolve({ generations: [{ text: textOf(message), message }] });
    } catch (e) {
      return Promise.reject(e);
    }
  }

  override async *_streamResponseChunks(messages: BaseMessage[]): AsyncGenerator<ChatGenerationChunk> {
    const next = this.next(messages);
    const text = textOf(next);
    yield new ChatGenerationChunk({
      text,
      message: new AIMessageChunk({
        content: text,
        tool_call_chunks: (next.tool_calls ?? []).map((tc, index) => ({
          type: "tool_call_chunk" as const,
          id: tc.id,
          name: tc.name,
          args: JSON.stringify(tc.args),
          index,
        })),
        ...(next.id ? { id: next.id } : {}),
      }),
    });
  }

  // deno-lint-ignore no-explicit-any
  override bindTools(_tools: unknown[]): any {
    return this;
  }

  /** 대본의 content 를 JSON 으로 읽어 돌려준다 */
  // deno-lint-ignore no-explicit-any
  override withStructuredOutput(_schema: unknown): any {
    return RunnableLambda.from(async (input: unknown, config) => {
      // deno-lint-ignore no-explicit-any
      const msg = await this.invoke(input as any, config);
      return JSON.parse(textOf(msg));
    });
  }
}
