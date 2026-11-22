# 성분 비서 계획 5: 구글 연결·평가·배포 준비 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 계정·키 없이 만들 수 있는 마지막 부분을 끝낸다: KR1 평가(사용자 판정표 대비 판정 코어 정확도)를 실제로 돌리고, KR2·KR3 질문셋과 실행기를 만들고, 구글 계정 연결·Sentry·Vercel 설정과 배포 순서 문서를 갖춘다. 약 데이터 넣기는 API 문서 기준으로 스크립트와 가짜 응답 테스트까지 만든다.

**Architecture:** 평가 정답은 판정 코어로 만들지 않는다(설계 5.10). KR1 정답은 사용자 vault의 전수 판정표에서 뽑고, 그 제품의 전성분은 이 맥의 수집 스킬로 받아 `products`에 넣는다. 실행기는 `scripts/eval/`의 Deno 스크립트이고, 모델이 필요한 구성(모델 단독·RAG만)은 `NVIDIA_API_KEY`가 있을 때만 돈다.

**Tech Stack:** Deno, supabase-js, 기존 수집 스킬(`~/.claude/skills/oliveyoung-product/bin/oy.mjs`, `~/.claude/skills/daiso-product`), React, `@sentry/react`, Vercel 설정 파일

**Spec:** `docs/superpowers/specs/2026-11-23-seongbun-biseo-design.md` (5.6 로그인, 5.9 약 데이터, 5.10 평가, 5.11 배포·운영)

## Global Constraints

- KR1 정답 = vault `02_Areas/health/`의 전수 판정표(립·쿠션)의 ✅/⚠️/❌. 판정표 규칙: ❌ = 향료·착향제(알레르기 표시 성분)·에센셜오일, ⚠️ = 면포 유발 목록·변성알코올 등 감점 요소. 코어 규칙 대응: ❌ ↔ `frag`(out), ⚠️ ↔ `come`·`alc`(cut), ✅ ↔ pass. 판정표의 ❓(전성분 확인 못 함)은 뺀다. 필터(선크림 UV 필터) 기준은 코어 규칙에 없으므로 선크림은 KR1에서 뺀다
- KR1 표본은 50개: 립 25·쿠션 25, 각 묶음 안에서 ✅·⚠️·❌을 가능한 한 고르게(판정표 비율이 치우치면 있는 만큼). 다이소와 올리브영 섞기. 표본은 고정 시드로 뽑아 `scripts/eval/data/kr1_sample.json`에 커밋한다
- 수집은 사용자 Mac의 기존 스킬만 쓴다. 올리브영 요청 사이 간격을 두고(스킬 문서의 권장), 429면 멈추고 남은 것을 보고한다. 창을 띄우지 않는다(스킬의 창 없는 Chrome)
- 사용자 vault 노트를 서비스 DB에 넣지 않는다(D8). 판정표는 평가 정답 파일로만 쓴다
- 비밀값(NVIDIA 키, 구글 OAuth 비밀, Sentry DSN, data.go.kr 키)은 코드·커밋에 넣지 않는다. 설정은 `env(…)` 자리표시자와 문서로만
- 명령은 절대 경로로. 셸 훅이 `cd X && …`와 `for`를 막는다

## Review Focus

1. **판정표와 수집 전성분이 다른 제품**(판정표 이후 리뉴얼): 정답과 코어가 다르면 「불일치」로 세고, 불일치 목록에 전성분 차이를 같이 적는다 → Task 1
2. **429로 수집이 끊김**: 이미 받은 것은 남기고 다시 돌리면 이어 받는다 → Task 1
3. **익명 사용자가 구글을 연결할 때 이미 그 구글 계정이 다른 사용자에 연결됨**: 오류 문장을 보이고 익명 데이터를 지우지 않는다 → Task 2
4. **Sentry DSN이 없음**: 아무것도 보내지 않고 앱은 그대로 돈다 → Task 3
5. **약 API가 빈 결과·오류**: 넣기 스크립트가 0건을 넣었다고 성공으로 끝내지 않는다 → Task 4

---

### Task 1: KR1 평가 데이터와 실행기

**Files:**
- Create: `scripts/eval/lib/judgment_table.ts` (판정표 마크다운 표 → `{ verdict: "pass"|"cut"|"out"; name; url; source: "daiso"|"oliveyoung"; reason }[]`)
- Create: `scripts/eval/sample_kr1.ts` (판정표 두 개 → 표본 50개 → `scripts/eval/data/kr1_sample.json`)
- Create: `scripts/eval/collect_kr1.ts` (표본의 전성분·가격·용량을 수집 스킬로 받아 `scripts/eval/data/kr1_products.json`, 이어 받기)
- Create: `scripts/eval/kr1.ts` (코어 `judge`로 판정 → 정답과 비교 → `scripts/eval/out/kr1_<날짜>.json`과 표 출력. `--model`이면 모델 단독 구성도 돈다: 키가 없으면 건너뛴다고 출력)
- Test: `scripts/eval/lib/judgment_table_test.ts`, `scripts/eval/kr1_test.ts`

**Interfaces:**
- Produces: `parseJudgmentTable(md: string): JudgedItem[]`; `scoreKr1(items: { expected: Level; actual: Level }[]): { n; correct; accuracy; confusion: Record<Level, Record<Level, number>> }`
- 수집 결과는 `RawProduct` 모양(계획 1 `RawProduct`)으로 맞춰 계획 2 `toProductRow`로 `products`에도 넣을 수 있게 한다(`cat`은 「립」·「쿠션」)

- [ ] **Step 1: 실패하는 테스트** — 판정표 줄 `| ✅ | [이름](url) | … |` 세 종류(✅⚠️❌)와 ❓ 줄을 파싱(❓ 제외). `scoreKr1` 혼동표
- [ ] **Step 2-4: 실패 확인 → 구현 → 통과**
- [ ] **Step 5: 실제로 돌리기** — 표본 뽑기 → 수집(시간·429 여부를 보고에) → `deno run -A scripts/eval/kr1.ts` / Expected: 정확도와 불일치 목록 출력
- [ ] **Step 6: 커밋** — `feat(eval): KR1 판정 정확도 평가(사용자 판정표 기준)`

### Task 2: 구글 계정 연결

**Files:**
- Modify: `supabase/config.toml` (`[auth.external.google] enabled = true`, `client_id = "env(GOOGLE_CLIENT_ID)"`, `secret = "env(GOOGLE_CLIENT_SECRET)"`, `redirect_uri` 자리, `[auth] enable_manual_linking = true`)
- Create: `web/src/lib/link.ts`, `web/src/components/SaveAccount.tsx`(화장대·내 기준 화면의 「저장해 두기」)
- Test: `web/src/lib/link.test.ts`

**Interfaces:**
- Produces: `linkGoogle(): Promise<{ ok: true } | { ok: false; message: string }>` — `supabase.auth.linkIdentity({ provider: "google", options: { redirectTo: location.origin + location.pathname } })`. 이미 다른 사용자에 연결된 계정 오류면 「이 구글 계정은 이미 다른 기록에 연결돼 있어요」. 익명 사용자가 아니면 버튼 대신 「구글 계정으로 저장됨」

- [ ] **Step 1-4** — 가짜 클라이언트로: 익명 → `linkIdentity` 1번, 오류 → 문장, 이미 연결 → 버튼 없음
- [ ] **Step 5: 커밋** — `feat(auth): 익명 사용자 구글 계정 연결`

### Task 3: 배포 준비(Vercel·Supabase·Sentry)와 순서 문서

**Files:**
- Create: `web/vercel.json` (SPA 되돌리기 `rewrites: [{ source: "/(.*)", destination: "/" }]`)
- Modify: `web/src/main.tsx` (Sentry: `VITE_SENTRY_DSN`이 있을 때만 `Sentry.init`, 없으면 아무것도 안 함)
- Modify: `supabase/functions/chat/handler.ts` (서버 오류를 `console.error`에 구조화해 남김. Supabase 함수 로그로 본다. Sentry Deno SDK는 넣지 않는다 — 키·DSN 없이 확인할 수 없어서)
- Modify: `supabase/config.toml` (`[functions.chat] verify_jwt` 주석 정리: 함수가 직접 `getUser`로 확인한다)
- Create: `docs/deploy.md` — 사용자가 아침에 할 순서: Supabase 프로젝트 만들기 → `supabase link` → `supabase db push` → 비밀값(`NVIDIA_API_KEY`, `LANGSMITH_CONFIG_FILE`) → `supabase functions deploy chat` → `scripts/smoke-chat.ts`를 클라우드 주소로(첫 확인 항목: `os.hostname`) → 넣기 스크립트(`SUPABASE_URL`·`SUPABASE_SERVICE_ROLE_KEY`를 그 셸에서만) → 익명 로그인 켜기 → Google Cloud OAuth 클라이언트 → Vercel 프로젝트(`web/` 루트, 환경변수) → Sentry. 각 단계에 정확한 명령·화면 이름·확인 방법
- Test: `web/src/lib/sentry.test.ts` (DSN 없음 → init 안 부름)

- [ ] **Step 1-4**
- [ ] **Step 5: 커밋** — `chore(deploy): Vercel·Sentry 설정과 배포 순서 문서`

### Task 4: 약 데이터 넣기

**Files:**
- Create: `scripts/ingest-drugs.ts`, `scripts/lib/drugs.ts`, `scripts/data/drug_fixture.json`(공식 문서의 응답 예시를 옮긴 가짜 응답)
- Test: `scripts/lib/drugs_test.ts`

**Interfaces:**
- Consumes: 식약처 의약품 제품 허가정보 API(data.go.kr 15095677). 요청·응답 필드는 공개 문서 페이지에서 확인해 보고에 원문 링크와 함께 적는다
- Produces: `filterAcneScar(items): DrugRow[]` — 외용제(연고·겔·크림·로션·패치)이면서 효능에 여드름·흉터·상처·창상 관련 말이 있는 것. 전문의약품은 넣지 않는다(설계 5.5: 「피부과 안내」만). `class`는 「일반의약품」·「의약외품」·「의료기기」
  - CLI: `DATA_GO_KR_KEY` 없으면 안내 후 종료 코드 1. 결과 0건이면 종료 코드 1(Review Focus 5)
- [ ] **Step 1-4**
- [ ] **Step 5: 커밋** — `feat(scripts): 식약처 약 데이터 넣기(키 오면 실행)`
