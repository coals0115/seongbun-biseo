# 성분 비서

화장품을 사기 전에 「이 성분, 나한테 괜찮나」를 **내가 정한 기준**으로 판정하고, 판정마다 근거를 보여 주는 웹 서비스다.

- 서비스: https://seongbun-biseo.vercel.app
- 고급웹프로그래밍(2026-2학기) 기말 프로젝트

## 무엇을 하나

| 하는 일 | 어디서 |
|---|---|
| 제품 검색(브랜드·이름·종류·성분, 여러 낱말)과 내 기준 판정(통과·감점·제외) | 검색, 제품 화면 |
| 성분 비서에 없는 제품도 전성분 사진을 찍거나 글을 붙여 넣으면 바로 판정 | 전성분 확인(`/check`), 물어보기 |
| 내 기준 정하기: 처음 기준 4개, 골라 켜는 기준 8개, 내가 고른 성분 | 내 기준 |
| 성분별 연구 근거(용도마다 근거 등급과 출처 논문), 같은 성분 가성비 비교 | 성분 근거 정리(`/topic/…`) |
| 성분 사전(영문 이름·하는 일·정의)과 그 성분이 든 제품 | 성분 화면(`/ing/…`) |
| 화장대에 담은 제품으로 아침·저녁 루틴, 같이 쓸 때 지킬 것 | 내 화장대 |
| 트러블 상태별 처치와 약국에서 살 수 있는 약(식약처 허가 정보) | 트러블 처치 |
| 근거 문서를 찾아 출처와 함께 답하는 대화 | 물어보기 |

판정은 AI 가 하지 않는다. 전성분과 기준 목록을 비교하는 규칙(코어 함수)이 하고, AI(물어보기)는 그 결과와 근거 문서를 옮겨 설명한다. 답의 문장마다 도구 결과로 받쳐지는지 다시 검사한다.

## 구조

```
web/                         React(Vite) 웹 앱. Vercel 에 배포
supabase/
  functions/_shared/core/    판정·함량·가성비·루틴·조합 계산(브라우저와 함수가 같이 쓴다)
  functions/_shared/data/    기준·성분 주제·조합·처치 데이터
  functions/chat/            물어보기 Edge Function(LangGraph: 분류 → 도구 → 답 → 근거 검사)
  functions/read-label/      전성분 사진 읽기 Edge Function(사진에서 전성분 글자만 옮겨 적는다. 판정은 코어가 한다)
  migrations/                DB 스키마(제품·성분 사전·근거 문서·개인 표, RLS)
scripts/                     데이터 받기·넣기·평가
docs/                        배포(deploy.md), 데이터 채우기(data.md), 설계·계획(superpowers/)
```

- DB: Supabase(Postgres + pgvector). 공개 표는 읽기만, 개인 표(내 기준·화장대·대화)는 본인 행만(RLS).
- 로그인: 익명 로그인으로 시작하고, 구글 계정에 연결하면 기기를 바꿔도 이어진다.
- 모델: NVIDIA Build 의 `nemotron-3.5-super-vl-120b-a12b`(생각 끔), 임베딩 `nemotron-3.5-embed-1b`.

## 데이터와 출처

| 데이터 | 출처 |
|---|---|
| 제품(전성분·가격·용량·사진) | 올리브영 상품 정보 제공 고시 |
| 성분 사전 | 식품의약품안전처 화장품 원료성분정보, EU CosIng(하는 일) |
| 성분 근거 | PubMed 논문 초록(목록: `scripts/data/papers.csv`, `scripts/data/topics_extra_papers.json`) |
| 알레르기 유발 성분 25종 | 「화장품 사용할 때의 주의사항 및 알레르기 유발성분 표시에 관한 규정」 별표 2 |
| 일반의약품 외용제 | 식품의약품안전처 의약품 제품 허가정보 |

받는 순서와 명령은 [docs/data.md](docs/data.md)에 있다.

## 돌려 보기

```bash
# 테스트
deno test -A supabase/functions/_shared/
deno test -A --config supabase/functions/chat/deno.json supabase/functions/chat/
deno test -A scripts/
npm --prefix web test -- --run

# 웹 개발 서버(클라우드 DB 를 본다). web/.env.local 에 VITE_SUPABASE_URL·VITE_SUPABASE_ANON_KEY 가 있어야 한다
npm --prefix web run dev
```

배포 순서는 [docs/deploy.md](docs/deploy.md)에 있다.

## 한계

- 제품은 올리브영에서 파는 것만 있다. 다른 곳의 제품은 전성분을 붙여 넣어 확인한다.
- 함량을 알 수 있는 제품은 일부다(제품명이나 전성분에 %가 적힌 것, 기능성 고시 원료). 나머지는 「함량 모름」으로 보여 준다.
- 골라 켜는 기준(파라벤·실리콘 등)은 해롭다는 판정이 아니다. 피하고 싶은 사람이 켜는 거르기다.
- 진단이나 처방을 하지 않는다. 처방약·깊은 염증 질문은 피부과로 안내한다.
