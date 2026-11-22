# 성분 비서 계획 2: Supabase 표·데이터·Edge Function 런타임 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 로컬 Supabase 스택(`supabase start`)에 설계 5.5의 표·RLS·근거 검색 RPC를 만들고, 실제 제품 283개와 근거 문서(논문 초록·고시 조문)를 넣고, `ai`·`@ai-sdk/langchain`·LangGraph가 Supabase Edge Runtime에서 도는지 확인한다.

**Architecture:** 스키마는 `supabase/migrations/`의 SQL 하나, 검사는 pgTAP(`supabase test db`). 데이터 넣기는 `scripts/`의 Deno 스크립트이고, 변환은 순수 함수(`scripts/lib/`)로 떼어 단위 테스트한다. 제품 변환은 계획 1 코어(`cleanInci`, `fromRaw`)를 그대로 쓴다. Edge Function `chat`은 이 계획에서 LLM 없이 고정 답을 스트리밍하는 최소 그래프로, 런타임 확인용이다(계획 3이 진짜 그래프로 바꾼다).

**Tech Stack:** Supabase CLI 3.x(로컬 Docker 스택: Postgres 17 + pgvector, Edge Runtime), SQL, pgTAP, Deno 2, `npm:@supabase/supabase-js@2`, `npm:@langchain/langgraph`, `npm:@ai-sdk/langchain`, `npm:ai`

**Spec:** `docs/superpowers/specs/2026-11-23-seongbun-biseo-design.md` (5.2 저장소, 5.5 DB 표와 RLS, 5.6 로그인, 5.7 「배포 환경에서 확인할 것」, 5.9 데이터 넣기)

**전체 계획 순서**: 1 판정 코어(끝남) → **2 Supabase(이 문서)** → 3 에이전트 → 4 화면 → 5 로그인·약 데이터·배포·KR 평가. 약(`drugs`) 데이터 넣기는 식약처 API 키가 필요해 계획 5로 미룬다. 표는 이 계획에서 만든다.

## Global Constraints

- 표 이름과 열은 설계 5.5 그대로: `products`, `drugs`, `documents`, `profiles`, `shelf_items`, `conversations`, `messages`
- 근거 임베딩은 `nvidia/nemotron-3.5-embed-1b`, 2048차원 → `embedding halfvec(2048)`, 인덱스는 HNSW `halfvec_cosine_ops`
- 근거 검색 RPC 시그니처: `match_documents(query_embedding halfvec(2048), k int, kinds text[] default null) returns table(id text, kind text, title text, url text, content text, similarity float)`. 키워드 검색을 섞지 않는다
- `products`·`drugs`·`documents`는 누구나 읽기(anon·authenticated), 쓰기는 service role만. `profiles`·`shelf_items`·`conversations`·`messages`는 `auth.uid()` 본인 행만 읽기·쓰기. 익명 로그인 사용자도 `authenticated` 역할이다
- 근거 DB에 사용자 vault 노트를 넣지 않는다(결정 D8). 넣는 것은 논문 초록과 고시 조문뿐이다
- NVIDIA 키는 환경변수 `NVIDIA_API_KEY`로만 읽는다. 코드·커밋·로그에 키를 남기지 않는다. 키가 없으면 임베딩 단계는 오류로 멈추고 안내한다(조용히 건너뛰지 않음)
- 함수의 npm 패키지 버전은 `supabase/functions/chat/deno.json`의 import map에 정확한 버전으로 고정한다
- 계획 1 코어(`supabase/functions/_shared/core/`)는 고치지 않는다. 필요하면 보고한다
- 명령은 저장소 루트(`/Users/chaemin/IdealProjects/seongbun-biseo`)에서 절대 경로로. 셸 훅이 `cd X && …`와 `for` 반복문을 막는다

## Review Focus

1. **다시 넣기**: 넣기 스크립트를 두 번 돌려도 행 수가 같다(upsert, id 고정) → Task 2·3 테스트
2. **다른 사용자 행**: 사용자 A가 B의 `shelf_items`·`profiles`·`messages`를 못 읽고 못 쓴다 → Task 1 pgTAP
3. **익명 사용자**: anon 키만으로는 `products`를 읽을 수 있고 `profiles`에는 못 쓴다 → Task 1 pgTAP
4. **초록 없는 논문**: Europe PMC가 초록을 못 주는 PMID는 건너뛰고 목록으로 보고한다. 제목만으로 문서를 만들지 않는다 → Task 3 테스트
5. **긴 고시 조문**: 조각 크기를 넘는 본문은 문단 경계로 나누고, 조각마다 같은 제목·출처가 붙는다 → Task 3 테스트

---

### Task 1: 로컬 Supabase와 스키마

**Files:**
- Create: `supabase/config.toml` (`supabase init`이 만든 것, `project_id = "seongbun-biseo"`, `[auth] enable_anonymous_sign_ins = true`)
- Create: `supabase/migrations/20261123000000_schema.sql`
- Test: `supabase/tests/schema_test.sql` (pgTAP)

**Interfaces:**
- Produces (표, 계획 3·4가 쓴다):
  - `products(id text pk, name text, display_name text, brand text, price int, ml numeric null, cat text, kind text, fn_any bool, fn text null, pa text null, pct numeric null, inci text[], inci_pct jsonb, tags text[], url text, image_url text null, collected_at timestamptz)`
  - `drugs(id text pk, name text, company text, ingredients text, efficacy text, class text check (class in ('일반의약품','의약외품','의료기기')), updated_at timestamptz)`
  - `documents(id text pk, kind text check (kind in ('paper','law','service')), title text, url text, pmid text null, chunk int, content text, embedding halfvec(2048) null)`
  - `profiles(user_id uuid pk references auth.users on delete cascade, skin text null, concerns text[] default '{}', rules text[] default '{}', answers jsonb default '{}', updated_at timestamptz)`
  - `shelf_items(user_id uuid references auth.users on delete cascade, product_id text references products, added_at timestamptz default now(), primary key(user_id, product_id))`
  - `conversations(id uuid pk default gen_random_uuid(), user_id uuid references auth.users on delete cascade, title text, created_at timestamptz default now())`
  - `messages(id text pk, conversation_id uuid references conversations on delete cascade, user_id uuid references auth.users on delete cascade, role text, parts jsonb, created_at timestamptz default now())`
  - RPC `match_documents` (Global Constraints 시그니처), `security invoker`, `stable`

- [ ] **Step 1: 로컬 스택 띄우기** — Run: `supabase init` (이미 있으면 건너뜀) 후 `supabase start`. Expected: `API URL: http://127.0.0.1:54321`, `anon key`, `service_role key` 출력. Docker는 colima로 이미 떠 있다
- [ ] **Step 2: 실패하는 pgTAP 작성** (`supabase/tests/schema_test.sql`)

```sql
begin;
select plan(12);
select has_table('public','products','products 표');
select has_table('public','documents','documents 표');
select col_type_is('public','documents','embedding','halfvec(2048)','embedding 은 halfvec(2048)');
select has_function('public','match_documents', array['halfvec','integer','text[]'], '근거 검색 RPC');
select is((select count(*)::int from pg_indexes where tablename='documents' and indexdef ilike '%hnsw%halfvec_cosine_ops%'), 1, 'HNSW 인덱스');
-- 두 사용자
insert into auth.users(id, email) values ('00000000-0000-0000-0000-00000000000a','a@t'),('00000000-0000-0000-0000-00000000000b','b@t');
insert into products(id,name,display_name,brand,price,cat,kind,fn_any,inci,inci_pct,tags,url,collected_at) values ('T1','n','n','b',1000,'세럼','k',false,'{}','{}','{}','u',now());
insert into shelf_items(user_id,product_id) values ('00000000-0000-0000-0000-00000000000b','T1');
set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000a","role":"authenticated"}';
select is((select count(*)::int from products), 1, '로그인 사용자는 제품을 읽는다');
select is((select count(*)::int from shelf_items), 0, 'A 는 B 의 화장대를 못 본다');
select throws_ok($$insert into shelf_items(user_id,product_id) values ('00000000-0000-0000-0000-00000000000b','T1')$$, '42501', null, 'A 는 B 이름으로 못 담는다');
select lives_ok($$insert into shelf_items(user_id,product_id) values ('00000000-0000-0000-0000-00000000000a','T1')$$, 'A 는 자기 화장대에 담는다');
select throws_ok($$insert into products(id,name,display_name,brand,price,cat,kind,fn_any,inci,inci_pct,tags,url,collected_at) values ('T2','n','n','b',1,'세럼','k',false,'{}','{}','{}','u',now())$$, '42501', null, '로그인 사용자는 제품을 못 쓴다');
reset role;
set local role anon;
select is((select count(*)::int from products), 1, 'anon 은 제품을 읽는다');
select throws_ok($$insert into profiles(user_id) values ('00000000-0000-0000-0000-00000000000a')$$, '42501', null, 'anon 은 profiles 에 못 쓴다');
select * from finish();
rollback;
```

- [ ] **Step 3: 실패 확인** — Run: `supabase test db` / Expected: FAIL(표 없음)
- [ ] **Step 4: 마이그레이션 작성** — `create extension if not exists vector with schema extensions;` 후 Interfaces의 표, 모든 표에 RLS 켜기, 정책(공개 표 select to anon, authenticated / 개인 표 `for all to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()))`), 공개 표에는 insert/update/delete 정책을 만들지 않는다(service role은 RLS를 건너뛴다). `documents` HNSW 인덱스, `match_documents`는 `1 - (embedding <=> query_embedding)`을 similarity로, `embedding is not null`이고 `kinds is null or kind = any(kinds)`인 행만, similarity 내림차순 `limit k`. `products(cat)` 인덱스. `halfvec`은 `extensions.halfvec`으로 쓴다
- [ ] **Step 5: 적용과 통과 확인** — Run: `supabase db reset` 후 `supabase test db` / Expected: `ok` 12개, PASS
- [ ] **Step 6: 커밋** — `git commit -m "feat(db): 로컬 Supabase 스키마·RLS·근거 검색 RPC"`

### Task 2: 제품 넣기

**Files:**
- Create: `scripts/lib/product_row.ts`
- Create: `scripts/ingest-products.ts`
- Create: `scripts/lib/env.ts`
- Test: `scripts/lib/product_row_test.ts`, `scripts/ingest_products_test.ts`

**Interfaces:**
- Consumes: 계획 1 `fromRaw(id, raw): Product`, `RawProduct` (`supabase/functions/_shared/core/mod.ts`. `fromRaw`가 안에서 `cleanInci`를 쓴다)
- Produces:
  - `toProductRow(id: string, raw: RawProduct, collectedAt: string): ProductRow` — `ProductRow`는 Task 1 `products` 열 이름(snake_case) 그대로의 객체. `inci`는 `fromRaw` 결과(정리된 전성분), `inci_pct`는 `raw.inciPct`, `image_url`은 `null`
  - `supabaseAdmin(): SupabaseClient` (`env.ts`) — `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY` 환경변수, 없으면 `supabase status -o env`를 실행해 `API_URL`·`SERVICE_ROLE_KEY`를 읽는다
  - CLI: `deno run -A scripts/ingest-products.ts <제품 JSON 경로> [--collected-at 2026-11-22T00:00:00+09:00]` — 500개씩 upsert(`onConflict: "id"`), 끝에 `products: 283 upserted` 출력

- [ ] **Step 1: 실패하는 단위 테스트**

```ts
Deno.test("행은 정리된 전성분과 머리말 뗀 이름을 가진다", () => {
  const raw = loadRaw()["A000000002972"]; // @ 구분자가 섞인 제품
  const row = toProductRow("A000000002972", raw, "2026-11-22T00:00:00+09:00");
  assertEquals(row.inci.some((i) => i.includes("@")), false);
  assertEquals(row.id, "A000000002972");
  assertEquals(row.image_url, null);
});
Deno.test("용량 없는 제품은 ml 이 null", () => { /* raw.ml null 인 제품 하나로 row.ml === null */ });
```

(`loadRaw`는 `supabase/functions/_shared/core/testdata/products.json`을 import attribute로 읽는 테스트 도우미)

- [ ] **Step 2: 실패 확인** — Run: `deno test -A scripts/lib/` / Expected: FAIL
- [ ] **Step 3: 구현** — `toProductRow`, `env.ts`, `ingest-products.ts`
- [ ] **Step 4: 통합 테스트** (`scripts/ingest_products_test.ts`, 로컬 스택이 떠 있을 때만 돈다: `supabase status`가 실패하면 `ignore`) — 스크립트를 두 번 돌리고 `select count(*) from products` 가 둘 다 283
- [ ] **Step 5: 통과 확인** — Run: `deno test -A scripts/` / Expected: PASS
- [ ] **Step 6: 실제로 넣기** — Run: `deno run -A scripts/ingest-products.ts supabase/functions/_shared/core/testdata/products.json` / Expected: `products: 283 upserted`
- [ ] **Step 7: 커밋** — `git commit -m "feat(scripts): 제품 넣기"`

### Task 3: 근거 문서 넣기

**Files:**
- Create: `scripts/lib/docs.ts` (원문 → 조각, 묶음)
- Create: `scripts/lib/embed.ts`
- Create: `scripts/fetch-abstracts.ts`
- Create: `scripts/data/papers.csv` (복사: vault `_Attachments/같은 성분 같은 함량 효과 논문 목록 (2026-11).csv`)
- Create: `scripts/data/extra_pmids.json` (vault `_Attachments/성분 비서 RAG 시험 말뭉치 만들기 rag_build_corpus.py`의 `EXTRA_PMIDS` 6개)
- Create: `scripts/data/law.json` (복사: vault `_Attachments/성분 비서 RAG 시험 고시 원문.json`, 5개)
- Create: `scripts/data/abstracts.json` (`fetch-abstracts.ts` 결과, 커밋한다)
- Create: `scripts/ingest-docs.ts`
- Test: `scripts/lib/docs_test.ts`, `scripts/lib/embed_test.ts`

**Interfaces:**
- Produces:
  - `interface SourceDoc { id: string; kind: "paper" | "law"; title: string; url: string; pmid: string | null; text: string }`
  - `papersFrom(abstracts: Record<string, {title: string; abstract: string; journal: string; year: string} | null>): { docs: SourceDoc[]; skipped: string[] }` — 초록이 없거나 빈 PMID는 `skipped`. id는 `pmid-<PMID>`, url은 `https://pubmed.ncbi.nlm.nih.gov/<PMID>/`, text는 `제목\n\n초록`
  - `lawFrom(items: {id; title; url; text}[]): SourceDoc[]`
  - `chunk(doc: SourceDoc, maxChars = 1200): DocRow[]` — `DocRow`는 Task 1 `documents` 열(embedding 제외). 문단(`\n\n`) 경계로 자르고, 한 문단이 maxChars를 넘으면 문장 경계(`. `·`다. `)로 자른다. id는 `<doc.id>#<chunk>`, chunk는 0부터
  - `embedBatches(texts: string[], embed: (batch: string[]) => Promise<number[][]>, size = 16): Promise<number[][]>` — 순서를 지키고, 결과 차원이 2048이 아니면 throw
  - `nvidiaEmbed(apiKey: string): (batch: string[]) => Promise<number[][]>` — `POST https://integrate.api.nvidia.com/v1/embeddings`, model `nvidia/nemotron-3.5-embed-1b`, `input_type: "passage"`, `encoding_format: "float"`
  - CLI `deno run -A scripts/fetch-abstracts.ts` — Europe PMC(`https://www.ebi.ac.uk/europepmc/webservices/rest/search`, `EXT_ID:<pmid> AND SRC:MED`, `resultType=core`)로 CSV의 `PMID 숫자`와 extra를 받아 `scripts/data/abstracts.json`(있는 건 다시 안 받음, 요청 사이 250ms)
  - CLI `deno run -A scripts/ingest-docs.ts [--no-embed]` — `NVIDIA_API_KEY`가 없고 `--no-embed`도 없으면 `NVIDIA_API_KEY 가 없어요. 키를 넣거나 --no-embed 로 본문만 넣으세요` 출력 후 종료 코드 1. upsert(`onConflict: "id"`). 끝에 `documents: <n> chunks (<p> papers, <l> law, skipped <s>)`

- [ ] **Step 1: 실패하는 테스트** (`docs_test.ts`, `embed_test.ts`)

```ts
Deno.test("초록 없는 논문은 건너뛴다", () => {
  const r = papersFrom({ "1": { title: "T", abstract: "A", journal: "J", year: "2020" }, "2": null, "3": { title: "T3", abstract: "", journal: "", year: "" } });
  assertEquals(r.docs.map((d) => d.id), ["pmid-1"]);
  assertEquals(r.skipped, ["2", "3"]);
});
Deno.test("긴 조문은 문단으로 나누고 조각마다 제목·출처가 같다", () => {
  const doc = { id: "law-x", kind: "law" as const, title: "제목", url: "u", pmid: null, text: ("가".repeat(700) + "\n\n").repeat(3) };
  const rows = chunk(doc, 1200);
  assertEquals(rows.length, 3);
  assertEquals(rows.every((r) => r.title === "제목" && r.url === "u"), true);
  assertEquals(rows.map((r) => r.id), ["law-x#0", "law-x#1", "law-x#2"]);
});
Deno.test("묶음은 16개씩, 순서를 지킨다", async () => {
  const calls: number[] = [];
  const out = await embedBatches(Array.from({ length: 35 }, (_, i) => String(i)), async (b) => { calls.push(b.length); return b.map((t) => Array(2048).fill(Number(t))); });
  assertEquals(calls, [16, 16, 3]);
  assertEquals(out.map((v) => v[0]), Array.from({ length: 35 }, (_, i) => i));
});
Deno.test("차원이 2048 이 아니면 멈춘다", async () => {
  await assertRejects(() => embedBatches(["a"], async () => [[1, 2]]));
});
```

- [ ] **Step 2: 실패 확인** — Run: `deno test -A scripts/lib/` / Expected: FAIL
- [ ] **Step 3: 구현** — `docs.ts`, `embed.ts`
- [ ] **Step 4: 통과 확인** — Expected: PASS
- [ ] **Step 5: 초록 받기** — Run: `deno run -A scripts/fetch-abstracts.ts` / Expected: `abstracts: <n> fetched, <m> missing`
- [ ] **Step 6: 본문만 넣기** — Run: `deno run -A scripts/ingest-docs.ts --no-embed` / Expected: `documents: … chunks`. 다시 돌려도 같은 수. 키가 있으면(`NVIDIA_API_KEY`) 임베딩까지 넣고, 없으면 이 단계까지만 하고 보고에 적는다
- [ ] **Step 7: 커밋** — `git commit -m "feat(scripts): 근거 문서(논문 초록·고시) 넣기"`

### Task 4: Edge Function 런타임 확인

**Files:**
- Create: `supabase/functions/chat/index.ts`
- Create: `supabase/functions/chat/deno.json`
- Create: `scripts/smoke-chat.ts`
- (대비책일 때만) Create: `supabase/functions/_shared/stream/ui_stream.ts`, Test: `supabase/functions/_shared/stream/ui_stream_test.ts`
- Modify: `supabase/config.toml` (`[functions.chat] verify_jwt = false`는 이 계획에서만. 계획 5에서 켠다)

**Interfaces:**
- Produces:
  - `POST /functions/v1/chat` 본문 `{ messages: UIMessage[] }` → AI SDK UI 메시지 스트림(SSE). 이 계획에서는 LLM 없이: LangGraph `StateGraph(MessagesAnnotation)`에 노드 하나가 `config.writer({ type: "data-progress", data: { step: "ready" } })`를 보내고 `AIMessage("성분 비서 런타임 확인")`을 돌려준다. `toBaseMessages` → `graph.stream(…, { streamMode: ["values","messages","custom"] })` → `toUIMessageStream` → `createUIMessageStreamResponse`
  - `deno.json` import map: `@langchain/langgraph`, `@langchain/core`, `@ai-sdk/langchain`, `ai`, `zod`의 정확한 버전(`npm view <pkg> version`으로 지금 버전을 적는다)
  - 함수 환경변수 `LANGSMITH_CONFIG_FILE=/tmp/langsmith.json`(설계 5.7 해결책 1). 로컬은 `supabase/functions/.env`(gitignore)
  - `scripts/smoke-chat.ts`: 로컬 함수에 「안녕」을 보내 받은 SSE에서 `start`, `data-progress`, `text-delta`(본문에 「런타임 확인」), `finish`가 모두 왔는지 확인하고, 하나라도 없으면 종료 코드 1

- [ ] **Step 1: 함수와 스모크 작성**
- [ ] **Step 2: 실행** — Run: `supabase functions serve chat --env-file supabase/functions/.env` (백그라운드) 후 `deno run -A scripts/smoke-chat.ts` / Expected: `smoke: ok (start, data-progress, text-delta, finish)`
- [ ] **Step 3: `os.hostname` 결과 판정**
  - 통과하면: 보고에 「로컬 Edge Runtime(`supabase/edge-runtime` 이미지 버전 적기)에서 `ai`가 돈다」를 적는다. 대비책 파일은 만들지 않는다
  - `os.hostname`(또는 다른 권한) 오류면: 설계 5.7 대비책 (1)을 한다 — 서버에서 `ai`·`@ai-sdk/langchain`을 빼고 `ui_stream.ts`에 `toUiSse(stream: AsyncIterable<[mode, chunk]>): ReadableStream<Uint8Array>`를 쓴다. 테스트: 고정 입력 이벤트(`custom` 하나, `messages` 텍스트 조각 둘) → SSE 줄이 `data: {"type":"start"…}`, `data: {"type":"text-start"…}`, `text-delta` 2개, `text-end`, `data-progress`, `finish`, `data: [DONE]` 순서. 그 뒤 Step 2를 다시 통과시킨다
- [ ] **Step 4: 커밋** — `git commit -m "feat(chat): Edge Runtime 확인용 최소 그래프와 스모크"`
