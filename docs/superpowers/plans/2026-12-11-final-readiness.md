# 기말 발표 전 보강 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: superpowers:subagent-driven-development. Task 1·2·3은 파일이 겹치지 않아 동시에 진행한다. **커밋·배포·DB 변경은 하지 않는다.** 조정자가 검토 뒤 한다.

**Goal:** 12-12 발표 전에 리뷰에서 걸릴 구멍을 막고, 검색을 평가해 개선하고, 새 화면을 운영에 올린다.

**Architecture:** 기존 구조 그대로(React + Supabase Edge Function + LangGraph). 새 구조를 들이지 않는다.

**Tech Stack:** Deno, TypeScript, React, Supabase(pgvector, RLS), AI SDK

**Spec:** `docs/superpowers/specs/2026-12-11-final-readiness-design.md`

## Global Constraints
- 레포 `/Users/chaemin/IdealProjects/seongbun-biseo`, 브랜치 `v2`. `supabase/functions/eval-proxy/`는 남의 것이라 건드리지 않는다.
- `.env` 파일은 읽지 않는다. 비밀값을 출력하지 않는다.
- 테스트를 먼저 쓴다. 서버: `deno test --allow-all --config supabase/functions/chat/deno.json supabase/functions/chat/` 가 모두 통과(현재 190 통과). 웹: `npm --prefix web test -- --run` 과 `npm --prefix web run build` 통과.
- 마이그레이션은 기존 객체의 입출력 모양을 바꾸지 않는다.
- 사용자에게 보이는 글은 해요체.

## Review Focus
- 한도를 넘은 사용자가 계속 눌러도 서비스 전체 한도가 줄지 않아야 한다.
- 복원한 대화에서 검사를 통과하지 못한 초안이 되살아나면 안 된다.
- 중단한 뒤 다음 질문이 정상으로 가야 한다.
- 키워드 검색어에 `%`, `_`, 따옴표가 있어도 오류가 나지 않아야 한다.
- 대화 복원이 실패해도 새 대화는 되어야 한다.

### Task 1: 서버 구멍 막기
**Files:** Create `supabase/migrations/20261211000000_ask_guard.sql`; Modify `chat/prompts.ts`·`chat/graph.ts`(날짜, trace), `chat/tone/tone.ts`(trace), `supabase/functions/read-label/index.ts`; Test 해당 `_test.ts`
- [ ] `ask_log`의 authenticated insert 권한·정책 회수(`ask_tick`은 security definer라 계속 기록). `ask_tick`: 본인 10분 20회 또는 하루 200회를 이미 채웠으면 기록하지 않고 초과 값을 돌려준다. 반환 모양 `(recent int, day int)` 유지
- [ ] `toneData`는 `trace`를 브라우저로 보내지 않는다. 대신 `logInfo`류 한 줄 JSON(`event:"tone_trace"`)으로 서버에 남긴다
- [ ] 에이전트·톤 답 프롬프트에 `오늘은 YYYY-MM-DD(Asia/Seoul)` 를 요청마다 넣는다. `export function todaySeoul(now: Date): string`
- [ ] `read-label`: `finish_reason === "length"` 면 성분 목록을 돌려주지 않고 「글이 길어 다 읽지 못했어요. 나눠 찍어 주세요」 오류

### Task 2: 화면 — 중단, 대화 복원, 하단 탭
**Files:** Modify `web/src/ask/AskSheet.tsx`, `web/src/data/conversations.ts`, `web/src/App.tsx`, `web/src/app.css`; Test 옆의 `*.test.ts(x)`
- [ ] 답을 기다리는 동안 보내기 자리에 「중단」 버튼(`useChat`의 `stop`). 중단 뒤 입력이 다시 열린다
- [ ] 첫 화면 채팅은 열 때 가장 최근 대화의 메시지를 읽어 보여 준다(`messages` 표, 본인 RLS). 「새 대화」로 비운다. 읽기 실패는 조용히 빈 대화. 톤 카드·선택지가 저장돼 있지 않으면 저장 파트에 포함한다
- [ ] `v2`에서 뺀 `Tabs`를 되살린다. 홈 탭 = 채팅 첫 화면. 홈에서는 「물어보기」 시트를 또 열지 않는다. 기존 `Home` 화면이 갖던 입구(고민 화면 등)는 `/concern` 경로로 계속 닿아야 한다
- [ ] 탭이 입력창을 가리지 않는다(430px 너비 Playwright 화면 캡처로 확인)

### Task 3: 검색 평가와 개선 (7주차)
**Files:** Create `scripts/eval/retrieval-set.json`, `scripts/eval/retrieval.ts`, `supabase/functions/eval-retrieval/index.ts`, `supabase/migrations/20261211010000_hybrid.sql`, `docs/eval-log.md`; Modify `chat/lib/supabase_store.ts`, `chat/lib/store.ts`, `chat/tools.ts`
- [ ] 평가셋 40문항 이상: dev 28 / test 12, 유형 6(직접, 표현 바꿈, 식별자, 다중 근거, 대화 의존, 답 없음), 답 없음 15%. 정답은 문서 조각 id 가 아니라 본문 구절(10-30자)이나 문서 제목. 정답 구절은 레포의 원자료(`scripts/lib/docs.ts`가 만드는 조각)에서 실제로 확인
- [ ] 지표 함수 `hitAtK`, `mrr` 단위 테스트
- [ ] `hybrid_documents(query_text text, query_embedding halfvec(2048), k int, kinds text[] default null)`: 벡터 순위와 키워드 순위(pg_trgm 또는 낱말 포함 수, 한국어 조사 고려)를 RRF(1/(60+rank))로 합친다. security invoker. 반환 모양은 `match_documents`와 같고 `similarity`는 코사인 값 유지
- [ ] 임시 평가 함수 `eval-retrieval`: `Authorization: Bearer $EVAL_TOKEN` 필수, `{query, mode: "vector"|"hybrid"|"rerank"}` → 순위 목록. 서비스와 같은 임베딩·같은 DB를 쓴다. 리랭킹은 채팅 모델의 구조화 출력으로 상위 20 → 5
- [ ] **여기서 멈추고 조정자에게 보고**(DB 변경·배포 필요). 배포 뒤 이어서 기준선 → 임계값(답 있음/없음 최고 유사도 분포) → hybrid → rerank 를 dev 로 비교, 고른 구성을 test 로 한 번
- [ ] 나아진 구성만 `searchEvidence`에 켠다. 결과 표와 고른 이유를 `docs/eval-log.md`에 기록

### Task 4: 리뷰 문서 (Task 1-3 뒤)
**Files:** Create `docs/agent-design.md`; Modify `README.md`
- [ ] 12주차 13칸을 코드 위치와 함께 채운다. 최악 LLM 호출 수를 길마다 계산, 평가 항목 3-5개와 실제 값
- [ ] README: 30초 설명, 구조 그림, 읽는 순서, 보안 설계, 평가 결과, 아직 안 한 것

### Task 5: 배포 (조정자)
- [ ] `supabase db push --remote --dry-run` 확인 뒤 push, `chat`·`chat-v2`·`read-label` 배포, `v2`→`main` 병합 push(Vercel 자동 배포)
- [ ] 운영 주소에서 화면 흐름 확인(첫 화면, 탭, 중단, 새로고침 복원, 톤 대화), `eval-retrieval` 삭제와 `EVAL_TOKEN` 해제
