# 스킨디깅

화장품을 사기 전에 「이 성분, 나한테 괜찮나」를 **내가 정한 기준**으로 확인하고, 근거를 보여 주는 웹 서비스예요.

- [스킨디깅 열기](https://seongbun-biseo.vercel.app)
- 고급웹프로그래밍(2026-2학기) 기말 프로젝트
- 에이전트 설계 문서: [docs/agent-design.md](docs/agent-design.md)

## 30초 설명

1. 피하고 싶은 성분을 정해요(향료, 알코올 등).
2. 제품을 검색하거나 전성분을 붙여 넣으면 **코드 규칙**이 통과·감점·제외를 판정해요. AI가 판정하지 않아요.
3. 가운데 채팅 탭에 고민을 그대로 쓰면, AI가 물은 것을 모두 뽑아 필요한 것만 찾고, 물음마다 결론을 먼저 답해요. 안 사도 되는 것도 말해요. 제품은 골라 달라고 했을 때만 3개까지 보여 줘요.
4. AI 답은 칸마다 근거와 대조한 뒤에 보여 줘요. 위험한 질문(처방약, 심한 증상)은 AI에게 넘기지 않고 피부과를 안내해요.

## 무엇을 하나

| 하는 일 | 어디서 |
|---|---|
| 고민 글을 읽고 근거를 찾아 답하는 대화(순서, 같이 쓰기, 돈값, 후보 고르기, 이상 반응) | 채팅 탭(`/chat`)과 화면별 「물어보기」 |
| 제품 검색(브랜드·이름·종류·성분)과 내 기준 판정 | 검색, 제품 화면 |
| 전성분 사진을 찍거나 글을 붙여 넣어 바로 판정 | 전성분 확인(`/check`), 물어보기 |
| 내 기준 정하기: 처음 기준 4개, 골라 켜는 기준 8개, 내가 고른 성분 | 내 피부(`/me`) |
| 성분 사전, 성분별 연구 근거, 그 성분이 든 제품 | 성분 화면(`/ing/…`) |
| 담은 제품으로 아침·저녁 루틴, 같이 쓸 때 지킬 것 | 내 루틴(`/shelf`) |
| 고민 선택·고민별 제품 탐색 | 홈(`/`), 고민 상세(`/concern/:id`) |
| 트러블 상태별 처치와 약국에서 살 수 있는 약 | `/care/…` |
| 운영 현황: 최근 7일의 요청·오류·토큰·캐시 적중률·응답 시간·추정 비용. 운영자만 볼 수 있어요 | `/ops` (`web/src/screens/Ops.tsx`) |

## 구조

```mermaid
flowchart LR
  subgraph B[브라우저]
    W[React 앱 + 판정 코어]
  end
  V[Vercel 정적 호스팅]
  subgraph SB[Supabase]
    AU[Auth]
    DB[(Postgres + pgvector, RLS)]
    ST[Storage 제품 색인]
    CH[Edge Function chat]
    RL[Edge Function read-label]
  end
  NV[NVIDIA 모델 API]

  V -->|HTTPS 화면 파일| W
  W -->|HTTPS 익명·구글 로그인| AU
  W -->|HTTPS REST 사용자 JWT| DB
  W -->|HTTPS 공개 파일| ST
  W -->|HTTPS 질문, 응답은 SSE| CH
  W -->|HTTPS 사진| RL
  CH -->|토큰 확인| AU
  CH -->|HTTPS REST·RPC 사용자 JWT| DB
  RL -->|토큰 확인| AU
  RL -->|RPC 횟수 확인| DB
  CH -->|서비스 키: 응답 캐시·사용 기록| DB
  RL -->|서비스 키: 응답 캐시·사용 기록| DB
  CH -->|HTTPS 대화·임베딩| NV
  RL -->|HTTPS 사진 읽기| NV
```

그림 밖의 것: 브라우저는 제품 사진을 올리브영 이미지 서버에서 직접 받고, 오류 수집(Sentry)은 설정값이 있을 때만 켜져요(`web/src/lib/sentry.ts`).

```
web/                          React(Vite) 웹 앱. Vercel 에 배포
supabase/
  functions/_shared/core/     판정·함량·가성비·루틴·조합 계산(브라우저와 함수가 같이 써요)
  functions/_shared/data/     기준·성분 주제·조합·처치 데이터
  functions/chat/             물어보기 함수(LangGraph)
  functions/chat-v2/          같은 코드를 다른 이름으로 올리는 진입점
  functions/read-label/       전성분 사진에서 글자만 옮겨 적는 함수(판정은 코어가 해요)
  functions/eval-retrieval/   검색 평가용 임시 함수
  migrations/                 DB 표, 권한(RLS), 검색 함수
scripts/                      데이터 받기·넣기·평가
docs/                         설계(agent-design.md), 평가(eval-log.md), 배포(deploy.md), 데이터(data.md)
```

- 모델: NVIDIA Build 의 `nemotron-3.5-super-vl-120b-a12b`(생각 끔), 임베딩 `nemotron-3.5-embed-1b`.
- 로그인: 익명 로그인으로 시작하고, 구글 계정에 연결하면 기기를 바꿔도 이어져요.

## 코드 읽는 순서

`chat/` 은 `supabase/functions/chat/` 이에요.

| 순서 | 파일 | 볼 것 |
|---|---|---|
| 1 | `supabase/functions/chat/graph.ts` | 맨 위 주석(흐름과 화면 약속), `buildGraph`: read → agent ⇄ tools → answer ⇄ check → render |
| 2 | `supabase/functions/chat/flow/` | `read.ts`·`answer.ts`(구조화 출력), `check.ts`(근거 확인), `render.ts`(글 조립), `basics.ts`(바르는 법과 출처) |
| 3 | `supabase/functions/chat/prompts.ts`, `router.ts` | 단계별 프롬프트, 모델 앞의 안전 규칙 |
| 4 | `supabase/functions/chat/tools.ts` | `makeTools`: 도구 10개, 중복 호출 차단, `searchEvidence` |
| 5 | `supabase/functions/chat/handler.ts` | `makeHandler`: 인증, 입력 검사, 횟수 한도, 응답 스트림 |
| 6 | `supabase/functions/_shared/core/judge.ts` | `judge`: 통과·감점·제외 규칙 |
| 7 | `supabase/functions/chat/lib/retry.ts`, `budget.ts`, `structured.ts` | 다시 부르기, 요청당 호출 상한, 형식 오류 재요청 |
| 8 | `supabase/functions/chat/lib/usage.ts`, `llm_cache.ts`, `service.ts` | 호출 기록, 응답 캐시, 서비스 키를 쓰는 곳 |
| 9 | `supabase/migrations/` | `20261123000000_schema.sql`(RLS), `20261207020000_harden.sql`(권한), `20261211000000_ask_guard.sql`(한도), `20261211020000_usage_cache.sql`(기록·캐시·운영 현황), `20261211030000_prune_daily.sql`(매일 정리) |
| 10 | `web/src/ask/AskSheet.tsx` | 채팅 화면: 전송, 중단, 대화 복원 |

## 실패와 비용을 다루는 장치

| 장치 | 하는 일 | 어디서 |
|---|---|---|
| 다시 부르기 | 429·5xx·시간 초과·연결 실패만, 기다리는 시간을 늘려 가며(지수 백오프) 최대 2번 더 | `chat/lib/retry.ts` |
| 호출 상한 | 질문 하나에 LLM 호출 14번까지. 넘거나 오류가 나면 찾은 자료 제목과 「여기까지만 확인했어요」를 보여 줘요 | `chat/lib/budget.ts`, `chat/handler.ts` `guarded` |
| 중복 차단 | 같은 질문 안에서 같은 도구를 같은 값으로 또 부르면 실행하지 않아요 | `chat/tools.ts` `makeTools` |
| 반복 상한 | 도구 호출 반복은 2번까지, 근거 검색은 3번까지. 넘으면 모은 것으로 답해요 | `chat/graph.ts` `MAX_TOOL_ROUNDS` |
| 형식 재요청 | 읽기·답·확인에서 모델 출력이 형식에 안 맞으면 이유를 알려 주고 1번 더 | `chat/lib/structured.ts` |
| 대화 길이 | 모델에는 최근 5턴과 이번 질문만 보내요 | `chat/graph.ts` `talk` |
| 응답 캐시 | 모델 호출의 입력이 똑같으면 저장한 답을 7일 동안 다시 써요 | `chat/lib/llm_cache.ts` |
| 사용 기록 | 모델·임베딩·도구 호출마다 시간·토큰·오류를 남겨요. 질문과 답 글은 넣지 않아요 | `chat/lib/usage.ts` |
| 토큰 예산 | 한 사람이 24시간에 300만 토큰을 넘으면 거절해요 | `chat/handler.ts` `ASK_TOKEN_DAY` |
| 매일 정리 | 만료된 캐시와 90일 지난 사용 기록을 지워요 | `20261211030000_prune_daily.sql` |

## 보안 설계

| 막는 것 | 방법 | 어디서 |
|---|---|---|
| 남의 기록 읽기·쓰기 | 개인 표는 본인 행만(RLS). 메시지는 대화 주인까지 확인 | `20261123000000_schema.sql` |
| 공개 데이터 바꾸기 | 권한을 모두 거두고 필요한 것만 다시 줌. 제품·문서는 읽기만 | `20261207020000_harden.sql` |
| 로그인 없는 호출 | 함수가 직접 `auth.getUser` 로 확인 | `chat/lib/auth.ts` `userClient` |
| 함수의 과한 권한 | 사용자 데이터는 사용자 토큰으로만 읽어요. 관리자 권한인 서비스 키는 응답 캐시와 사용 기록에만 써요 | `chat/lib/auth.ts`, `chat/lib/service.ts` |
| 캐시·기록 표 훔쳐보기 | 브라우저 권한을 모두 거두고 서비스 키만 접근 | `20261211020000_usage_cache.sql` |
| 운영 현황 아무나 보기 | DB 함수가 운영자 표(`app_admins`)를 확인 | `20261211020000_usage_cache.sql` `ops_summary` |
| 모델 키 유출 | NVIDIA 키는 함수 비밀값에만. 브라우저에는 공개 키만 | `chat/index.ts` |
| 질문 남용 | 1인 10분 20번·하루 200번, 전체 1시간 600번·하루 5000번. 기록은 DB 함수만 씀 | `20261211000000_ask_guard.sql` |
| 비용 남용 | 1인 24시간 300만 토큰(물어보기만) | `chat/handler.ts`, `my_chat_tokens` |
| 큰 요청, 많은 저장 | 요청 200KB·40개, 사진 크기, 표별 행 수 제한 | `chat/handler.ts`, `read-label/index.ts`, `harden.sql` |
| 가짜 대화 기록 | 보낸 기록에서 글만 남기고 도구 결과는 버림. `system` 역할은 거절 | `chat/handler.ts` `sanitizeHistory` |
| 글 속에 심은 지시문(프롬프트 주입) | 외부 글을 `<data>` 로 감싸고 따르지 말라고 지시. 도구는 모두 읽기 전용 | `chat/prompts.ts` `wrapData` |
| 검사 전 초안·내부 오류 노출 | 확인을 마친 답만 보냄. 오류 내용은 서버 로그에만 | `chat/handler.ts` `markTexts`, `guarded` |

남은 약점이에요.

- 횟수 기록이나 토큰 합 읽기가 실패하면 막지 않고 통과시켜요.
- 서비스 키를 「캐시와 기록에만」 쓰는 것은 코드로 지키는 약속이에요. 키 자체의 권한은 더 커요.
- 응답 캐시는 사용자별로 나누지 않아요. 모델에 들어가는 입력이 똑같으면 다른 사람의 요청에서 만든 답이 쓰여요.
- 익명 계정을 새로 만들면 1인 한도를 피할 수 있어요. 여러 계정으로 전체 한도를 채우면 다른 사람도 잠시 못 물어요.
- 대화 기록의 AI 답 글은 사용자가 요청을 조작하면 지어낼 수 있어요(자기 대화에만 영향).
- 프롬프트 주입 방어는 지시일 뿐이라 완전하지 않아요.
- CORS 는 모든 출처를 허용해요. 호출에는 로그인 토큰이 필요해요(`chat/lib/http.ts`).

질문과 대화는 답을 만들려고 NVIDIA API 로 보내요. 만든 답은 캐시에 7일, 사용 기록은 90일 두어요. 「내 기록 모두 지우기」는 내 요청으로 만든 캐시도 지우고, 사용 기록은 지우지 않아요(`web/src/lib/erase.ts`). 화면의 안내는 `/privacy` 에 있어요.

## 평가 결과

**판정 규칙** (`scripts/eval/kr1.ts`, 결과 `scripts/eval/out/kr1_2026-12-09.json`, 립·쿠션 50개)

| 구성 | 정답표와 일치 |
|---|---|
| 규칙 코드 | 50/50 |
| 모델 단독 | 49/50 |

정답표는 같은 규칙에서 나왔어요. 그래서 **독립 정확도가 아니라** 코드가 규칙을 그대로 옮겼는지 본 거예요. 표본은 판정별로 고르게 뽑았어요.

**근거 검색** (`docs/eval-log.md`, test 에서 답이 있는 문항 10개)

| 구성 | Hit@5 | MRR@5 | 다중 근거 모두@5 | 평균 ms |
|---|---|---|---|---|
| 벡터 검색 | 0.90 | 0.85 | 1.00 | 410 |
| 리랭킹(지금 서비스) | 1.00 | 0.95 | 0.50 | 963 |

문항이 적어서 한 문항이 값을 크게 움직여요.

**실제 커뮤니티 글** (`docs/eval-log.md`)

- 흐름을 고치기 전(2026-12-11): 글 18개 중 제대로 답한 것 2개
- 고친 뒤: 아직 재지 않았어요(배포 뒤에 같은 18개와 새 글 12개로 잴 예정)

**응답 캐시** (2026-12-11 운영에서 확인, 같은 질문을 두 번 물었을 때의 첫 번째 → 두 번째 응답 시간)

- 12.1초 → 3.4초
- 9.5초 → 2.3초
- 6.8초 → 0.7초

**자동 테스트** (2026-12-12 실행)

| 대상 | 결과 |
|---|---|
| 채팅 함수 | 139 통과, 5 건너뜀 |
| 웹 | 516 통과, 5 건너뜀 |
| 판정 코어·데이터·사진 읽기 | 154 통과 |
| 스크립트, 기록·캐시 DB 권한, 사진 읽기 재시도·캐시 | 91 통과, 1 건너뜀 |

건너뛴 테스트에는 로컬 DB 가 있어야 도는 것이 있어요.

## 아직 안 한 것

- 에이전트가 맞는 도구를 골랐는지 채점하는 평가
- 단계별 입력·출력 글까지 남기는 기록(지금은 호출마다 시간·토큰·오류만)
- 질문 하나의 토큰 상한과 전체 시간 상한(지금은 호출 수 14번과 하루 토큰 합)
- 뜻이 비슷한 질문의 캐시(지금은 입력이 똑같을 때만), 중간 저장(체크포인트), AI 가 스스로 저장하는 장기 기억
- 중단했을 때 서버의 모델 호출까지 멈추는지 확인
- 질문 횟수 기록(`ask_log`)의 자동 삭제

## 데이터와 출처

| 데이터 | 출처 |
|---|---|
| 제품(전성분·가격·용량·사진) | 올리브영 상품 정보 제공 고시 |
| 성분 사전 | 식품의약품안전처 화장품 원료성분정보, EU CosIng(하는 일) |
| 성분 근거 | PubMed 논문 초록(목록: `scripts/data/papers.csv`, `scripts/data/topics_extra_papers.json`) |
| 알레르기 유발 성분 25종 | 「화장품 사용할 때의 주의사항 및 알레르기 유발성분 표시에 관한 규정」 별표 2 |
| 일반의약품 외용제 | 식품의약품안전처 의약품 제품 허가정보 |

받는 순서와 명령은 [docs/data.md](docs/data.md)에 있어요.

## 돌려 보기

```bash
# 테스트
deno test -A --no-lock supabase/functions/_shared/ supabase/functions/read-label/
deno test -A --no-lock --config supabase/functions/chat/deno.json supabase/functions/chat/
deno test -A --no-lock --config supabase/functions/chat/deno.json scripts/
deno test -A --no-lock --config supabase/functions/chat/deno.json supabase/tests/usage_cache_test.ts supabase/tests/read_label_test.ts
npm --prefix web install
npm --prefix web test -- --run

# 웹 개발 서버. web/.env.local 에 VITE_SUPABASE_URL·VITE_SUPABASE_ANON_KEY 가 있어야 해요
npm --prefix web run dev
```

배포 순서는 [docs/deploy.md](docs/deploy.md)에 있어요.

## 한계

- 제품은 올리브영에서 파는 것만 있어요. 다른 곳의 제품은 전성분을 붙여 넣어 확인해요.
- 함량을 알 수 있는 제품은 일부예요(제품명이나 전성분에 %가 적힌 것, 기능성 고시 원료). 나머지는 「함량 모름」으로 보여 줘요.
- 골라 켜는 기준(파라벤·실리콘 등)은 해롭다는 판정이 아니에요. 피하고 싶은 사람이 켜는 거르기예요.
- 진단이나 처방을 하지 않아요. 처방약·깊은 염증 질문은 피부과로 안내해요.
