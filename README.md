# 스킨디깅

**화장품을 사기 전에, 광고에서 들은 성분의 효과가 내 고민에도 해당하는지 확인하는 웹 서비스입니다.** 뷰티 인플루언서가 좋다고 한 제품을 직접 써도 기대한 변화를 느끼지 못할 때가 있었습니다. AI에게 다시 물어봐도 무엇을 근거로 한 답인지 확인하기 어려웠습니다. 스킨디깅에서는 제품의 전성분을 확인하고, 성분의 효과를 물으면 답변에 쓰인 논문이나 고시를 직접 열어볼 수 있습니다.

숭실대학교 고급웹프로그래밍 기말 프로젝트 · 2026년 2학기

**[서비스 열기](https://seongbun-biseo.vercel.app/)** · [채팅 바로 열기](https://seongbun-biseo.vercel.app/chat) · [로컬 실행 가이드](#돌려-보기) · [에이전트 설계](docs/agent-design.md)

## 서비스에서 해보기

1. 처음 방문하면 **‘로그인 없이 둘러보기’**를 선택합니다. 홈에서 피부 고민을 고르거나 제품명을 검색하고, 제품 상세에서 전성분과 내가 피하기로 한 성분이 들어 있는지 확인합니다.
2. **채팅**에서 **“PDRN 진짜 효과 있어?”**를 누릅니다. 답변 아래 논문을 열어 어떤 대상에 어떤 방식으로 성분을 사용했는지 확인합니다. **‘이 결과를 어떻게 찾았나요’**를 펼치면 검색 과정도 볼 수 있습니다.
3. **같은 대화에서 “그럼 사지 말까?”**라고 묻습니다. 성분명을 다시 입력하지 않아도 앞선 질문과 답을 바탕으로 대화가 이어집니다. 제품 상세에서 채팅 탭으로 이동하면 보고 있던 제품도 함께 전달됩니다.

<p>
  <img src="docs/images/home.jpg" width="265" alt="제품 검색창, 피부 고민 선택지와 인기 제품이 있는 스킨디깅 홈">
  <img src="docs/images/evidence-chat.jpg" width="265" alt="PDRN 질문에 답하고 연구 출처와 후속 질문을 함께 보여주는 실제 채팅">
</p>

## 돌려 보기

배포된 서비스는 **설치나 개인 API 키 없이** 사용할 수 있습니다. 아래는 저장소의 소스를 내 컴퓨터에서 실행하는 방법입니다. 로컬에서는 저장소에 포함된 제품 **283개**로 검색과 전성분 판정을 확인할 수 있습니다. 논문 검색과 AI 답변을 직접 실행하려면 아래의 모델 설정까지 진행합니다.

**준비물**은 Git, Node.js와 npm, Deno 2, Supabase CLI, 실행 중인 Docker입니다. Node.js 26과 Supabase CLI 3.2에서 확인했습니다. 명령은 macOS·Linux 또는 Windows의 WSL에서 실행합니다.

**1. 소스와 웹 의존성 설치**

```sh
git clone https://github.com/coals0115/seongbun-biseo.git
cd seongbun-biseo
npm --prefix web ci
```

**2. 로컬 DB 시작 및 예제 제품 넣기**

익명 로그인으로 시험하려면 `supabase/config.toml`의 **`[auth.external.google]` 아래 `enabled`를 `false`**로 바꿉니다. 아래 명령은 저장소 루트에서 실행합니다. 데이터 스크립트는 로컬 스택을 쓰므로 새 터미널에서 운영 DB 환경변수를 설정하지 않은 상태로 시작하세요.

```sh
supabase start
deno run -A scripts/ingest-products.ts supabase/functions/_shared/core/testdata/products.json --collected-at 2026-11-22T00:00:00+09:00
deno run -A scripts/build-index.ts
```

첫 번째 데이터 명령이 `products: 283 upserted`를 출력하면 샘플이 들어간 것입니다. 다음 명령은 웹이 읽는 제품 색인을 만듭니다. 283개 제품의 수집일은 2026년 11월 22일입니다.

**3. 웹을 로컬 DB에 연결하고 실행**

```sh
supabase status -o env | sed -n \
  -e 's/^API_URL=/VITE_SUPABASE_URL=/p' \
  -e 's/^ANON_KEY=/VITE_SUPABASE_ANON_KEY=/p' > web/.env.local
npm --prefix web run dev
```

터미널에 표시된 주소(기본 `http://localhost:5173`)를 엽니다. **로그인 없이 둘러보기 → ‘나이아신아마이드’ 검색 → 제품 선택**으로 확인할 수 있습니다. `web/.env.local`에는 로컬 서버 주소와 브라우저용 공개 키만 들어갑니다. 사용을 마치면 `Ctrl+C`로 웹 서버를 닫고 `supabase stop`으로 로컬 DB를 중지합니다.

<details>
<summary><strong>로컬에서 RAG 채팅과 전성분 사진 판독도 실행하려면</strong></summary>

저장소 루트에서 `supabase/functions/.env` 파일을 만들고 본인이 발급받은 NVIDIA API 키를 넣습니다. 이 파일은 Git에서 제외되며 키는 서버 함수와 문서 임베딩에만 사용합니다.

```dotenv
NVIDIA_API_KEY=본인의_NVIDIA_API_키
LANGSMITH_CONFIG_FILE=/tmp/langsmith.json
```

아래 명령은 **별도 터미널**에서 실행합니다. 첫 명령은 논문 초록·고시·서비스 해설을 임베딩해 로컬 DB에 넣습니다. 둘째 명령은 함수 서버를 시작합니다. 서버를 실행한 채 웹의 채팅 탭에서 질문하세요.

```sh
deno run --env-file=supabase/functions/.env -A scripts/ingest-docs.ts
supabase functions serve --env-file supabase/functions/.env --no-verify-jwt
```

현재 소스를 기준으로 적재가 끝나면 논문 115편·고시 5건·서비스 해설 48건에서 만든 조각 339개가 표시됩니다. 초록이 없는 PMID 한 건은 건너뜁니다. 개인 키 없이 실제 모델의 응답을 확인하려면 [배포된 채팅](https://seongbun-biseo.vercel.app/chat)을 이용할 수 있습니다.

</details>

## 데이터와 답변 방식

제품·성분 사전은 PostgreSQL에서 조회하고, 효과나 표시 기준에 관한 질문은 같은 DB의 `pgvector`로 근거 문서를 검색합니다. 아래 숫자는 **2026년 12월 12일 운영 DB 기준**입니다.

| 데이터 | 규모 | 출처 |
|---|---:|---|
| 화장품 | 10,319개 | 올리브영 상품 정보의 제품명·전성분·가격·용량 |
| 성분 사전 | 26,564개 항목 | 식약처 화장품 원료성분정보. 배합 목적은 Open Beauty Facts의 EU CosIng 분류와 연결 |
| 근거 검색용 문서 | 168건 · 벡터 339개 | PubMed 논문 초록 115편(286조각), 식약처 고시 발췌 5건, 서비스 자체 해설 48건 |
| 일반의약품 외용제 | 249개 | 식약처 의약품 제품 허가정보 |

**답변 한 건의 흐름.** React 웹 앱이 현재 질문과 대화 기록을 Supabase의 `chat` 함수로 보냅니다. LangGraph가 사용자의 질문을 나누고 필요한 도구를 호출합니다. 성분 효과를 물으면 벡터 검색 후보 최대 20개를 다시 정렬해 최대 5개 조각을 답변에 사용합니다. 모델과 코드가 초안을 조회 결과와 대조한 뒤 본문과 출처를 표시합니다. 다음 질문에는 현재 질문을 포함한 최근 메시지 11개를 전달합니다. [대화 흐름](supabase/functions/chat/graph.ts) · [검색 도구](supabase/functions/chat/tools.ts)

**제품 판정.** 사용자가 피하기로 한 성분과 제품의 실제 전성분을 규칙 코드가 비교합니다. ‘통과·감점·제외’는 개인 기준과의 일치 여부를 나타냅니다. 함량을 확인할 수 없는 제품은 ‘함량 모름’으로 표시합니다. [판정 코드](supabase/functions/_shared/core/judge.ts) · [데이터 수집 방법](docs/data.md)

## 무엇을 검증했나

| 확인한 것 | 결과와 한계 |
|---|---|
| 실제 고민에 답했는가 | 같은 커뮤니티 질문 18개 중 ‘대체로 답함’이 개편 전 **2개**, 개편 후 **13개**였습니다. Claude가 사례를 선택하고 채점해 사람의 독립 평가는 남아 있습니다. |
| 질문에 맞는 근거를 찾았는가 | 정답이 있는 테스트 질문 10개에서 상위 5개 안에 정답이 든 경우가 **9개 → 10개**로 늘었습니다. 두 근거가 모두 필요한 2문항에서는 둘 다 찾은 경우가 **2개 → 1개**로 줄었고, 평균 검색 시간은 **410ms → 963ms**로 늘었습니다. |
| 규칙을 일관되게 적용했는가 | 립·쿠션 50개에서 규칙 코드 결과는 정답표와 **50/50** 일치했습니다. 정답표도 같은 규칙에서 생성해 규칙 구현의 일치도를 확인한 결과입니다. |

[평가 방법과 전체 결과](docs/eval-log.md) · [제품 판정 평가 자료](scripts/eval/out/kr1_2026-12-09.json)

위 가이드대로 로컬 DB와 샘플을 준비한 환경에서 웹 테스트 523개, 채팅 서버 테스트 144개가 통과했습니다. 웹 테스트와 배포용 빌드는 저장소 루트에서 다시 확인할 수 있습니다.

```sh
npm --prefix web test -- --run
npm --prefix web run build
```

채팅의 모델·코드 역할 분담, 실패 시 부분 응답, 호출 예산과 기록은 [에이전트 설계 문서](docs/agent-design.md)에, 자체 서버를 구성하는 절차는 [배포 가이드](docs/deploy.md)에 있습니다.
