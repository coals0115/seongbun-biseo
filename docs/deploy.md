# 배포 순서 (Supabase · Vercel · Google · Sentry)

이 문서만 보고 위에서부터 한 단계씩 하면 된다. 단계마다 「확인」이 통과해야 다음 단계로 간다. 「안 되면」에 적힌 것으로도 안 되면 거기서 멈추고 출력 전체를 Claude 에게 붙여 넣는다.

- 명령은 전부 zsh(맥 기본 터미널)에서 그대로 붙여 넣는다. 경로는 절대 경로다.
- `<ref>` 는 Supabase 프로젝트 번호(소문자 20자, 예: `abcdefghijklmnopqrst`)다. 1단계에서 정해진다. `<vercel 주소>` 는 9단계에서 정해진다(예: `seongbun-biseo.vercel.app`).
- 키·비밀번호는 명령줄에 직접 쓰지 않는다. `read -rs` 로 받아서 그 터미널 창에만 둔다(셸 기록에 안 남는다). 창을 닫으면 사라지므로 다시 열면 다시 넣는다.
- 2026-11-23 기준으로 확인했다. CLI 는 `supabase --version` = 3.2.0, 명령과 옵션은 `supabase <명령> --help` 로 확인했다. 대시보드 메뉴 이름은 Supabase·Vercel·Google·Sentry 공식 문서 기준이다. 화면 글자가 조금 달라도 주소(URL)는 같다.

## 0. 시작 전에

필요한 것:

- 계정: Supabase, Vercel, Google Cloud, Sentry, GitHub(이미 `gh` 로그인됨)
- 도구: `supabase`(3.2.0), `deno`, `npm`, docker(colima). colima 가 꺼져 있으면 `colima start`
- 배포할 코드: plan5-launch 브랜치를 main 에 합친 상태. 확인:

```sh
git -C /Users/chaemin/IdealProjects/seongbun-biseo status --short
git -C /Users/chaemin/IdealProjects/seongbun-biseo log --oneline -1
```

확인: 첫 명령의 출력이 비어 있다(커밋 안 한 변경 없음).

로컬 테스트를 한 번 돌린다(배포 전에 깨진 것이 없는지):

```sh
deno test /Users/chaemin/IdealProjects/seongbun-biseo/supabase/functions/_shared/
deno test -A --config /Users/chaemin/IdealProjects/seongbun-biseo/supabase/functions/chat/deno.json /Users/chaemin/IdealProjects/seongbun-biseo/supabase/functions/chat/
deno test -A /Users/chaemin/IdealProjects/seongbun-biseo/scripts/
npm --prefix /Users/chaemin/IdealProjects/seongbun-biseo/web test -- --run --root /Users/chaemin/IdealProjects/seongbun-biseo/web
npm --prefix /Users/chaemin/IdealProjects/seongbun-biseo/web run build
```

확인: 모두 `0 failed`·`passed`, 마지막은 `✓ built`.

## 1. Supabase 프로젝트 만들기

1. https://supabase.com/dashboard 에서 **New project**.
2. 칸 값:
   - Organization: 내 조직
   - Project name: `seongbun-biseo`
   - Database Password: **Generate a password** 로 만들고 비밀번호 관리자에 저장한다(2·3단계에서 묻는다)
   - Region: `Northeast Asia (Seoul)` (CLI 이름 `ap-northeast-2`)
   - 요금제: Free
3. **Create new project**. 준비에 1-2분 걸린다.
4. 주소창의 `https://supabase.com/dashboard/project/<ref>` 에서 `<ref>` 를 적어 둔다.

CLI 로 만들 수도 있다(같은 결과): `supabase projects create seongbun-biseo --region ap-northeast-2` (조직·비밀번호는 묻는다).

확인: 프로젝트 첫 화면에 상태가 초록색(Healthy)으로 뜬다.

무료 요금제 주의: 7일 동안 요청이 없으면 프로젝트가 멈춘다(pause). 발표 전날 한 번 열어 둔다.

## 2. CLI 로그인과 연결(`supabase link`)

```sh
supabase login
supabase link --workdir /Users/chaemin/IdealProjects/seongbun-biseo --project-ref <ref>
```

- `supabase login` 은 브라우저에서 승인한다. 브라우저를 안 띄우려면 `supabase login --no-browser` 후 출력된 주소를 직접 연다.
- `link` 가 DB 비밀번호를 물으면 1단계 비밀번호를 넣는다.

확인:

```sh
supabase projects list
```

`seongbun-biseo` 줄의 LINKED 칸에 표시(●)가 있다.

안 되면: `Unauthorized` → `supabase login` 다시. `project not found` → `<ref>` 오타.

## 3. 스키마 올리기(`supabase db push`)

CLI 3.2 에서 `db push` 는 기본값이 **로컬**이다. 클라우드에는 반드시 `--remote` 를 붙인다.

먼저 무엇이 올라갈지 본다:

```sh
supabase db push --workdir /Users/chaemin/IdealProjects/seongbun-biseo --remote --dry-run
```

확인: `20261123000000_schema.sql` 하나가 목록에 있다.

실제로 올린다:

```sh
supabase db push --workdir /Users/chaemin/IdealProjects/seongbun-biseo --remote
```

확인:

```sh
supabase migration list --workdir /Users/chaemin/IdealProjects/seongbun-biseo --remote
```

`20261123000000` 줄의 Local 칸과 Remote 칸이 둘 다 채워져 있다. 대시보드 **Table Editor** 에 `products`, `drugs`, `documents`, `profiles`, `shelf_items`, `conversations`, `messages` 7개 표가 보인다.

안 되면: 비밀번호 오류 → `--password` 대신 묻는 칸에 1단계 비밀번호. `extension "vector"` 오류 → 대시보드 **Database > Extensions** 에서 `vector` 를 켜고 다시 push.

## 4. 함수 비밀값(`supabase secrets set`)

`LANGSMITH_CONFIG_FILE` 은 키가 없어도 **반드시** 넣는다. LangSmith 패키지가 홈 폴더를 읽으려다 함수가 죽는 것을 막는다(설계 5.7 「배포 환경에서 확인할 것」 1).

```sh
supabase secrets set --workdir /Users/chaemin/IdealProjects/seongbun-biseo LANGSMITH_CONFIG_FILE=/tmp/langsmith.json
```

NVIDIA 키가 있으면(없으면 건너뛰고 「키가 오면 확인할 것」에서 한다):

```sh
printf 'NVIDIA_API_KEY: '; read -rs NVIDIA_API_KEY; echo; export NVIDIA_API_KEY
supabase secrets set --workdir /Users/chaemin/IdealProjects/seongbun-biseo NVIDIA_API_KEY="$NVIDIA_API_KEY"
```

확인:

```sh
supabase secrets list --workdir /Users/chaemin/IdealProjects/seongbun-biseo
```

`LANGSMITH_CONFIG_FILE`(키를 넣었으면 `NVIDIA_API_KEY` 도)이 이름과 digest 로 보인다. 값은 안 보인다. 비밀값은 바꾸면 바로 적용되고 함수를 다시 올릴 필요가 없다(Supabase 문서 「Environment variables」).

`SUPABASE_URL`·`SUPABASE_ANON_KEY` 는 넣지 않는다. 함수 런타임이 넣어 주고, `SUPABASE_` 로 시작하는 이름은 쓸 수 없다. 함수는 `SUPABASE_PUBLISHABLE_KEYS` 의 `default` 를 먼저 쓰고, 없을 때만 옛 `SUPABASE_ANON_KEY` 를 쓴다(`supabase/functions/chat/lib/auth.ts`. Supabase 문서는 anon 키를 「Legacy keys」로 둔다).

## 5. 로그인 설정(익명 로그인 · 수동 연결)

`supabase/config.toml` 의 `[auth]` 값은 로컬 스택에만 적용된다. 클라우드는 대시보드에서 켠다. `supabase config push` 는 하지 않는다(로컬 `site_url = http://127.0.0.1:3000` 이 클라우드를 덮는다).

대시보드 **Authentication > Sign In / Providers**(주소 `https://supabase.com/dashboard/project/<ref>/auth/providers`):

1. **Allow anonymous sign-ins**: 켠다. 처음 들어온 사람이 가입 없이 화장대·내 기준을 저장한다.
2. **Allow manual linking**: 켠다. 「구글 계정으로 저장하기」(`linkIdentity`)가 이것을 쓴다. 꺼져 있으면 버튼을 눌렀을 때 오류 문장이 나온다. Supabase 문서는 이 스위치가 같은 페이지(auth providers)에 있다고만 적고 정확한 글자는 안 적는다. 이 이름이 안 보이면 같은 페이지 User Signups 절에서 「manual linking」이 들어간 스위치를 켠다.
3. **Save changes**.

익명 로그인은 IP 당 시간당 30번으로 기본 제한이 있다(**Authentication > Rate Limits**). 발표장에서 같은 와이파이로 30명 넘게 처음 들어오면 막힐 수 있다. 그러면 그 값을 올린다.

확인: 7단계 스모크의 (b)·(c) 가 익명 로그인으로 돈다. 이 단계를 빼먹으면 스모크가 `Anonymous sign-ins are disabled` 로 실패한다. 그래서 스모크보다 먼저 한다.

## 6. 함수 올리기(`supabase functions deploy chat`)

```sh
supabase functions deploy chat --workdir /Users/chaemin/IdealProjects/seongbun-biseo --no-verify-jwt
```

- `--no-verify-jwt`: 게이트웨이 JWT 검사를 끈다. 함수가 직접 `auth.getUser` 로 확인한다(`supabase/config.toml` 의 `[functions.chat] verify_jwt = false` 와 같은 뜻).
- docker 오류가 나면 `colima start` 후 다시, 그래도 안 되면 끝에 `--use-api`(서버에서 묶기)를 붙인다.

확인:

```sh
supabase functions list --workdir /Users/chaemin/IdealProjects/seongbun-biseo
```

`chat` 이 STATUS `ACTIVE` 로 보인다. 대시보드 **Edge Functions > chat > Details** 에서 JWT 검사(Enforce JWT verification)가 꺼져 있다.

## 7. 클라우드 스모크 — 첫 확인은 `os.hostname`

이 단계가 이 배포에서 가장 중요하다. `ai` 패키지가 불러오는 `@vercel/oidc` 가 시작할 때 컴퓨터 이름(`os.hostname`)을 읽는데, Supabase 클라우드가 이걸 허용하는지는 공개 자료로 확인하지 못했다(설계 5.7 「배포 환경에서 확인할 것」 2). 로컬에서는 통과했다.

공개 키를 이 창에만 넣는다. 대시보드 **Project Settings > API Keys**(주소 `https://supabase.com/dashboard/project/<ref>/settings/api-keys`)에서:

- Publishable key(`sb_publishable_…`) 또는 Legacy API Keys 탭의 `anon` 키 → `SUPABASE_ANON_KEY`

```sh
export SUPABASE_URL=https://<ref>.supabase.co
printf 'SUPABASE_ANON_KEY(publishable): '; read -rs SUPABASE_ANON_KEY; echo; export SUPABASE_ANON_KEY
deno run -A /Users/chaemin/IdealProjects/seongbun-biseo/scripts/smoke-chat.ts --remote
```

키를 넣었으면(4단계) 끝에 `--tools` 를 붙여 도구 길(d)까지 본다:

```sh
deno run -A /Users/chaemin/IdealProjects/seongbun-biseo/scripts/smoke-chat.ts --remote --tools
```

확인(키 없을 때):

```
smoke: <ref>.supabase.co (클라우드)
(a) 401 …ms
(b) derm …ms …B
(c) ask …ms 선택지 5개: …
(d) 건너뜀: …
smoke: ok (401, derm, ask)
```

이 스모크는 클라우드에 익명 사용자 1명을 만든다(지워도 되고 둬도 된다).

### (a) 에서 401 이 아니면 — `os.hostname` 확인

1. 대시보드 **Edge Functions > chat > Logs**(주소 `https://supabase.com/dashboard/project/<ref>/functions`)를 연다.
2. 로그에 `hostname`, `PermissionDenied`, `NotCapable`, `BOOT_ERROR` 중 하나가 있는지 본다. 응답 본문에 `BOOT_ERROR`·`WORKER_ERROR`(HTTP 500·503)가 왔으면 함수가 시작하지 못한 것이다.
3. 그 줄이 `os.hostname` 이면 → **여기서 배포를 멈추고 대비책으로 간다**(설계 5.7):
   - 대비책 (1)(먼저): 서버에서 `ai` 패키지를 빼고, LangGraph 스트림을 AI SDK 화면 프로토콜(SSE 의 `start`, `text-delta`, `tool-input-available`, `tool-output-available`, `data-*`, `finish`)로 바꾸는 작은 변환기를 직접 쓴다. 화면의 `useChat` 은 그대로다. Claude 에게 「설계 5.7 대비책 (1) 진행」과 Logs 의 그 줄을 넘긴다.
   - 대비책 (2): 에이전트 함수만 Vercel 서버 함수(Node)로 옮긴다(설계 안 C). (1)이 막힐 때만.
   - 그동안 8-12단계(데이터·Vercel·주소 허용·구글·Sentry)는 그대로 해도 된다. 화면은 물어보기만 빼고 돈다.
4. `hostname` 이 아닌 다른 오류(`homedir`, `LANGSMITH`)면 4단계 `LANGSMITH_CONFIG_FILE` 이 빠졌다. `supabase secrets list` 로 보고 다시 넣는다.

### (b)·(c) 가 실패하면

- `HTTP 500` + 「서버 설정이 빠졌어요」: 함수가 `SUPABASE_URL`·공개 키를 못 찾았다. Logs 를 Claude 에게 넘긴다.
- `HTTP 401` + 「로그인이 필요해요」: 익명 로그인이 꺼져 있다. 5단계를 다시 하고 스모크를 다시 돌린다.
- `익명 로그인 실패: Anonymous sign-ins are disabled`: 5단계 **Allow anonymous sign-ins** 가 저장되지 않았다. 5단계를 다시 한다.

## 8. 데이터 넣기(제품 · KR1 제품 · 근거 문서)

service role 키는 RLS 를 건너뛰는 키다. 이 단계 창에만 넣고 끝나면 창을 닫는다. 대시보드 **Project Settings > API Keys** 의 Secret key(`sb_secret_…`, **Reveal** 후 복사) 또는 Legacy API Keys 탭의 `service_role` 키.

```sh
export SUPABASE_URL=https://<ref>.supabase.co
printf 'SUPABASE_SERVICE_ROLE_KEY(secret): '; read -rs SUPABASE_SERVICE_ROLE_KEY; echo; export SUPABASE_SERVICE_ROLE_KEY
echo "$SUPABASE_URL"
```

확인: 마지막 줄이 `https://<ref>.supabase.co` 다. **이 값이 비어 있으면 넣기 스크립트가 로컬 스택에 쓴다**(`scripts/lib/env.ts` 는 환경변수가 없으면 로컬로 간다).

### 8-1. 제품 283개

```sh
deno run -A /Users/chaemin/IdealProjects/seongbun-biseo/scripts/ingest-products.ts /Users/chaemin/IdealProjects/seongbun-biseo/supabase/functions/_shared/core/testdata/products.json --collected-at 2026-11-22T00:00:00+09:00
```

확인: `products: 283 upserted`

### 8-2. KR1 평가 제품 99개(립·쿠션, 원래 표본 50 + held-out 49)

`scripts/eval/collect_kr1.ts --ingest` 는 로컬에만 넣게 막혀 있다. 클라우드에는 같은 파일을 `ingest-products.ts` 로 넣는다(둘 다 `toProductRow` 를 쓴다).

```sh
deno run -A /Users/chaemin/IdealProjects/seongbun-biseo/scripts/ingest-products.ts /Users/chaemin/IdealProjects/seongbun-biseo/scripts/eval/data/kr1_products.json --collected-at 2026-11-23T04:35:00+09:00
```

확인: `products: 99 upserted`. 두 파일에 같은 제품이 1개 있어서 표 전체는 381행이다. 그 제품 `A000000230390`(에스쁘아 베어 글로우 립밤)은 8-1 파일에서 `cat` 이 `기타`, 이 파일에서 `립` 이다. 8-2 가 나중에 돌므로 클라우드 표에는 `립` 으로 남는다(KR1 판정표 분류와 같다). 순서를 바꾸면 `기타` 로 남는다:

```sh
curl -s -o /dev/null -D - "$SUPABASE_URL/rest/v1/products?select=id" -H "apikey: $SUPABASE_SERVICE_ROLE_KEY" -H "Prefer: count=exact" -H "Range: 0-0" | grep -i content-range
```

확인: `content-range: 0-0/381`

### 8-3. 근거 문서(138 조각)

키가 있으면 임베딩까지 넣는다(이 창에 `NVIDIA_API_KEY` 를 4단계처럼 `read -rs` 로 넣은 상태):

```sh
deno run -A /Users/chaemin/IdealProjects/seongbun-biseo/scripts/ingest-docs.ts
```

키가 없으면 본문만 넣고, 키가 오면 위 명령을 다시 돌린다:

```sh
deno run -A /Users/chaemin/IdealProjects/seongbun-biseo/scripts/ingest-docs.ts --no-embed
```

확인: `documents: 138 chunks (56 papers, 5 law, skipped 0)`. 임베딩이 들어간 행 수:

```sh
curl -s -o /dev/null -D - "$SUPABASE_URL/rest/v1/documents?select=id&embedding=not.is.null" -H "apikey: $SUPABASE_SERVICE_ROLE_KEY" -H "Prefer: count=exact" -H "Range: 0-0" | grep -i content-range
```

확인: 키로 넣었으면 `/138`, `--no-embed` 면 `/0`(이 상태에서는 `searchEvidence` 가 문서를 못 찾는다).

### 8-4. 약 데이터

`DATA_GO_KR_KEY` 가 있을 때만 한다. 없으면 건너뛰고, 키가 오면 14단계 「DATA_GO_KR_KEY」 표를 위에서부터 한다(`--probe` 먼저 → 필드 이름 비교 → 실제 넣기).

다 넣었으면 이 터미널 창을 닫는다(service role 키를 지운다).

## 9. GitHub 와 Vercel(화면 올리기)

### 9-1. GitHub 저장소

지금 이 레포에는 원격(remote)이 없다. Vercel 은 Git 저장소에서 가져오므로 먼저 올린다. 공개 범위는 직접 정한다(코드 리뷰 제출 방식에 맞춘다). 비공개 예:

```sh
gh repo create seongbun-biseo --private --source /Users/chaemin/IdealProjects/seongbun-biseo --remote origin --push
```

확인: `git -C /Users/chaemin/IdealProjects/seongbun-biseo remote -v` 에 `origin` 이 보이고, GitHub 페이지에 `main` 이 있다. `.env`·`supabase/.env`·`supabase/functions/.env` 는 루트 `.gitignore`, `web/.env.local` 은 `web/.gitignore` 가 막는다. 올리기 전에 확인:

```sh
git -C /Users/chaemin/IdealProjects/seongbun-biseo check-ignore -v .env supabase/.env supabase/functions/.env web/.env.local
```

확인: 네 줄이 다 나온다(줄마다 막은 `.gitignore` 이름이 앞에 붙는다). 올린 뒤 GitHub 페이지에도 이 파일들이 없다.

### 9-2. Vercel 프로젝트

https://vercel.com/new 에서 **Import Git Repository** → `seongbun-biseo` 를 고른다. 칸 값:

| 칸 | 값 |
|---|---|
| Project Name | `seongbun-biseo` |
| Framework Preset | `Vite` (자동으로 잡힌다) |
| Root Directory | **Edit** → `web` |
| Build Command | 기본값(`npm run build` = `tsc -b && vite build`) |
| Output Directory | 기본값(`dist`) |
| Install Command | 기본값(`npm install`) |

**Environment Variables** 칸(같은 화면 아래, 나중에는 **Settings > Environment Variables**):

| Key | Value | 비고 |
|---|---|---|
| `VITE_SUPABASE_URL` | `https://<ref>.supabase.co` | 필수. 없으면 화면이 「배포 환경변수가 비어 있다」로 멈춘다 |
| `VITE_SUPABASE_ANON_KEY` | Publishable key(`sb_publishable_…`) 또는 Legacy `anon` 키 | 필수. 브라우저에 나가도 되는 키다(RLS 가 막는다) |
| `VITE_CHAT_URL` | 넣지 않는다 | 없으면 `${VITE_SUPABASE_URL}/functions/v1/chat`. 7단계 대비책 (2)로 함수를 옮겼을 때만 그 주소 |
| `VITE_SENTRY_DSN` | 12단계에서 넣는다 | 없으면 Sentry 를 켜지 않는다 |

- 환경은 Production 과 Preview 둘 다 고른다. 종류는 Config 로 둔다(빌드에 들어가서 어차피 공개된다).
- **service role(secret) 키와 `NVIDIA_API_KEY` 는 Vercel 에 넣지 않는다.** `VITE_` 로 시작하는 값은 브라우저 코드에 그대로 박힌다.

**Deploy**.

빌드 뒤 **Settings > Build and Deployment > Root Directory** 에서 **Include files outside the root directory in the Build Step** 이 켜져 있는지 본다(기본값은 켜짐). 화면이 판정 코어를 `../supabase/functions/_shared` 에서 읽으므로(`web/vite.config.ts`), 꺼져 있으면 빌드가 `@core` 를 못 찾고 실패한다. 같은 화면 **Node.js Version** 은 22.x 이상(Vite 8 요구).

확인:

1. 배포 화면의 **Visit** 주소가 `<vercel 주소>` 다. 적어 둔다.
2. 그 주소를 열면 홈 화면이 보인다. `https://<vercel 주소>/shelf` 를 주소창에 직접 넣고 새로 고쳐도 404 가 아니다(`web/vercel.json` 이 모든 경로를 `index.html` 로 돌린다).
3. 검색창에 「나이아신아마이드」 → 제품 목록이 나온다(8-1 데이터).
4. 브라우저 개발자 도구(Network)에서 `…/auth/v1/signup` 이 200 이다(익명 로그인).

안 되면:

- 빌드 로그에 `Cannot find module '@core/…'` → 위 「Include files outside…」를 켜고 **Deployments > … > Redeploy**.
- 화면에 「앱을 시작하지 못했어요. 배포 환경변수가 비어 있다」 → 환경변수를 넣고 **Redeploy**(환경변수는 새 배포에만 적용된다).
- 익명 로그인 오류 → 5단계.

## 10. Supabase 주소 허용 목록(URL Configuration)

구글 연결이 끝나면 Supabase 가 앱 주소로 되돌려 보낸다. 그 주소가 허용 목록에 있어야 한다.

대시보드 **Authentication > URL Configuration**(주소 `https://supabase.com/dashboard/project/<ref>/auth/url-configuration`):

- **Site URL**: `https://<vercel 주소>`
- **Redirect URLs** → **Add URL**: `https://<vercel 주소>/**`
  - `/**` 가 필요하다. 「저장해 두기」는 지금 보는 경로로 돌아온다(`/shelf`, `/criteria`. `web/src/lib/link.ts` 의 `redirectTo = origin + pathname`).
  - Vercel 미리 보기 배포에서도 시험하려면 `https://*-<vercel 팀 또는 계정 이름>.vercel.app/**` 도 넣는다.
- **Save**.

## 11. Google 로그인(구글 계정 연결)

### 11-1. Google Cloud OAuth 클라이언트

https://console.cloud.google.com 에서 프로젝트를 하나 만든다(이름 `seongbun-biseo`). 왼쪽 메뉴 **Google Auth Platform**:

1. **Branding**(주소 `https://console.cloud.google.com/auth/branding`): App name `성분 비서`, User support email 내 Gmail, Developer contact 내 Gmail. **Save**.
2. **Audience**(`/auth/audience`): User type **External**. 상태가 Testing 이면 **Test users** 에 시험할 구글 계정(내 Gmail, 발표 때 쓸 계정)을 넣는다. Testing 상태에서는 여기 넣은 계정만 연결된다. 다른 사람(채점자)도 써야 하면 **Publish app** 으로 게시한다. 기본 범위(email·profile·openid)만 쓰므로 심사 없이 게시된다고 Google 이 안내하지만, 이 프로젝트에서는 아직 해 보지 않았다.
3. **Data Access**(`/auth/scopes`): **Add or remove scopes** 에서 `openid` 를 더한다(`userinfo.email`·`userinfo.profile` 은 기본으로 있다). **Save**.
4. **Clients**(`/auth/clients`) → **Create client**:
   - Application type: **Web application**
   - Name: `seongbun-biseo web`
   - **Authorized JavaScript origins**: `https://<vercel 주소>` (경로 없이)
   - **Authorized redirect URIs**: `https://<ref>.supabase.co/auth/v1/callback`
     (11-2 화면의 「Callback URL (for OAuth)」 값과 같아야 한다. 거기서 복사해 붙이면 확실하다)
   - **Create**.
5. 뜨는 창의 **Client ID** 와 **Client secret** 을 비밀번호 관리자에 저장한다. 창을 닫으면 secret 을 다시 볼 수 없을 수 있다.

### 11-2. Supabase 에 구글 켜기

대시보드 **Authentication > Sign In / Providers > Google**(주소 `https://supabase.com/dashboard/project/<ref>/auth/providers?provider=Google`):

- **Enable Sign in with Google**: 켠다
- **Client IDs**: 11-1 의 Client ID
- **Client Secret (for OAuth)**: 11-1 의 Client secret
- **Skip nonce checks**: 끈 채로 둔다
- **Callback URL (for OAuth)**: 화면에 보이는 값이 11-1 의 redirect URI 와 같은지 본다
- **Save**

확인(실제 왕복):

1. `https://<vercel 주소>` 를 새 시크릿 창에서 연다(익명 사용자로 시작).
2. 제품 하나를 화장대에 담는다.
3. 화장대 화면 아래 「구글 계정으로 저장하기」를 누른다 → 구글 계정 고르기 → 동의.
4. 화장대로 돌아오고, 담은 제품이 그대로 있고, 버튼 자리에 「구글 계정으로 저장됨」이 보인다.
5. 대시보드 **Authentication > Users** 에서 그 사용자의 Providers 칸에 `google` 이 있고 Anonymous 표시가 없어졌다.

안 되면:

- 구글 화면에 `redirect_uri_mismatch` → 11-1 의 redirect URI 를 Supabase 의 Callback URL 과 글자 그대로 맞춘다.
- 구글 화면에 「액세스 차단됨: 앱이 테스트 중」 → 11-1 Audience 의 Test users 에 그 계정을 넣는다.
- 돌아온 화면에 「이 구글 계정은 이미 다른 기록에 연결돼 있어요」 → 그 구글 계정이 이미 다른 사용자에게 붙어 있다(정상 동작. 익명 데이터는 지우지 않는다). 다른 구글 계정으로 시험한다.
- 돌아온 화면에 다른 오류 문장, 또는 Supabase 기본 주소로 돌아감 → 5단계 **Allow manual linking**, 10단계 Redirect URLs 를 본다.

## 12. Sentry

1. https://sentry.io 에서 **Create Project**: 플랫폼 **React**, Alert 는 기본값, Project name `seongbun-biseo-web`. **Create Project**.
2. 안내 화면의 설치 단계는 건너뛴다(`@sentry/react` 11.11.0 이 이미 `web/package.json` 에 있고, `web/src/lib/sentry.ts` 가 init 한다).
3. DSN 복사: **Settings > Projects > seongbun-biseo-web > Client Keys (DSN)**. DSN 은 브라우저에 나가도 되는 값이다(새 이벤트를 보내기만 하고 읽지는 못한다. Sentry 문서 「DSN」).
4. Vercel **Settings > Environment Variables** 에 `VITE_SENTRY_DSN` = 그 DSN(Production·Preview). **Deployments > 최신 배포 > … > Redeploy**.

확인: `https://<vercel 주소>/?sentry-test=1` 을 연다. 1분 안에 Sentry **Issues** 에 `sentry-test: 성분 비서 배포 확인` 이 뜬다. 주소에 이 값이 없으면 아무것도 안 보낸다.

보내는 것과 안 보내는 것:

- 보낸다: 화면에서 잡히지 않은 오류, React 가 잡은 오류(createRoot 오류 훅 세 개), 배포 환경변수 누락 오류
- 안 보낸다: 사용자 정보·쿠키·요청 본문(물어보기 질문). `dataCollection: { userInfo: false, cookies: false, httpBodies: [] }`
- 안 보낸다: 주소에 남은 로그인 토큰. 구글 연결 뒤 주소의 `#access_token=…`·`refresh_token`·`?code=…` 는 `beforeSend`·`beforeBreadcrumb` 가 `[Filtered]` 로 바꾼다(`web/src/lib/sentry.ts` `scrubUrl`)
- DSN 이 없으면 SDK 를 내려받지도 않는다(동적 import). Sentry 조각을 못 받아도 앱은 그대로 시작한다(`startSentry`)

Edge Function(chat) 오류는 Sentry 로 가지 않는다. 대시보드 **Edge Functions > chat > Logs** 에 한 줄 JSON 으로 남는다(`supabase/functions/chat/lib/log.ts`). 찾을 이름: `graph_error`(그래프 오류·반복 한도), `classify_error`(분류 실패 → 낱말 분류로 넘어감), `user_rules_error`(사용자 기준 읽기 실패 → 503), `tool_error`(도구 실패, `tool` 칸에 도구 이름). Sentry Deno SDK 를 안 넣은 까닭: DSN·키 없이 동작을 확인할 수 없어서.

## 13. 끝나고 전체 확인

| 확인 | 방법 | 기대 |
|---|---|---|
| 함수 | 7단계 스모크 | `smoke: ok` |
| 데이터 | 8단계 `content-range` | products 381, documents 138 |
| 화면 | `<vercel 주소>` 홈 → 검색 → 제품 | 판정 표시가 보인다 |
| 새로 고침 | `<vercel 주소>/criteria` 새로 고침 | 404 아님 |
| 물어보기 | 「턱에 뭐가 났어요」 | 선택지 5개(키 없어도 된다) |
| 물어보기 | 「트레티노인 써도 돼?」 | 피부과 안내 |
| 구글 | 11-2 확인 1-5 | 「구글 계정으로 저장됨」 |
| Sentry | `/?sentry-test=1` | Issues 에 시험 메시지 |

## 14. 키가 오면 확인할 것

키가 없어서 오늘 밤 한 번도 실제로 돌려 보지 못한 것들이다(계획 3 장부 「Key-arrival checklist」 두 줄, 계획 5 장부). 위에서부터 한다. 「바꿀 곳」은 결과가 기대와 다를 때만 고친다.

### NVIDIA_API_KEY

| # | 확인할 것 | 명령·방법 | 기대 | 다르면 바꿀 곳 |
|---|---|---|---|---|
| 1 | 비밀값 넣기 | 4단계 `supabase secrets set … NVIDIA_API_KEY="$NVIDIA_API_KEY"` | `secrets list` 에 보임 | — |
| 2 | 도구 길 스모크 (d) | `deno run -A /Users/chaemin/IdealProjects/seongbun-biseo/scripts/smoke-chat.ts --remote --tools` (로컬은 `supabase functions serve chat` 를 띄운 셸에 키를 넣고 `--remote` 없이) | `(d) tools …ms` 와 `smoke: ok (401, derm, ask, tools)` | 실패 출력 전체를 Claude 에게 |
| 3 | 구조화 출력 방식(NIM 이 `response_format: json_schema` 를 받는가) | 2번 뒤 Logs 에서 `graph_error`·`classify_error` 를 찾는다. 근거 검사(`ground`)가 매번 실패하면 이것이다 | 오류 없음 | `supabase/functions/chat/graph.ts` 267행, `router.ts` 188행의 `withStructuredOutput(schema)` → `withStructuredOutput(schema, { method: "functionCalling" })`, 그래도 안 되면 `"jsonMode"`. `index.ts` 23-26행 주석 |
| 4 | system 글 여러 개(맨 앞이 아닌 것 포함)를 NIM 템플릿이 받는가 | 제품 화면에서 물어보기(화면 맥락 system 글 + 주제 system 글이 같이 간다) | 400 없이 답 | `graph.ts` 305-314행: system 글을 하나로 합친다 |
| 5 | `stream_options`(streamUsage)를 NIM 이 받는가 | 2번이 HTTP 400 `stream_options` 로 실패하는가 | 실패 안 함 | `index.ts` 21행 `new ChatOpenAI({ …, streamUsage: false })` |
| 6 | 모델 답에 `<think>…</think>` 가 글로 섞이는가 | 화면 물어보기 답을 본다 | 생각 과정이 안 보인다 | reasoning 파트는 `handler.ts` `dropReasoning` 이 뺀다. 글 안에 섞여 오면 `graph.ts` agent 노드에서 `<think>` 블록을 지우는 처리가 필요 |
| 7 | 조각마다 id 가 같은가(초안 id 와 data-ground draftId 가 맞는가) | 물어보기에서 답이 「근거 확인 중」에서 멈추지 않고 확정되는가 | 확정된다 | `handler.ts` `guarded`·`markTexts`, 화면 `web/src/ask/` |
| 8 | 재시도·시간 제한 | 2번의 `(d) tools …ms` 와, 도구 3개 + 다시 쓰기 길 질문(「나이아신아마이드 세럼 싼 거 루틴에 넣어도 돼?」)의 시간 | 150초(함수 벽시계 한도) 안 | `index.ts` 21행 `ChatOpenAI` 에 `maxRetries: 1, timeout: 60_000` |
| 9 | 임베딩 길이 넘침 | 8-3 `ingest-docs.ts`(임베딩 포함)가 HTTP 400 없이 끝나는가 | `documents: 138 chunks …`, 임베딩 행 `/138` | `scripts/lib/embed.ts` 27-32행과 `supabase/functions/chat/lib/embed.ts` 33-38행 body 에 `truncate: "END"` |
| 10 | 근거 문서 임베딩 | 8-3 키 있는 명령 | 임베딩 행 `/138` | — |
| 11 | 분류 임계값·차이(threshold 0.5, margin 0.03) | 길별 예시 질문(설계 5.7)으로 분류 결과를 본다. Logs 의 `classify_error` 도 본다 | 트러블 질문은 되묻기, 성분 질문은 근거 | `router.ts` 164-165행. 예시 일부로 맞추고 나머지로 잰다(설계 5.7) |
| 12 | 지우기 기준 Dice 0.6 | 근거 검사가 문장을 지운 답(data-ground `scrubbed`)을 몇 개 읽어 본다 | 근거 없는 문장만 빠졌다 | `graph.ts` 218행 `SCRUB_DICE` |
| 13 | KR1 모델 단독 비교 | `NVIDIA_API_KEY` 를 넣은 셸에서 `deno run -A /Users/chaemin/IdealProjects/seongbun-biseo/scripts/eval/kr1.ts --model` | 결과 JSON `model` 칸이 `{skipped}` 가 아님 | 모델 호출 코드는 한 번도 돌려 보지 않았다(`scripts/eval/kr1.ts` 121행 `modelVerdict`). 실패하면 Claude 에게 |

### DATA_GO_KR_KEY (식약처 의약품 API)

응답 필드 이름은 아직 확인하지 못했다. 공식 페이지(https://www.data.go.kr/data/15095677/openapi.do)에 요청 값만 있고 응답 필드 목록이 없어서, `scripts/lib/drugs.ts` 의 `FIELD` 는 과제 지시서가 준 이름이다. 그래서 실제 넣기 전에 반드시 `--probe` 로 필드 이름부터 본다.

8단계처럼 `SUPABASE_URL`·`SUPABASE_SERVICE_ROLE_KEY` 를 넣은 창에서 키를 넣는다:

```sh
printf 'DATA_GO_KR_KEY: '; read -rs DATA_GO_KR_KEY; echo; export DATA_GO_KR_KEY
```

| # | 확인할 것 | 명령 | 기대 | 다르면 |
|---|---|---|---|---|
| 1 | 필드 이름 보기(DB 에 안 쓴다) | `deno run -A /Users/chaemin/IdealProjects/seongbun-biseo/scripts/ingest-drugs.ts --probe` | `필드: …` 한 줄 | `JSON 이 아닌 응답` 오류면 키가 아직 등록 전이거나(신청 뒤 1-2시간 걸릴 수 있다) Decoding 키가 아니다. 출력의 앞 200자를 본다(키는 `***` 로 가려져 있다) |
| 2 | 필드 이름 비교 | 1번 출력에 `ITEM_SEQ`, `ITEM_NAME`, `ENTP_NAME`, `ETC_OTC_CODE`, `CHART`, `MAIN_ITEM_INGR`, `EE_DOC_DATA` 가 다 있는가(`scripts/lib/drugs.ts` 의 `FIELD`) | 다 있다 | 하나라도 없거나 이름이 다르면 **여기서 멈추고** 1번 출력 전체를 Claude 에게 넘긴다(`FIELD` 를 고친다). 3번은 그 뒤에 한다 |
| 3 | 실제 넣기 | `deno run -A /Users/chaemin/IdealProjects/seongbun-biseo/scripts/ingest-drugs.ts` | `drugs: N upserted (받은 품목 M건)`, N 은 0 이 아니다 | 0건이면 종료 코드 1 로 끝난다(필드 이름 문제일 가능성이 크다 → 2번). `경고: 쪽 한도 MAX_PAGES…` 가 나오면 뒤 품목이 잘렸다. 출력을 Claude 에게 넘긴다 |
| 4 | 처치 화면의 약 | 화면 트러블 처치(`/care/...`)에서 연고·패치가 일반의약품 표시와 함께 보이는가 | 보인다 | — |

키 없이 거르기 흐름만 보려면 `deno run -A /Users/chaemin/IdealProjects/seongbun-biseo/scripts/ingest-drugs.ts --fixture` (가짜 응답으로 행 수만 출력하고 DB 에는 쓰지 않는다).

### Google OAuth 비밀값(로컬에서 구글 왕복을 시험할 때만)

클라우드는 11-2 대시보드로 끝난다. 로컬 스택에서도 시험하려면:

1. 11-1 Clients 의 같은 클라이언트에 redirect URI `http://127.0.0.1:54321/auth/v1/callback` 과 origin `http://localhost:5173` 을 더한다.
2. `supabase/config.toml` `[auth] additional_redirect_urls` 에 `"http://localhost:5173/**"` 를 더한다.
3. `GOOGLE_CLIENT_ID`·`GOOGLE_CLIENT_SECRET` 를 `read -rs` 로 넣은 셸에서 `supabase stop --workdir /Users/chaemin/IdealProjects/seongbun-biseo` 후 `supabase start --workdir /Users/chaemin/IdealProjects/seongbun-biseo`.

### Sentry DSN

12단계 그대로. 확인은 `/?sentry-test=1`.

## 15. 되돌리기

- 함수만 이전 상태로: 이전 커밋을 체크아웃한 작업 폴더에서 6단계 명령을 다시 친다.
- 화면: Vercel **Deployments** 에서 이전 배포의 **… > Promote to Production**(또는 **Instant Rollback**).
- 비밀값 지우기: `supabase secrets unset --workdir /Users/chaemin/IdealProjects/seongbun-biseo NVIDIA_API_KEY`
- 키가 새어 나갔으면: NVIDIA 키는 NVIDIA Build 에서 새로 만들고 4단계로 바꾼다. Supabase secret 키는 **Project Settings > API Keys** 에서 새 키를 만들고 옛 키를 지운다. Sentry DSN 은 **Client Keys (DSN)** 에서 새로 만들고 Vercel 값을 바꾼 뒤 Redeploy.
