# 데이터 채우기와 새로 고치기

이 문서는 운영 데이터를 수집하고 새로 고치는 사람을 위한 기록이다. 예제 제품으로 실행하려면 [README의 로컬 실행 가이드](../README.md#돌려-보기)를 따른다. 아래 경로는 저장소 루트 기준이다.
운영 예시는 macOS에서 본인 Supabase 프로젝트를 연결한 뒤 `python3 scripts/withkeys.py <명령>`으로 실행한다. 이 스크립트가 키체인의 Supabase CLI 토큰으로 클라우드 키를 받아 환경변수로만 넘기고, 화면에는 찍지 않는다.

## 1. 제품 (올리브영)

올리브영은 Cloudflare 때문에 창 없는 Chrome(`~/.claude/skills/oliveyoung-product`)으로만 받을 수 있고, 요청 제한이 있다.

```bash
# 카테고리 코드 목록 (data-raw/oy/cats.json)
node scripts/collect/oy_bulk.mjs cats data-raw/oy/cats.json
# 목록 + 고시표(전성분). 이어받기 된다. 코드는 「코드:이름」으로 넘긴다
node scripts/collect/oy_bulk.mjs all data-raw/oy "100000100010013:스킨/토너" "100000100010014:에센스/세럼/앰플" …
```

- 목록은 쪽마다 3.5-4.5초, 고시표는 제품마다 2초 간격이다. 0.7초 간격으로 치면 4쪽 만에 429가 났고(2026-12-07), 429 뒤에는 30분 넘게 막힌다. 스크립트는 429를 받으면 35분 쉰다.
- 직전에 429가 났으면 `OY_WAIT_MIN=36 node scripts/collect/oy_bulk.mjs …` 로 기다렸다 시작한다.
- 백그라운드 실행 한도(2시간)에 걸려 멈추면 `node scripts/collect/oy_bulk.mjs detail data-raw/oy` 로 이어받는다.

받은 것을 행으로 만들어 넣는다.

```bash
deno run -A scripts/build-products.ts data-raw/oy                      # 행 수·종류별 개수만 본다(DB 에 안 쓴다)
python3 scripts/withkeys.py deno run -A scripts/build-products.ts data-raw/oy --ingest
python3 scripts/withkeys.py deno run -A scripts/build-index.ts         # 웹이 읽는 제품 색인을 다시 만든다(꼭 돌린다)
```

- `build-products.ts` 는 전성분이 없거나(「상세페이지 참조」) 나눌 수 없는 제품, 가격이 없는 제품을 뺀다. 뺀 수를 찍는다.
- 제품 종류는 올리브영 카테고리로 정하고, 더모 코스메틱처럼 섞인 카테고리는 이름으로 정한다.
- 웹은 `products-index.json`(Storage 공개 버킷 `app`) 하나로 제품 전체를 읽는다. 제품을 넣고 색인을 안 만들면 화면에 옛 목록이 보인다.

## 2. 성분 사전 (식약처 + CosIng)

```bash
python3 -u scripts/collect/mfds_ingredients.py CsmtcsIngdCpntInfoService   # 식약처 화장품 원료성분정보 21,998건, 약 30분
deno run -A scripts/build-ingredients.ts data-raw/ingdict                   # 미리 보기
python3 scripts/withkeys.py deno run -A scripts/build-ingredients.ts data-raw/ingdict --ingest
```

- 뼈대(표준명·영문명·CAS·기원 및 정의·이명)는 식품의약품안전처 「화장품 원료성분정보」다. 식의약 데이터 포털의 공개 조회 화면을 쓴다(키 없음, 한 번에 10행).
- 「하는 일」(배합 목적)은 EU CosIng 의 기능이다. Open Beauty Facts 가 CosIng 을 옮긴 분류 파일(`data-raw/ingdict/obf_ingredients_taxonomy.txt`,
  https://raw.githubusercontent.com/openfoodfacts/openfoodfacts-server/main/taxonomies/beauty/ingredients-cosing-obf.txt)에서 영문 이름으로 잇는다.
- 대한화장품협회 성분사전은 약관(제9조 ②)이 제3자 제공을 막아서 쓰지 않는다.

## 3. 성분 근거 정리(주제)와 근거 문서

```bash
python3 scripts/merge-topics.py              # scripts/data/topics_extra_*.json → 앱이 읽는 topics_extra.json, 논문 목록
python3 scripts/fetch-abstracts-ncbi.py      # 새 PMID 의 초록을 NCBI 에서 한 번에 받는다
python3 scripts/withkeys.py deno run -A scripts/ingest-docs.ts --no-embed
```

- 주제의 근거는 PubMed 초록을 실제로 받아 확인한 논문만 쓴다. 논문 목록은 `scripts/data/topics_extra_papers.json`.
- 위 명령은 문서 본문만 넣는다. 벡터까지 갱신하려면 실행 환경에 `NVIDIA_API_KEY`를 설정하고 같은 명령을 `--no-embed` 없이 실행한다. 출력된 논문 수와 조각 수를 확인한다.

## 4. 배포

스키마를 적용한 뒤 채팅·사진 판독 함수를 올리고 웹을 연결하는 순서는 [배포 가이드](deploy.md)에 정리했다.
