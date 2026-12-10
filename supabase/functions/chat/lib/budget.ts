// 요청 하나의 LLM 호출 상한(12주차). 분류·리랭킹·근거 검사까지 모든 호출이 모델을 부르기 직전에 여기를 지난다
import { BaseCallbackHandler } from "@langchain/core/callbacks/base";

/** 흔한 질문은 4-7번. 넘으면 모델을 더 부르지 않고 부분 답으로 끝낸다(handler.ts guarded) */
// 12는 검색 2개씩 3번 + 다시 쓰기(13-14번)를 잘랐다(2026-12-11 검토에서 가짜 모델로 셈)
export const LLM_CALL_BUDGET = 14;

export class BudgetError extends Error {
  constructor(purpose: string) {
    super(`LLM 호출 상한 ${LLM_CALL_BUDGET}번을 넘었다(${purpose})`);
    this.name = "BudgetError";
  }
}

export class CallBudget {
  used = 0;
  constructor(private limit = LLM_CALL_BUDGET) {}
  take(purpose: string): void {
    if (this.used >= this.limit) throw new BudgetError(purpose);
    this.used++;
  }
}

/** 그래프 실행 config 의 callbacks 에 넣는다. raiseError 라서 여기서 던지면 모델 호출 자체가 일어나지 않는다 */
export class BudgetGuard extends BaseCallbackHandler {
  name = "BudgetGuard";
  override raiseError = true;
  override awaitHandlers = true;

  constructor(private budget = new CallBudget()) {
    super();
  }

  override handleChatModelStart(
    _llm: unknown,
    _messages: unknown,
    _runId: string,
    _parentRunId?: string,
    _extra?: unknown,
    _tags?: string[],
    metadata?: Record<string, unknown>,
  ): void {
    this.budget.take(String(metadata?.langgraph_node ?? ""));
  }
}
