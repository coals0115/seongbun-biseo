# 톤 대화 평가 우선 개선 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: superpowers:executing-plans. Steps use checkbox (`- [ ]`) syntax.

**Goal:** 톤 대화의 답 품질을 잴 수 있게 하고, 근거 전부 넣기·최근 5턴·답 지침을 적용해 전후를 비교한다.

**Architecture:** `tone.ts`의 `retrieve`는 톤 항목 전부 + `documents` 3건을 돌려준다. `tone-eval.mjs`는 결과를 JSON으로 남기고 `tone-judge.mjs`가 모범 답과 근거로 채점한다.

**Tech Stack:** Deno(Supabase Edge Function), LangChain.js, Playwright, `claude -p`

**Spec:** `docs/superpowers/specs/2026-12-11-tone-eval-first-design.md`

## Global Constraints
- 브랜치 `v2`, push 안 함. 배포는 `chat-v2`만. `supabase/functions/eval-proxy/`는 건드리지 않는다.
- 답은 해요체, 세 문장 이하. 이상한 답에 금지어를 덧대지 않는다.

## Review Focus
- 근거에 없는 질문(따가움, 먹는 영양제 등): 지어내지 않고 못 찾았다고 해야 한다 → Task 1 시험 문제.
- 갈래를 고른 직후: 다른 갈래의 근거를 섞지 않아야 한다 → 기존 갈래 문제 3개.
- 임베딩 호출 실패: 톤 항목만으로 답해야 한다 → Task 2 테스트.
- 긴 대화: 마지막 질문이 잘리지 않아야 한다 → Task 3 테스트.
- 후속 질문이 최근 5턴 안을 가리키는 경우: 뜻이 이어져야 한다 → 기존 7턴 대화.

### Task 1: 평가 보강과 바꾸기 전 측정
**Files:** Modify `scripts/eval/tone-cases.json`, `web/e2e/tone-eval.mjs`; Create `web/e2e/tone-judge.mjs`
**Interfaces:** `tone-eval.mjs`는 `TONE_OUT=<path>`면 `[{conv,q,ref,text,fails,sec,trace}]`를 쓴다. `node web/e2e/tone-judge.mjs <path>`는 항목별 `pass|fail|unknown`과 합계를 출력한다.
- [ ] 되묻기가 아닌 문제에 `ref`를 넣고, 답할 근거가 없는 문제 3개를 새 대화로 추가
- [ ] 채점 기준: 모범 답과 결론이 같다 / 근거에 없는 수치·효과·빈도가 없다 / 물은 것에 답하고 앞 답을 되풀이하지 않는다. 판단할 수 없으면 `unknown`
- [ ] 화면 서버(5199)를 띄우고 두 번 실행, 채점, 결과 보관
- [ ] Commit `eval: 톤 시험 문제에 모범 답·모를 질문·모델 채점 추가`

### Task 2: 톤 근거 항목 전부 넣기
**Files:** Modify `supabase/functions/chat/tone/tone.ts`; Test `tone_test.ts`
**Interfaces:** `retrieve(ctx: ToolCtx, query: string): Promise<Source[]>` 모양은 그대로. 앞 `TONE_EVIDENCE.length`개는 톤 항목(고정 순서), 뒤는 `documents` 최대 3건.
- [ ] 실패하는 테스트: `retrieve`가 임베더가 항상 실패해도 `TONE_EVIDENCE` 전부를 같은 순서로 돌려준다
- [ ] 항목 임베딩·`cosine`·`vectors`·`ITEM_K` 삭제
- [ ] `deno test` (chat 폴더) 통과, Commit

### Task 3: 최근 5턴
**Files:** Modify `tone.ts`; Test `tone_test.ts`
**Interfaces:** `export const HISTORY_MESSAGES = 11` (앞 5턴 + 이번 질문). 계획·답 호출에 쓰는 대화만 자른다. `answered` 판단은 전체 대화로 한다.
- [ ] 실패하는 테스트: 21개 메시지를 넣으면 모델이 받은 대화(system 제외)가 11개이고 마지막이 이번 질문
- [ ] 구현, 테스트 통과, Commit

### Task 4: 답 지침
**Files:** Modify `tone.ts` `ANSWER_PROMPT`
- [ ] 「이번에 물은 것만 답한다. 앞 답에서 이미 말한 처방은 다시 말하지 않는다(횟수를 물으면 횟수만).」, 「관련 근거가 하나라도 있으면 그것으로 답하고, 전혀 없을 때만 found 는 no. 수치와 기간은 근거에 적힌 그대로 쓴다.」를 반영
- [ ] 테스트 통과, Commit

### Task 4.5: 톤 대화 중 「피부과 가면 돼?」 (바꾸기 전 측정에서 두 번 모두 실패)
**Files:** Modify `router.ts`(`export function asksDermVisit(text: string): boolean`), `graph.ts` `classify`; Test `graph_test.ts`
- [ ] 실패하는 테스트: 분류가 derm 이어도 톤 대화에서 「피부과 가면 돼?」면 tone 노드가 답한다. 처방약 질문은 그대로 derm
- [ ] 조건: `isToneTalk && asksDermVisit && !safetyRoute` 이면 derm 대신 tone. 테스트 통과, Commit

### Task 5: 배포와 비교
- [ ] `supabase functions deploy chat-v2 --workdir ~/IdealProjects/seongbun-biseo --no-verify-jwt --use-api --yes`
- [ ] 평가 두 번 + 채점, 답 원문을 전부 읽고 바꾸기 전과 비교. 나빠진 항목은 고치거나 해당 커밋 되돌림
- [ ] vault 「성분 비서 답변 설계 — 칙칙한 피부톤」의 지금 구현·아직 안 정한 것 갱신
