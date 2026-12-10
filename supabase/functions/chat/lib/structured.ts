// 구조화 출력이 스키마에 안 맞으면 무엇이 틀렸는지 덧붙여 한 번만 다시 요청한다(12주차 형식 오류 되먹임)
import { HumanMessage } from "@langchain/core/messages";
import type { BaseMessage } from "@langchain/core/messages";
import { OutputParserException } from "@langchain/core/output_parsers";
import type { RunnableConfig } from "@langchain/core/runnables";

/** 모델 글이 JSON·스키마에 안 맞을 때 나는 오류. 통신 오류는 여기서 다시 부르지 않는다(lib/retry.ts 가 한다) */
export const isFormatError = (e: unknown): e is Error =>
  e instanceof OutputParserException || e instanceof SyntaxError || (e instanceof Error && e.name === "ZodError");

/** 이 요청의 응답을 캐시에 남기지 말라는 신호(형식 오류, 대조에 떨어진 초안). handler.ts 가 받고 화면에는 안 보낸다 */
export function skipCache(config?: RunnableConfig): void {
  (config as { writer?: (chunk: unknown) => void } | undefined)?.writer?.({ type: "progress", data: { step: "nocache" } });
}

export async function invokeStructured<T>(
  model: { invoke: (input: BaseMessage[], config?: RunnableConfig) => Promise<unknown> },
  input: BaseMessage[],
  config?: RunnableConfig,
): Promise<T> {
  try {
    return await model.invoke(input, config) as T;
  } catch (e) {
    if (!isFormatError(e)) throw e;
    skipCache(config);
    const fix = new HumanMessage(
      `방금 응답이 정해진 형식에 맞지 않았어요: ${e.message.slice(0, 300)}\n형식에 맞는 JSON 으로만 다시 답해 주세요.`,
    );
    return await model.invoke([...input, fix], config) as T;
  }
}
