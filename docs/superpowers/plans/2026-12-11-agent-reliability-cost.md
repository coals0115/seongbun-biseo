# 실패 처리·기록·캐시·비용 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: superpowers:subagent-driven-development. Task 1-3은 서버 담당 한 명이 순서대로, Task 4는 화면 담당이 동시에. **커밋·배포·DB 변경은 하지 않는다.**

**Goal:** 12·13주차와 3주차의 빈 곳을 운영 가능한 코드로 채운다.

**Architecture:** 모델 호출은 한 곳(콜백·예산·캐시·재시도), 도구 실행은 한 곳(기록·중복 차단)을 거친다. 운영 화면 `/ops`는 security definer RPC 하나를 읽는다.

**Tech Stack:** Deno, LangChain.js/LangGraph, Supabase(Postgres, RLS), React

**Spec:** `docs/superpowers/specs/2026-12-11-agent-reliability-cost-design.md` 와 `2026-12-09-cache-usage-monitoring-design.md`

## Global Constraints
- 레포 `/Users/chaemin/IdealProjects/seongbun-biseo`, 브랜치 `v2`(= 운영 `main`). `eval-proxy/`, `.env`는 건드리지 않는다.
- 테스트 먼저. 서버: `deno test --allow-all --no-lock --config supabase/functions/chat/deno.json supabase/functions/chat/` (지금 205 안팎 통과). 웹: `npm --prefix web test -- --run`, `npm --prefix web run build`.
- 기록·캐시 실패는 로그만 남기고 답에 영향 없음. 기록에 질문·답 글을 넣지 않음.
- 새 표는 RLS 켜고 anon·authenticated 권한 없음. 함수만 서비스 키(`SUPABASE_SERVICE_ROLE_KEY`)로 쓴다. 서비스 키는 캐시·기록에만 쓰고 사용자 데이터 읽기는 지금처럼 사용자 JWT. (이 예외를 코드 주석에 적는다)
- 사용자에게 보이는 글은 해요체.

## Review Focus
- 서비스 키·표가 아직 없거나 DB가 느릴 때: 답은 지금처럼 나온다.
- 근거 검사에 떨어진 초안이 캐시에 남지 않는다.
- 사용자 기준·보는 제품이 다르면 캐시가 맞지 않는다.
- 예산 소진 때 빈 화면이나 오류만 나오지 않는다.
- 운영자가 아닌 사람은 `/ops` 데이터를 RPC로도 못 읽는다.

## Interfaces (서버 ↔ 화면)
- RPC `ops_summary(days int default 7) returns jsonb`. 운영자(`app_admins`)가 아니면 오류 코드 `42501`. 모양:
  `{ days:[{date:"YYYY-MM-DD", requests, errors, limited, ms_p50, ms_p95, input_tokens, output_tokens, calls, cache_hits, cost_usd}], total:{requests, errors, limited, input_tokens, output_tokens, calls, cache_hits, cost_usd}, purposes:[{purpose, tokens, calls}], tools:[{name, calls, errors, ms_p50}], recent_errors:[{at, route, status}] }` (숫자는 number, 없으면 0·빈 배열)
- RPC `erase_my_cache() returns void`: 호출자가 만든 `llm_cache` 행만 삭제.

### Task 1: 실패 처리 (서버)
**Files:** Create `chat/lib/retry.ts`, `chat/lib/budget.ts`; Modify `chat/lib/chat_model.ts`, `chat/lib/embed.ts`, `read-label/index.ts`, `chat/graph.ts`, `chat/tone/tone.ts`, `chat/tools.ts`, `chat/handler.ts`
**Interfaces:** Produces `withRetry<T>(fn:()=>Promise<T>, opts?):Promise<T>`, `class CallBudget{ take(purpose:string):void; used:number }` (넘으면 `BudgetError`), `LLM_CALL_BUDGET = 12`
- [ ] 재시도: 429(+Retry-After)·503은 다시, 400은 즉시 실패, 대기는 0..상한 무작위(난수·sleep 주입으로 테스트). LangChain `maxRetries`와 겹쳐 곱해지지 않게 한쪽만
- [ ] 총 호출 상한: 13번째 호출 직전에 `BudgetError`, 부분 답(찾은 출처 제목 + 「여기까지만 확인했어요」)이 fixed 글로 나감. 그래프 오류도 같은 부분 답
- [ ] 중복 도구 호출 차단: 같은 이름+정렬한 인자는 실행 0번, 안내 글 반환
- [ ] 구조화 출력 실패 시 오류를 덧붙여 1번 재요청(검사·톤 계획·답·대조)
- [ ] 최근 5턴: 일반 길 모델 입력의 대화 메시지 11개 이하, 도구 메시지 짝은 깨지지 않음. 지시어·조건 수집은 전체 유지

### Task 2: 사용량 기록·트레이스·토큰 예산 (서버)
**Files:** Create `chat/lib/usage.ts`, `supabase/migrations/20261211020000_usage_cache.sql`; Modify `chat/handler.ts`, `chat/index.ts`, `read-label/index.ts`
- [ ] 12-09 설계 2절(`ask_requests`, `llm_usage` + `kind`·`name`·`error`, `model_prices`, `app_admins`, 사용자 하루 토큰 예산 429, `ops_summary`)
- [ ] 도구 실행 한 행씩. 스트림이 끝난 뒤 `EdgeRuntime.waitUntil`로 한 번에 쓰기
- [ ] 가격 값은 공급사 가격 페이지 원문을 열어 넣고 `source_url`·`checked_on` 기록. 못 열면 비용 0과 「가격 미확인」
- [ ] SQL 시험: 권한 없음, 비운영자 거절 (Docker 없으면 PGlite로)

### Task 3: 응답 캐시 (서버)
**Files:** Create `chat/lib/llm_cache.ts`; Modify `chat/handler.ts`, `chat/index.ts`, `read-label/index.ts`, 마이그레이션(위 파일에 이어서)
- [ ] 12-09 설계 1절 그대로: 적중·빗나감·만료·조회 실패·보류 버리기 조건·`LLM_CACHE=off`, `erase_my_cache`

### Task 4: 운영 화면과 지우기 (화면)
**Files:** Create `web/src/screens/Ops.tsx`(+test), `web/src/data/ops.ts`; Modify `web/src/App.tsx`, `web/src/app.css`, 「내 기록 모두 지우기」 함수와 개인정보 안내 문구
- [ ] `/ops`: 비운영자·오류는 「볼 수 없는 화면이에요」. 요청·오류·응답 시간·토큰·캐시 적중률·추정 비용, 날짜 막대(CSS), 목적별 토큰, 도구별 호출, 최근 오류. 데이터 0건 화면
- [ ] 비용 옆에 「NVIDIA 무료 모델이라 실제 요금은 0원. 상용 API였다면의 가정」
- [ ] 지우기 끝에 `erase_my_cache` 호출(함수가 없어도 지우기는 성공)
- [ ] 탭에 넣지 않고 「내 피부」 화면 맨 아래 작은 「운영 현황」 링크

### Task 5: 검토·배포 (조정자)
- [ ] 새 에이전트 한 명이 diff 전체를 검토(Review Focus 기준), 고치기
- [ ] 마이그레이션 적용, 함수 배포, 운영자 등록, `main` push, 운영 확인(같은 질문 두 번 캐시 적중, `/ops` 숫자, 톤 시험 23/23)
- [ ] `docs/agent-design.md`·README·vault 노트 갱신
