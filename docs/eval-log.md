# 근거 검색 평가 기록 (RAG 평가)

근거 검색(`searchEvidence`)이 질문에 맞는 문서를 찾는지 재고, 나아진 구성만 서비스에 켜요.

## 상태

2026-12-11 01:06: 실제 DB(근거 조각 339개)와 서비스 모델로 dev·test 를 한 번씩 재고 **리랭킹을 켰어요.**

지금 서비스 구성: `EVIDENCE_CONFIG = { mode: "rerank", minTopSimilarity: null }` (`supabase/functions/chat/tools.ts`)

## 평가셋

`scripts/eval/retrieval-set.json`. 40문항, dev 28 / test 12.

| 유형 | dev | test | 무엇을 보나 |
|---|---|---|---|
| 직접 | 6 | 2 | 문서의 낱말 그대로 묻기 |
| 표현 바꿈 | 6 | 3 | 다른 말로 묻기 |
| 식별자 | 5 | 2 | PMID, CAS 번호, 조항, 제품 코드 |
| 다중 근거 | 4 | 2 | 근거 두 개가 필요한 질문 |
| 대화 의존 | 3 | 1 | 앞 질문이 있어야 뜻이 통함 |
| 답 없음 | 4 | 2 | DB 에 근거가 없는 질문(15%) |

- 정답은 조각 id 가 아니라 문서 제목이나 본문 구절(10-30자)이에요. `retrieval_set_test.ts` 가 모든 정답이 원자료 조각에 있는지 확인해요.
- 문항과 정답은 Claude 가 원자료를 읽고 만들었고, 사람이 하나씩 검수하지 않았어요. 정답 후보에서 빠진 문서가 있으면 지표가 실제보다 낮게 나와요.

## 지표

- Hit@k: 위에서 k 개 안에 정답 문서가 하나라도 있는 질문의 비율 (답 있는 문항만)
- MRR@5: 첫 정답 순위의 역수 평균. 5위 밖이면 0
- 다중 근거 모두@5: 필요한 근거가 모두 5개 안에 있는 비율
- 평균 ms: 평가 함수 안에서 잰 검색 시간(임베딩 + DB + 리랭킹)

## 구성

| 이름 | 하는 일 |
|---|---|
| vector | 지금 서비스. 임베딩 코사인 상위 5 (`match_documents`) |
| hybrid | 벡터 상위 20 과 낱말 상위 20 을 RRF `1/(60+순위)` 로 합쳐 상위 5 (`hybrid_documents`) |
| rerank | 벡터 상위 20 을 채팅 모델의 구조화 출력으로 다시 줄 세워 상위 5 |

세 구성 모두 `searchEvidence` 를 그대로 거쳐요(성분 이름이 결과에 없으면 이름만으로 한 번 더 찾는 단계 포함).

한계:

- 대화 의존 문항은 앞 질문과 이번 말을 이어 붙여 검색어로 써요. 서비스에서는 에이전트가 검색어를 새로 쓰므로 서비스 값과 달라요.
- 평가는 질문 문장을 그대로 검색어로 넣어요. 서비스의 에이전트는 짧은 검색어를 만들어 넣어요.
- 낱말 검색은 한국어 낱말과 영어 논문을 이어 주지 못해요(동의어 확장 없음).
- hybrid 와 rerank 를 함께 켠 구성은 만들지 않았어요.
- 문항이 적어서(dev 답 있는 문항 24개) 한 문항이 약 0.04 를 움직여요.

## 고르는 규칙 (결과를 보기 전에 정함)

1. dev 의 Hit@5 가 vector 보다 높은 구성을 고른다. 같으면 MRR@5 로 가른다.
2. 차이가 한 문항 이내면 켜지 않는다(vector 유지).
3. 동률이면 더 빠르고 단순한 쪽: vector, hybrid, rerank 순.
4. 임계값은 dev 에서 답 있는 문항을 하나도 버리지 않으면서 답 없는 문항을 가장 많이 막는 값. 하나도 못 막으면 켜지 않는다.
5. 고른 구성을 test 로 확인한다. test 를 보고 다시 고르지 않는다.

## 실행

```sh
supabase db push --dry-run   # 20261211000000_ask_guard, 20261211010000_hybrid
supabase db push
supabase secrets set EVAL_TOKEN=<임의의 긴 값>
supabase functions deploy eval-retrieval --no-verify-jwt

# 레포 루트에서. EVAL_URL, EVAL_TOKEN 을 환경변수로 넣고
deno run --allow-env --allow-net --allow-read --allow-write=scripts/eval/out \
  --config supabase/functions/chat/deno.json scripts/eval/retrieval.ts --split dev
# 구성을 고른 뒤
deno run --allow-env --allow-net --allow-read --allow-write=scripts/eval/out \
  --config supabase/functions/chat/deno.json scripts/eval/retrieval.ts --split test --modes vector,<고른 구성>

# 끝나면
supabase functions delete eval-retrieval
supabase secrets unset EVAL_TOKEN
```

## 결과

### dev (답 있는 문항 24개)

| 구성 | Hit@1 | Hit@3 | Hit@5 | MRR@5 | 다중 근거 모두@5 | 평균 ms |
|---|---|---|---|---|---|---|
| vector | 0.71 | 0.83 | 0.96 | 0.80 | 0.75 | 596 |
| hybrid | 0.67 | 0.96 | 0.96 | 0.80 | 0.75 | 497 |
| rerank | 0.88 | 0.96 | 0.96 | 0.92 | 1.00 | 1517 |

### test (답 있는 문항 10개, 고른 뒤 한 번)

| 구성 | Hit@1 | Hit@3 | Hit@5 | MRR@5 | 다중 근거 모두@5 | 평균 ms |
|---|---|---|---|---|---|---|
| vector | 0.80 | 0.90 | 0.90 | 0.85 | 1.00 | 410 |
| rerank | 0.90 | 1.00 | 1.00 | 0.95 | 0.50 | 963 |

### 고른 이유

- **리랭킹을 켰어요.** dev 의 Hit@5 는 셋 다 0.96 이라 MRR@5 로 갈랐고(0.80 대 0.92), test 에서도 같은 방향이에요(0.85 대 0.95). 대신 검색이 0.5-0.9초 느려지고, test 의 다중 근거 2문항 중 1개는 두 근거를 다 못 담았어요.
- **하이브리드는 켜지 않았어요.** dev 에서 순위 점수가 벡터와 같았어요(0.80). 식별자 질문은 나아졌지만(Hit@5 0.80 에서 1.00) 표현을 바꾼 질문은 나빠졌어요(1.00 에서 0.83). 낱말 검색이 한국어 질문과 영어 논문을 잇지 못해요.
- **임계값은 켜지 않았어요.** 정한 규칙대로면 dev 의 0.19(답 없는 4문항 중 1개를 막음)인데, test 에서 답이 있는 문항의 최고 유사도가 0.147 이라 그 질문을 버려요. 점수 분포가 겹쳐서 유사도만으로는 「답 없음」을 가를 수 없었어요. 「못 찾았어요」는 답을 근거와 대조하는 단계가 맡아요. **이 항목은 test 를 보고 정한 것이라 규칙 5와 다르게 했어요.**
- 문항이 적어(dev 24, test 10) 한 문항이 0.04-0.10 을 움직여요.
