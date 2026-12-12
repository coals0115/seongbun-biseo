# 스킨디깅을 별도 계정에 배포하기

수업 과제를 실행하려면 [README의 로컬 실행 가이드](../README.md#돌려-보기)만 따라가면 된다. 이 문서는 자신의 Supabase와 Vercel 계정에 서비스를 새로 올리는 사람을 위한 절차다. 명령은 저장소 루트에서 실행한다.

## 1. 데이터베이스와 로그인

Supabase에서 프로젝트를 만든다. 프로젝트 설정에서 프로젝트 ID와 API 주소를 확인한다. 다음은 Supabase CLI 3.2 기준이다.

```sh
supabase login
supabase link --project-ref '본인의_프로젝트_ID'
supabase db push --remote --dry-run
supabase db push --remote
supabase migration list --remote
```

빈 프로젝트에서는 `supabase/migrations/`의 SQL 파일이 순서대로 적용된다. 마지막 명령에서 로컬과 원격의 버전이 모두 일치하는지 확인한다. 이 과정에서 제품·성분·근거 문서 표와 검색 함수, 사용자별 접근 정책을 만든다.

**Authentication → Sign In / Providers**에서 익명 로그인을 켠다. 브라우저에서 ‘로그인 없이 둘러보기’를 누르면 이 프로젝트에 익명 세션이 생긴다. Google 계정 연결도 제공하려면 수동 계정 연결을 켜고 4단계에서 복귀 주소를 설정한다.

## 2. 채팅과 전성분 사진 판독

Supabase 대시보드 **Edge Functions → Secrets**에 아래 값을 저장한다.

| 이름 | 값과 용도 |
|---|---|
| `NVIDIA_API_KEY` | 본인이 발급받은 NVIDIA API 키. 채팅, 검색용 임베딩, 전성분 사진 판독에 사용한다. |
| `LANGSMITH_CONFIG_FILE` | `/tmp/langsmith.json`. 함수 런타임에서 설정 파일 경로를 지정한다. |

```sh
supabase functions deploy chat --no-verify-jwt
supabase functions deploy read-label --no-verify-jwt
supabase functions list
```

두 함수 모두 요청 안의 세션을 `auth.getUser`로 확인한다. 목록에 `chat`과 `read-label`이 올라왔는지 확인한다. 서버에서만 쓰는 키는 Supabase와 아래 데이터 적재용 터미널에만 둔다.

## 3. 데이터 넣기

**본인이 만든 프로젝트**의 `SUPABASE_URL`과 서버용 `SUPABASE_SERVICE_ROLE_KEY`를 같은 터미널의 환경변수로 설정한다. 논문 검색까지 사용하려면 이 터미널에도 `NVIDIA_API_KEY`를 설정한다. Supabase 함수에 저장한 키와 데이터를 넣는 명령의 실행 환경은 별개다.

```sh
deno run -A scripts/ingest-products.ts supabase/functions/_shared/core/testdata/products.json --collected-at 2026-11-22T00:00:00+09:00
deno run -A scripts/build-index.ts
deno run -A scripts/ingest-docs.ts
```

- 첫 두 명령으로 제품 283개를 넣고 웹이 읽을 검색 색인을 Storage의 `app/products-index.json`에 만든다.
- 마지막 명령은 저장소에 포함된 PubMed 초록 115편, 식약처 고시 5건, 서비스 해설 48건을 총 339개 조각으로 나누어 임베딩한다. 초록을 확보하지 못한 PMID 1개는 제외된다.
- 모델 키 없이 본문 적재만 확인할 때는 마지막 명령에 `--no-embed`를 붙인다. 벡터 검색을 쓰려면 키를 설정한 뒤 옵션 없이 다시 실행한다.
- 운영 규모의 제품·성분 사전을 수집하는 방법은 [데이터 수집 기록](data.md)에 있다. 일반의약품을 추가하려면 식약처 의약품 제품 허가정보의 `DATA_GO_KR_KEY`를 설정한 뒤 `deno run -A scripts/ingest-drugs.ts --probe`로 응답 필드를 확인하고 같은 명령을 `--probe` 없이 실행한다.

## 4. 웹 배포와 Google 연결

Vercel에서 자신의 GitHub 저장소를 가져온다. 배포할 브랜치를 선택하고 다음 값을 설정한다.

| 설정 | 값 |
|---|---|
| Framework / Root Directory | Vite / `web` |
| Build Command / Output Directory | `npm run build` / `dist` |
| Include files outside the root directory in the Build Step | 켬. 웹에서 `supabase/functions/_shared`의 판정 코드를 가져온다. |
| `VITE_SUPABASE_URL` | 1단계에서 만든 프로젝트의 API 주소 |
| `VITE_SUPABASE_ANON_KEY` | 같은 프로젝트의 브라우저용 publishable 또는 anon 키 |
| `VITE_SENTRY_DSN` | 선택. 브라우저 오류를 Sentry에서 수집할 때 사용한다. |

배포 후 앱의 주소를 Supabase **Authentication → URL Configuration → Site URL**에 넣는다. **Redirect URLs**에 앱의 주소 뒤에 `/**`를 붙여 추가한다. 웹 환경변수를 변경하면 Vercel에서 다시 빌드한다.

Google 로그인을 제공하려면 Google Cloud에서 웹 애플리케이션용 OAuth 클라이언트를 만든다. 자바스크립트 원본에는 웹 앱 주소를, 승인된 리디렉션 URI에는 Supabase의 Google 공급자 설정에 표시된 콜백 주소를 넣는다. Supabase **Authentication → Sign In / Providers → Google**에서 클라이언트 ID와 비밀값을 입력하고 공급자를 켠다.

## 5. 배포 확인

1. 새 브라우저에서 앱의 첫 화면을 열고 **로그인 없이 둘러보기**를 누른다. ‘나이아신아마이드’를 검색해 제품 상세와 전성분이 열리는지 본다.
2. 제품을 **내 루틴에 담기**로 추가한다. 내 루틴 화면을 새로 고친 뒤에도 그 제품이 남는지 확인한다.
3. 채팅 탭에서 **PDRN 진짜 효과 있어?**를 누른다. 답변에 붙은 논문 링크를 열고 같은 대화에서 **그럼 사지 말까?**라고 묻는다.
4. 사진 판독을 사용한다면 **전성분으로 확인하기**에서 선명한 전성분표 사진을 올려 인식 결과를 확인한다. Google 연결을 켰다면 익명 상태에서 담은 제품이 연결 뒤에도 남는지 확인한다.

함수 오류는 Supabase **Edge Functions → 해당 함수 → Logs**에서 확인한다. Sentry를 연결했다면 웹 주소 뒤에 `/?sentry-test=1`을 붙여 브라우저 오류 수집 연결을 확인할 수 있다.
