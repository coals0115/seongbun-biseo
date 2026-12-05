# 화면 코드 문구 전수 판정

| 위치 | 전 | 후 | 판정 |
|---|---|---|---|
| ask/AskHost.tsx | 물어보기를 불러오지 못했어요. 다시 시도해 주세요 | 물어보기를 열지 못했어요. 새로고침한 뒤 다시 눌러 주세요 | 고침(1차) |
| ask/AskSheet.tsx | "이 화면에 대해 물어보세요" | "궁금한 걸 물어보세요" | 고침(1차) |
| ask/AskSheet.tsx | >지금 보는 화면과 내 기준을 알고 있어요.< | >보고 있는 화면과 내 기준에 맞춰 답해요.< | 고침(1차) |
| ask/AskSheet.tsx | >대화를 저장하지 못했어요. 다음 답이 끝나면 다시 저장해요.< | >대화를 저장하지 못했어요. 다음 답을 받으면 다시 저장할게요.< | 고침(1차) |
| ask/HowFound.tsx | "정해 둔 낱말" | "키워드 규칙" | 고침(1차) |
| ask/HowFound.tsx | "예시 문장과 뜻 비교" | "예시 문장과 비교(임베딩)" | 고침(1차) |
| ask/HowFound.tsx | "근거 문서에서 뜻으로 찾기" | "근거 문서 검색(RAG)" | 고침(1차) |
| ask/HowFound.tsx | "분류에 실패해 근거 찾기로 진행" | "분류하지 못해 근거 검색으로 넘어감" | 고침(1차) |
| ask/HowFound.tsx | "상태를 모르면 처치를 정할 수 없어 고르게 함" | "상태마다 처치가 달라서 먼저 물어봄" | 고침(1차) |
| ask/HowFound.tsx | "오류로 멈춰 쓰던 답을 숨김" | "오류가 나서 답을 숨김" | 고침(1차) |
| ask/HowFound.tsx | "다시 쓴 답도 받쳐지지 않아 고정 안내로 바꿈" | "다시 쓴 답도 출처와 맞지 않아 기본 안내로 바꿈" | 고침(1차) |
| ask/HowFound.tsx | `받쳐지지 않는 문장 ${g.scrubbed.length}개를 지움` | `출처와 맞지 않는 문장 ${g.scrubbed.length}개를 지움` | 고침(1차) |
| ask/HowFound.tsx | "다시 쓴 답의 출처 확인 → 통과" | "다시 쓴 답을 출처와 대조 → 통과" | 고침(1차) |
| ask/HowFound.tsx | "문장마다 출처가 그 말을 하는지 확인 → 통과" | "문장마다 출처와 대조 → 통과" | 고침(1차) |
| ask/HowFound.tsx | `받쳐지지 않는 문장 ${g.unsupported?.length ?? 0}개 → 다시 쓰게 함` | `출처와 맞지 않는 문장 ${g.unsupported?.length ?? 0}개 → 다시 씀` | 고침(1차) |
| ask/parts.tsx | >피부과로 가세요< | >피부과 진료를 받아 보세요< | 고침(1차) |
| ask/parts.tsx | "결과를 보여 줄 수 없어요" | "결과를 표시하지 못했어요" | 고침(1차) |
| ask/parts.tsx | "* 이 함량 연구 없음" | "* 이 함량으로 한 연구 없음" | 고침(1차) |
| ask/parts.tsx | >그 제품을 모아 둔 목록에서 찾지 못했어요.< | >그 제품은 아직 성분 비서에 없어요.< | 고침(1차) |
| ask/parts.tsx | >화장대가 비어 있어 루틴을 짤 제품이 없어요.< | >화장대에 제품을 담으면 루틴을 짜 드려요.< | 고침(1차) |
| screens/Care.tsx | "이 성분이 든 약 (식약처 허가)" | "약국에서 살 수 있는 약 (식약처 허가)" | 고침(1차) |
| screens/Care.tsx | >약 목록을 못 불러왔어요.< | >약 목록을 불러오지 못했어요. 새로고침해 주세요.< | 고침(1차) |
| screens/Care.tsx | >식약처 의약품 제품 허가정보(공공데이터포털)에서 일반의약품 외용제만 골랐어요. 사기 전에 약사에게 확인하세요.< | >식약처 허가 정보에서 바르는 일반의약품만 골랐어요. 사기 전에 약사와 한 번 확인해 보세요.< | 고침(1차) |
| screens/Care.tsx | >모르는 상태예요. 검색에서 상태를 다시 골라 주세요.< | >이 상태는 아직 안내가 없어요. 검색에서 상태를 다시 골라 주세요.< | 고침(1차) |
| screens/Care.tsx | >피부과로 가세요< | >피부과 진료를 받아 보세요< | 고침(1차) |
| screens/Care.tsx | >이전 리서치를 옮긴 예시예요. 진단을 대신하지 않아요. 붉기가 번지거나 2-3주가 지나도 그대로면 피부과에 가세요.< | >진단을 대신하지는 않아요. 붉은 기가 번지거나 2-3주가 지나도 그대로면 피부과에 가 보세요.< | 고침(1차) |
| screens/Criteria.tsx | >한 번 정하면 검색, 제품, 물어보기 어디서나 이 기준으로 판정해요. 바꾸면 모든 판정이 바로 다시 계산돼요.< | >한 번 정하면 모든 화면에서 이 기준으로 판정해요. 바꾸면 바로 다시 계산해요.< | 고침(1차) |
| screens/Criteria.tsx | "판정 표시 읽는 법" | "판정 보는 법" | 고침(1차) |
| screens/Criteria.tsx | "지금 기준으로 다시 본 최근 제품" | "바뀐 기준으로 본 최근 제품" | 고침(1차) |
| screens/Home.tsx | >아직 켜 둔 기준이 없어요. 안전 규칙만 늘 적용해요.< | >기준을 정하면 내 피부에 맞춰 판정해요. 지금은 안전 규칙만 적용해요.< | 고침(1차) |
| screens/Search.tsx | "이렇게 찾아보세요" | "이렇게 검색해 보세요" | 고침(1차) |
| screens/Search.tsx | >아직 모아 두지 않은 제품 링크예요.< | >아직 성분 비서에 없는 제품이에요.< | 고침(1차) |
| screens/Search.tsx | >모아 둔 제품에 없는 검색어예요. 물어보기에 고민을 그대로 적어 보세요.< | >검색 결과가 없어요. 물어보기에 고민을 그대로 적어 보세요.< | 고침(1차) |
| screens/Shelf.tsx | >화장대를 불러오지 못했어요. 위의 「다시 시도」를 눌러 주세요.< | >화장대를 불러오지 못했어요. 위의 다시 시도를 눌러 주세요.< | 고침(1차) |
| screens/Shelf.tsx | >고민과 피하고 싶은 것, 지금 쓰는 제품을 알려 주면 내 기준으로 판정하고, 아침·저녁 루틴과 같이 쓸 때 지킬 것을 맞춰 봐요.< | >고민과 지금 쓰는 제품을 알려 주면 아침·저녁 루틴을 짜 드려요.< | 고침(1차) |
| screens/Shelf.tsx | >고민 고르기 · 여러 개 골라도 돼요< | >고민 (여러 개 골라도 돼요)< | 고침(1차) |
| screens/Shelf.tsx | >피하고 싶은 것 · 여러 개 골라도 돼요< | >피하고 싶은 것 (여러 개 골라도 돼요)< | 고침(1차) |
| screens/Shelf.tsx | >제품 화면의 「내 화장대에 담기」로도 담을 수 있어요.< | >제품 화면에서도 바로 담을 수 있어요.< | 고침(1차) |
| screens/Shelf.tsx | >담아 둔 제품으로 내 고민에 맞는 성분이 있는지 보고, 아침·저녁 루틴을 짜요.< | >담은 제품으로 아침·저녁 루틴을 짜고, 고민에 맞는 성분이 있는지 봐요.< | 고침(1차) |
| screens/Shelf.tsx | >고민을 고르면 화장대에 맞는 성분이 있는지 맞춰 봐요.< | >고민을 고르면 화장대에 맞는 성분이 있는지 알려 드려요.< | 고침(1차) |
| screens/Shelf.tsx | >지킬 조합이 없어요.< | >지킬 것이 없어요.< | 고침(1차) |
| screens/Shelf.tsx | >「같이 쓰면 안 된다」는 말마다 연구를 찾아 근거가 있는지 표시해요. 한 제품 안에 같이 든 성분은 보지 않아요.< | >‘같이 쓰면 안 된다’는 말마다 연구를 찾아 근거가 있는지 표시했어요. 한 제품 안에 함께 든 성분은 따지지 않아요.< | 고침(1차) |
| screens/Topic.tsx | "어디에 근거가 있나" | "어디에 근거가 있나요" | 고침(1차) |
| screens/Product.tsx | "아직 모아 두지 않은 제품이에요." | "아직 성분 비서에 없는 제품이에요." | 고침(1차) |
| screens/Product.tsx | `이 제품은 함량을 알 수 없어 가성비를 계산하지 않아요. 같은 형태(${f.form}) 중 함량이 확인된 제품이에요.` | `이 제품은 함량이 공개되지 않아 가성비를 계산할 수 없어요. 아래는 같은 형태(${f.form}) 중 함량을 아는 제품이에요.` | 고침(1차) |
| screens/Product.tsx | "담지 못했어요. 다시 해 주세요" | "담지 못했어요. 다시 눌러 주세요" | 고침(1차) |
| screens/Product.tsx | >누르면 설명이 나와요< | >성분을 누르면 설명을 볼 수 있어요< | 고침(1차) |
| screens/Product.tsx | >지금 쓰는 제품을 담으면, 이 제품과 같이 써도 되는지 맞춰 봐요.< | >지금 쓰는 제품을 담으면 이 제품과 같이 써도 되는지 알려 드려요.< | 고침(1차) |
| screens/Product.tsx | >지금 화장대 제품과 같이 써도 걸리는 조합이 없어요.< | >화장대 제품과 같이 써도 괜찮아요.< | 고침(1차) |
| components/AddSheet.tsx | >아직 모아 두지 않은 제품 링크예요.< | >아직 성분 비서에 없는 제품이에요.< | 고침(1차) |
| components/AddSheet.tsx | >아직 모아 두지 않은 제품이에요. 올리브영 링크를 붙여 보세요.< | >검색 결과가 없어요. 올리브영 링크를 붙여 넣어 보세요.< | 고침(1차) |
| components/ComboCard.tsx | "저녁에 바르고, 선크림부터 갖추세요" | "저녁에 바르고, 선크림을 먼저 챙기세요" | 고침(1차) |
| components/HowSheet.tsx | "판정 코어에 넣어 둔 성분표에서 쓰임새마다 근거 등급과 출처 이름(예: 임상 연구)을 그대로 보여 줌" | "성분표에서 쓰임새별 근거 등급과 출처(예: 임상 연구)를 가져옴" | 고침(1차) |
| components/HowSheet.tsx | `제품 DB 전성분에서 활성 성분 형태를 찾아 나눔(${form})` | `전성분에서 활성 성분의 형태를 찾아 나눔(${form})` | 고침(1차) |
| components/HowSheet.tsx | `제품명의 % 또는 고시 원료 기능성 함량(${amount}). 둘 다 없으면 「함량 모름」` | `제품명에 적힌 % 또는 기능성 고시 함량(${amount}). 둘 다 없으면 함량 모름` | 고침(1차) |
| components/HowSheet.tsx | "켜 둔 기준과 늘 켜 둔 안전 규칙으로 전성분을 검사하고, 통과한 제품을 ml당 가격순으로. 효과 범위를 넘는 함량은 따로 표시" | "내 기준과 안전 규칙으로 전성분을 검사하고, 통과한 제품을 ml당 가격순으로 정렬. 연구 범위를 벗어난 함량은 따로 표시" | 고침(1차) |
| components/HowSheet.tsx | "제품 DB 에서 전성분에 소듐디엔에이가 든 제품" | "전성분에 소듐디엔에이가 든 제품" | 고침(1차) |
| components/HowSheet.tsx | "켜 둔 기준과 늘 켜 둔 안전 규칙으로 전성분을 검사해 통과·감점·제외로 나눔" | "내 기준과 안전 규칙으로 전성분을 검사해 통과·감점·제외로 나눔" | 고침(1차) |
| components/HowSheet.tsx | "고른 상태의 할 일과 하지 말 것을 판정 코어에 넣어 둔 처치표에서 그대로 보여 줌" | "고른 상태의 할 일과 하지 말 것을 처치표에서 가져옴" | 고침(1차) |
| components/HowSheet.tsx | "처치표에 적어 둔 출처 이름(예: AAD 2024)을 옆에 붙임" | "처치표의 출처(예: AAD 2024)를 함께 표시" | 고침(1차) |
| components/HowSheet.tsx | "깊고 아픈 덩어리처럼 집에서 처치하지 않는 상태는 처치 대신 피부과 안내" | "깊고 아픈 덩어리처럼 집에서 다루기 어려운 상태는 피부과로 안내" | 고침(1차) |
| components/HowSheet.tsx | "담아 둔 제품의 전성분을 제품 DB 에서 가져옴" | "담은 제품의 전성분을 가져옴" | 고침(1차) |
| components/HowSheet.tsx | "고민마다 정해 둔 성분 목록과 화장대 전성분을 맞춰 봄" | "고민별 성분 목록과 화장대 전성분을 비교" | 고침(1차) |
| components/HowSheet.tsx | "레티놀·AHA·비타민C·BPO·나이아신아마이드를 성분 이름으로 찾아 시간대·순서·요일을 정해 둔 규칙대로 나눔" | "레티놀·AHA·비타민C·BPO·나이아신아마이드를 찾아 규칙에 따라 시간대·순서·요일을 나눔" | 고침(1차) |
| components/HowSheet.tsx | "조합표에 적어 둔 근거 등급(근거 있음 / 약함 / 없음 / 반증됨 / 제형에 따라 다름)과 출처 이름을 그대로 보여 줌" | "조합표의 근거 등급(근거 있음 / 약함 / 없음 / 반증됨 / 제형에 따라 다름)과 출처를 표시" | 고침(1차) |
| components/HowSheet.tsx | "미리 모아 둔 제품 DB" | "올리브영 제품 목록에서 찾음" | 고침(1차) |
| components/HowSheet.tsx | "켜 둔 내 기준과 늘 켜 둔 안전 규칙의 성분 목록에 전성분을 맞춰 봄" | "내 기준과 안전 규칙의 성분 목록을 전성분과 비교" | 고침(1차) |
| components/HowSheet.tsx | "규칙마다 판정표에 적어 둔 이름과 기준을 그대로 보여 줌" | "걸린 규칙의 이름과 기준을 표시" | 고침(1차) |
| components/HowSheet.tsx | `「${f.items[0]}」이 「${f.rule.label}」 목록에 있어 | `‘${f.items[0]}’이 ‘${f.rule.label}’ 목록에 있어 | 고침(1차) |
| components/HowSheet.tsx | > 제품 DB 읽기 · < | > 제품 목록 읽기 · < | 고침(1차) |
| components/ValueCompare.tsx | `범위: 이 형태는 기능성 고시 함량(${GOSI[ing]})으로 봐요.` | `이 형태는 기능성 고시 함량(${GOSI[ing]})을 기준으로 봐요.` | 고침(1차) |
| components/pickers.tsx | `「${t}」는 아직 알아듣지 못했어요. 어디가 어떤지 적어 주세요(예: 볼이 자주 빨개져요).` | `‘${t}’는 아직 이해하지 못했어요. 어디가 어떤지 적어 주세요. 예: 볼이 자주 빨개져요` | 고침(1차) |
| components/pickers.tsx | `「${t}」를  | `‘${t}’를  | 고침(1차) |
| components/pickers.tsx | 성분 목록은 「내 기준」에서 볼 수 있어요. | 성분 목록은 내 기준 탭에서 볼 수 있어요. | 고침(1차) |
| components/pickers.tsx | "성분 이름을 몰라도 돼요. 고르면 내 기준의 성분 목록으로 바뀌어 저장돼요. 없으면 건너뛰어도 돼요." | "성분 이름을 몰라도 괜찮아요. 고르면 피할 성분 목록으로 저장해요. 없으면 건너뛰세요." | 고침(1차) |
| main.tsx | `앱을 시작하지 못했어요. ${(e as Error).message}` | "앱을 열지 못했어요. 새로고침해 주세요." | 고침(2차) |
| ask/ground.ts | "답을 확인하지 못했어요. 다시 물어봐 주세요." | "출처로 확인되지 않아 답을 숨겼어요. 질문을 조금 바꿔 다시 물어봐 주세요." | 고침(2차) |
| ask/AskSheet.tsx | "대화가 너무 길어요. 새 대화를 시작해 주세요" | "대화가 길어져 더 이어 갈 수 없어요. 새 대화를 눌러 주세요." | 고침(2차) |
| ask/AskSheet.tsx | "로그인을 준비하지 못했어요. 다시 보내 주세요." | "연결을 준비하지 못했어요. 다시 보내 주세요." | 고침(2차) |
| ask/AskSheet.tsx | "로그인 정보를 확인하지 못했어요. 다시 보내 주세요." | "연결이 끊겼어요. 새로고침한 뒤 다시 보내 주세요." | 고침(2차) |
| ask/AskSheet.tsx | "턱에 뭐 났어 ㅠ 뭐 발라?" | "턱에 뭐가 났는데 뭐 발라?" | 고침(2차) |
| ask/AskSheet.tsx | <p>보고 있는 화면과 내 기준에 맞춰 답해요.</p> | <p>성분, 제품, 트러블 무엇이든 물어보세요. 답마다 출처를 달아 드려요.</p> | 고침(2차) |
| ask/HowFound.tsx | careFor: ["처치 판정표 찾기", "db"] | careFor: ["처치표 찾기", "db"] | 고침(2차) |
| ask/HowFound.tsx | steps.push(["처치 판정표 찾기", "db", | steps.push(["처치표 찾기", "db", | 고침(2차) |
| ask/HowFound.tsx | "질문 이해", | "질문 분류", | 고침(2차) |
| ask/parts.tsx | "결과를 표시하지 못했어요" | "결과를 표시하지 못했어요. 다시 물어봐 주세요." | 고침(2차) |
| ask/parts.tsx | <th scope="col">때</th> | <th scope="col">시간</th> | 고침(2차) |
| ask/parts.tsx | <th scope="col">왜</th> | <th scope="col">이유</th> | 고침(2차) |
| screens/Care.tsx | 붉은 기가 번지거나 | 붉은기가 번지거나 | 고침(2차) |
| screens/Product.tsx | law: "쓸 수 없는 표현" | law: "화장품에 쓸 수 없는 표현" | 고침(2차) |
| screens/Product.tsx | `제품을 불러오지 못했어요. ${error}` | "제품을 불러오지 못했어요. 새로고침해 주세요." | 고침(2차) |
| screens/Product.tsx | `같은 성분 · 용량 대비 더 싼 ${p.cat}` | `같은 성분, 더 싼 ${p.cat}` | 고침(2차) |
| screens/Product.tsx | `같은 성분 · 함량이 확인된 ${p.cat}` | `같은 성분, 함량이 확인된 ${p.cat}` | 고침(2차) |
| screens/Product.tsx | "가성비 비교 전체" | "가성비 전체 보기" | 고침(2차) |
| screens/Product.tsx | 중 함량을 아는 제품이에요.` | 중 함량이 확인된 제품이에요.` | 고침(2차) |
| screens/Product.tsx | "내 기준을 통과한 것 중 ml당 더 싼 같은 형태 제품이 없어요." | "내 기준을 통과한 같은 형태 중에서는 이 제품이 ml당 가장 싸요." | 고침(2차) |
| screens/Product.tsx | `내 화장대에 담았어요 · 같이 쓸 때 지킬 것 ${k}개` | `내 화장대에 담았어요. 같이 쓸 때 지킬 것이 ${k}개 있어요` | 고침(2차) |
| screens/Product.tsx | >켜 둔 기준에 걸리는 성분이 없어요.< | >내 기준에 걸리는 성분이 없어요.< | 고침(2차) |
| screens/Product.tsx | { text: "설명 없음", source: "-" } | { text: "아직 설명이 없어요", source: "-" } | 고침(2차) |
| screens/Product.tsx | 제품명에 붙은 홍보 문구예요. 상세페이지 문구는 물어보기에 붙여 넣으면 확인해요. | 제품명에 붙은 홍보 문구를 확인했어요. 상세페이지 문구는 물어보기에 붙여 넣으면 확인해 드려요. | 고침(2차) |
| screens/Product.tsx | "내 화장대에 있음 · 보러 가기" | "화장대에서 보기" | 고침(2차) |
| screens/Search.tsx | <p className="note">제품을 불러오지 못했어요. {error}</p> | <p className="note">제품을 불러오지 못했어요. 새로고침해 주세요.</p> | 고침(2차) |
| screens/Topic.tsx | <p className="note">제품을 불러오지 못했어요. {error}</p> | <p className="note">제품을 불러오지 못했어요. 새로고침해 주세요.</p> | 고침(2차) |
| screens/Topic.tsx | >이 성분 페이지는 아직 없어요.< | >이 성분은 아직 정리하지 못했어요. 물어보기에서 물어보세요.< | 고침(2차) |
| screens/Criteria.tsx | `판정이 바뀐 제품 ${n}개` | `판정이 바뀐 제품이 ${n}개 있어요` | 고침(2차) |
| screens/Criteria.tsx | 고민은 내 화장대에서 루틴에 맞는 성분이 있는지 볼 때도 써요. | 고른 고민은 내 화장대에서 맞는 성분을 찾을 때도 써요. | 고침(2차) |
| screens/Criteria.tsx | <small>늘 켜 둠 · {x.sub}</small> | <small>항상 적용 · {x.sub}</small> | 고침(2차) |
| screens/Criteria.tsx | <span>켜 둔 기준에 걸리는 성분이 없어요</span> | <span>내 기준에 걸리는 성분이 없어요</span> | 고침(2차) |
| screens/Privacy.tsx | 아래는 이 서비스가 어떤 정보를 어디에 두는지예요. | 어떤 정보를 어디에 저장하는지 알려 드려요. | 고침(2차) |
| screens/Privacy.tsx | 「구글 계정으로 저장하기」를 누르면 | 구글 계정으로 저장하기 버튼을 누르면 | 고침(2차) |
| components/AddSheet.tsx | setLive("저장하지 못했어요. 다시 해 주세요") | setLive("저장하지 못했어요. 다시 눌러 주세요") | 고침(2차) |
| components/AddSheet.tsx | `완료 · 화장대 ${shelf.length}개` | `완료 (화장대 ${shelf.length}개)` | 고침(2차) |
| screens/Shelf.tsx | "빼지 못했어요. 다시 해 주세요" | "빼지 못했어요. 다시 눌러 주세요" | 고침(2차) |
| screens/Shelf.tsx | {PLUS}제품 담기 · 지금 {shelf.length}개 | {PLUS}제품 담기 (지금 {shelf.length}개) | 고침(2차) |
| screens/Shelf.tsx | `담아 둔 제품 ${shelf.length}` | `담은 제품 ${shelf.length}` | 고침(2차) |
| screens/Shelf.tsx | aria-label="담아 둔 제품" | aria-label="담은 제품" | 고침(2차) |
| components/pickers.tsx | "저장하지 못했어요. 다시 해 주세요" | "저장하지 못했어요. 다시 눌러 주세요" | 고침(2차) |
| components/pickers.tsx | placeholder="칩에 없는 고민 적기 (예: 턱에 자꾸 나요)" | placeholder="다른 고민 직접 적기 (예: 턱에 자꾸 나요)" | 고침(2차) |
| components/pickers.tsx | <button type="submit">더하기</button> | <button type="submit">추가</button> | 고침(2차) |
| components/ComboCard.tsx | <p className="cbc">「{c.claim}」는 말</p> | <p className="cbc">흔히 하는 말: {c.claim}</p> | 고침(2차) |
| components/ValueCompare.tsx | 중 ml당 가장 싼 건 <b>{best.product.displayName}</b> · {perMlText(best.perMl!)} | 중 ml당 가장 싼 제품: <b>{best.product.displayName}</b>, {perMlText(best.perMl!)} | 고침(2차) |
| components/ValueCompare.tsx | 함량 표시도, 고시 원료 기능성도 없어서 가성비를 계산하지 않아요. | 함량 표시도 기능성 고시도 없어서 가성비를 계산할 수 없어요. | 고침(2차) |
| components/ValueCompare.tsx | {r.unknown.length}개가 그래요. | {r.unknown.length}개예요. | 고침(2차) |
| components/HowSheet.tsx | { db: "DB", rule: "규칙", src: "출처" } | { db: "데이터", rule: "규칙", src: "출처" } | 고침(2차) |
| components/HowSheet.tsx | <span className="kind db">DB</span> | <span className="kind db">데이터</span> | 고침(2차) |
| components/HowSheet.tsx | "켜 둔 기준에 걸린 성분이 없어 통과" | "내 기준에 걸린 성분이 없어 통과" | 고침(2차) |
| components/layout.tsx | placeholder="제품, 성분, 링크, 고민(뾰루지·자국)" | placeholder="제품, 성분, 올리브영 링크, 고민" | 고침(2차) |
| components/SaveAccount.tsx | 이 브라우저 기록이 구글 계정에 묶여 있어요. | 이 브라우저 기록을 구글 계정에 연결했어요. | 고침(2차) |
| components/SaveAccount.tsx | 버튼을 누르면 이 브라우저 기록을 구글 계정에 묶어 둬요. | 버튼을 누르면 구글 계정에 연결해요. | 고침(2차) |
| lib/link.ts | "구글 계정을 연결하지 못했어요. 잠시 뒤 다시 해 주세요" | "구글 계정을 연결하지 못했어요. 잠시 뒤 다시 눌러 주세요" | 고침(2차) |
| App.tsx:72 | <nav className="tabs" aria-label="주요 화면"> | 유지 | 유지: 점검표 통과(짧고 명확, 해요체, 괄호·개발 용어 없음) |
| App.tsx:73 | <Tab to="/" icon={<svg {...stroke} strokeLinejoin="round"><path d="M4 10.5 12 4l8 6.5V20h-5.5v-6h-5v6H4z" /></svg>}>홈</Tab> | 유지 | 유지: 점검표 통과(짧고 명확, 해요체, 괄호·개발 용어 없음) |
| App.tsx:74 | <Tab to="/search" icon={<svg {...stroke} strokeLinecap="round"><circle cx="11" cy="11" r="6.5" /><path d="m16 16 4 4" /></svg>}>검색</Tab> | 유지 | 유지: 점검표 통과(짧고 명확, 해요체, 괄호·개발 용어 없음) |
| App.tsx:79 | 물어보기 | 유지 | 유지: 점검표 통과(짧고 명확, 해요체, 괄호·개발 용어 없음) |
| App.tsx:81 | <Tab to="/shelf" icon={<svg {...stroke} strokeLinejoin="round"><rect x="5" y="9" width="5" height="11" rx="1.5" /><rect x="14" y="5" width="5" height="15" rx="1 | 유지 | 유지: 점검표 통과(짧고 명확, 해요체, 괄호·개발 용어 없음) |
| App.tsx:82 | <Tab to="/criteria" icon={<svg {...stroke} strokeLinecap="round"><path d="M4 7h10M18 7h2M4 17h4M12 17h8" /><circle cx="16" cy="7" r="2" /><circle cx="10" cy="17 | 유지 | 유지: 점검표 통과(짧고 명확, 해요체, 괄호·개발 용어 없음) |
| ask/AskHost.tsx:39 | if (key !== undefined) setFailed(null); // 새로 열면 지난 실패 안내는 지운다 | 유지 | 유지: 점검표 통과(짧고 명확, 해요체, 괄호·개발 용어 없음) |
| ask/AskHost.tsx:71 | 다시 시도 | 유지 | 유지: 점검표 통과(짧고 명확, 해요체, 괄호·개발 용어 없음) |
| ask/AskSheet.tsx:23 | super("세션을 준비하지 못했다", { cause }); | 유지 | 유지: 점검표 통과(짧고 명확, 해요체, 괄호·개발 용어 없음) |
| ask/AskSheet.tsx:57 | return "답을 받지 못했어요. 잠시 뒤 다시 보내 주세요."; | 유지 | 유지: 점검표 통과(짧고 명확, 해요체, 괄호·개발 용어 없음) |
| ask/AskSheet.tsx:59 | return "연결이 끊겼어요. 인터넷 연결을 확인하고 다시 보내 주세요."; | 유지 | 유지: 점검표 통과(짧고 명확, 해요체, 괄호·개발 용어 없음) |
| ask/AskSheet.tsx:64 | if (ctx.productId) return ["이거 왜 걸렸어?", "내 화장대 제품이랑 같이 써도 돼?"]; | 유지 | 유지: 점검표 통과(짧고 명확, 해요체, 괄호·개발 용어 없음) |
| ask/AskSheet.tsx:65 | if (ctx.topic) return ctx.topic === "pdrn" ? ["바르는 PDRN은 진짜 효과 없어?", "그중 2만 원 이하로 통과한 거?"] : ["그중 2만 원 이하로 통과한 거?"]; | 유지 | 유지: 점검표 통과(짧고 명확, 해요체, 괄호·개발 용어 없음) |
| ask/AskSheet.tsx:180 | ? `${map.get(context.productId)?.displayName ?? "제품"} 보는 중` | 유지 | 유지: 점검표 통과(짧고 명확, 해요체, 괄호·개발 용어 없음) |
| ask/AskSheet.tsx:182 | ? `${TOPIC[context.topic].name} 보는 중` | 유지 | 유지: 점검표 통과(짧고 명확, 해요체, 괄호·개발 용어 없음) |
| ask/AskSheet.tsx:183 | : "홈"; | 유지 | 유지: 점검표 통과(짧고 명확, 해요체, 괄호·개발 용어 없음) |
| ask/AskSheet.tsx:192 | title="물어보기" | 유지 | 유지: 점검표 통과(짧고 명확, 해요체, 괄호·개발 용어 없음) |
| ask/AskSheet.tsx:197 | aria-label="질문" | 유지 | 유지: 점검표 통과(짧고 명확, 해요체, 괄호·개발 용어 없음) |
| ask/AskSheet.tsx:203 | <button type="submit" disabled={busy}>보내기</button> | 유지 | 유지: 점검표 통과(짧고 명확, 해요체, 괄호·개발 용어 없음) |
| ask/AskSheet.tsx:207 | <span className="ctx">{ctxLabel} · 내 기준 적용</span> | 유지 | 유지: 점검표 통과(짧고 명확, 해요체, 괄호·개발 용어 없음) |
| ask/AskSheet.tsx:257 | {waiting && !error ? <div className="typing">근거 찾는 중…</div> : null} | 유지 | 유지: 점검표 통과(짧고 명확, 해요체, 괄호·개발 용어 없음) |
| ask/AskSheet.tsx:264 | ? <button type="button" onClick={newChat}>새 대화</button> | 유지 | 유지: 점검표 통과(짧고 명확, 해요체, 괄호·개발 용어 없음) |
| ask/AskSheet.tsx:265 | : <button type="button" onClick={() => void retry()}>다시 보내기</button>} | 유지 | 유지: 점검표 통과(짧고 명확, 해요체, 괄호·개발 용어 없음) |
| ask/HowFound.tsx:16 | evidence: "성분 효과·근거 질문", | 유지 | 유지: 점검표 통과(짧고 명확, 해요체, 괄호·개발 용어 없음) |
| ask/HowFound.tsx:17 | products: "성분이 든 제품 찾기", | 유지 | 유지: 점검표 통과(짧고 명확, 해요체, 괄호·개발 용어 없음) |
| ask/HowFound.tsx:18 | category: "종류별 제품 찾기", | 유지 | 유지: 점검표 통과(짧고 명확, 해요체, 괄호·개발 용어 없음) |
| ask/HowFound.tsx:19 | product: "제품 하나 보기", | 유지 | 유지: 점검표 통과(짧고 명확, 해요체, 괄호·개발 용어 없음) |
| ask/HowFound.tsx:20 | routine: "루틴·같이 쓰기", | 유지 | 유지: 점검표 통과(짧고 명확, 해요체, 괄호·개발 용어 없음) |
| ask/HowFound.tsx:21 | trouble: "트러블 처치", | 유지 | 유지: 점검표 통과(짧고 명확, 해요체, 괄호·개발 용어 없음) |
| ask/HowFound.tsx:22 | mark: "자국·색소", | 유지 | 유지: 점검표 통과(짧고 명확, 해요체, 괄호·개발 용어 없음) |
| ask/HowFound.tsx:23 | derm: "피부과 안내", | 유지 | 유지: 점검표 통과(짧고 명확, 해요체, 괄호·개발 용어 없음) |
| ask/HowFound.tsx:29 | concernIngredients: ["고민에 맞는 성분 찾기", "db"], | 유지 | 유지: 점검표 통과(짧고 명확, 해요체, 괄호·개발 용어 없음) |
| ask/HowFound.tsx:30 | findProducts: ["성분이 든 제품 찾기 · 판정", "db"], | 유지 | 유지: 점검표 통과(짧고 명확, 해요체, 괄호·개발 용어 없음) |
| ask/HowFound.tsx:31 | findCategory: ["종류별 제품 찾기 · 판정", "db"], | 유지 | 유지: 점검표 통과(짧고 명확, 해요체, 괄호·개발 용어 없음) |
| ask/HowFound.tsx:32 | getProduct: ["제품 찾기 · 판정", "db"], | 유지 | 유지: 점검표 통과(짧고 명확, 해요체, 괄호·개발 용어 없음) |
| ask/HowFound.tsx:33 | checkRoutine: ["루틴·같이 쓰기 규칙 검사", "db"], | 유지 | 유지: 점검표 통과(짧고 명확, 해요체, 괄호·개발 용어 없음) |
| ask/HowFound.tsx:68 | steps.push([label, kind, brief(t.input) + (t.state === "output-error" ? " · 실패" : "")]); | 유지 | 유지: 점검표 통과(짧고 명확, 해요체, 괄호·개발 용어 없음) |
| ask/HowFound.tsx:81 | if (progress.some((p) => "step" in p && p.step === "error")) steps.push(["오류", "chk", "답을 끝까지 만들지 못함"]); | 유지 | 유지: 점검표 통과(짧고 명확, 해요체, 괄호·개발 용어 없음) |
| ask/HowFound.tsx:92 | 이 결과를 어떻게 찾았나요 | 유지 | 유지: 점검표 통과(짧고 명확, 해요체, 괄호·개발 용어 없음) |
| ask/open.ts:21 | export const MARK = /자국\|흔적/; | 유지 | 유지: 검색 규칙·데이터 키(화면 문구 아님) |
| ask/parts.tsx:41 | {t.state === "checking" ? <span className="chk-tag">근거 확인 중</span> : null} | 유지 | 유지: 점검표 통과(짧고 명확, 해요체, 괄호·개발 용어 없음) |
| ask/parts.tsx:79 | <div className="msg bot care-card" aria-label={`처치 · ${d.title}`}> | 유지 | 유지: 점검표 통과(짧고 명확, 해요체, 괄호·개발 용어 없음) |
| ask/parts.tsx:104 | <b>하지 마세요</b> | 유지 | 유지: 점검표 통과(짧고 명확, 해요체, 괄호·개발 용어 없음) |
| ask/parts.tsx:115 | 처치 화면에서 자세히 보기 | 유지 | 유지: 점검표 통과(짧고 명확, 해요체, 괄호·개발 용어 없음) |
| ask/parts.tsx:182 | ].filter(Boolean).join(" · ") \|\| "걸리는 성분 없음"; | 유지 | 유지: 점검표 통과(짧고 명확, 해요체, 괄호·개발 용어 없음) |
| ask/parts.tsx:220 | const more = (rows: ToolRow[]) => (rows.length > MAX_ROWS ? ` (${rows.length}개 중 ${MAX_ROWS}개)` : ""); | 유지 | 유지: 점검표 통과(짧고 명확, 해요체, 괄호·개발 용어 없음) |
| ask/parts.tsx:284 | return <p className="note">이 성분이 든 제품을 찾지 못했어요.</p>; | 유지 | 유지: 점검표 통과(짧고 명확, 해요체, 괄호·개발 용어 없음) |
| ask/parts.tsx:292 | <Rows label={`${g.cat} · 함량 모름${more(g.unknown)}`} rows={cap(g.unknown)} onOpen={onOpen} /> | 유지 | 유지: 점검표 통과(짧고 명확, 해요체, 괄호·개발 용어 없음) |
| ask/parts.tsx:295 | <Rows label={`이 성분이 든 제품${more(others)}`} rows={cap(others)} onOpen={onOpen} /> | 유지 | 유지: 점검표 통과(짧고 명확, 해요체, 괄호·개발 용어 없음) |
| ask/parts.tsx:303 | if (!pass.length && !cut.length && !out.length) return <p className="note">이 종류의 제품을 찾지 못했어요.</p>; | 유지 | 유지: 점검표 통과(짧고 명확, 해요체, 괄호·개발 용어 없음) |
| ask/parts.tsx:306 | <Rows label={`${cat} · 통과${more(pass)}`} rows={cap(pass)} onOpen={onOpen} /> | 유지 | 유지: 점검표 통과(짧고 명확, 해요체, 괄호·개발 용어 없음) |
| ask/parts.tsx:307 | <Rows label={`${cat} · 감점${more(cut)}`} rows={cap(cut)} onOpen={onOpen} /> | 유지 | 유지: 점검표 통과(짧고 명확, 해요체, 괄호·개발 용어 없음) |
| ask/parts.tsx:308 | <Rows label={`${cat} · 제외${more(out)}`} rows={cap(out)} onOpen={onOpen} /> | 유지 | 유지: 점검표 통과(짧고 명확, 해요체, 괄호·개발 용어 없음) |
| ask/parts.tsx:319 | <Rows label="제품" rows={[p]} onOpen={onOpen} /> | 유지 | 유지: 점검표 통과(짧고 명확, 해요체, 괄호·개발 용어 없음) |
| ask/parts.tsx:335 | <th scope="col">제품</th> | 유지 | 유지: 점검표 통과(짧고 명확, 해요체, 괄호·개발 용어 없음) |
| ask/parts.tsx:340 | {([["아침", am], ["저녁", pm]] as const).flatMap(([slot, items]) => | 유지 | 유지: 점검표 통과(짧고 명확, 해요체, 괄호·개발 용어 없음) |
| components/AddSheet.tsx:19 | const [live, setLive] = useState<ReactNode>("지금 쓰는 제품을 찾아 담아 주세요. 여러 개를 이어서 담을 수 있어요."); | 유지 | 유지: 점검표 통과(짧고 명확, 해요체, 괄호·개발 용어 없음) |
| components/AddSheet.tsx:39 | p.cat !== "패치" && | 유지 | 유지: 점검표 통과(짧고 명확, 해요체, 괄호·개발 용어 없음) |
| components/AddSheet.tsx:45 | {linked ? <p className="note" style={{ margin: "4px 0 0" }}>링크에서 찾은 제품</p> : null} | 유지 | 유지: 점검표 통과(짧고 명확, 해요체, 괄호·개발 용어 없음) |
| components/AddSheet.tsx:62 | aria-label={(inS ? "빼기: " : "담기: ") + p.displayName} | 유지 | 유지: 점검표 통과(짧고 명확, 해요체, 괄호·개발 용어 없음) |
| components/AddSheet.tsx:67 | setLive(`뺐어요 · ${p.displayName}`); | 유지 | 유지: 점검표 통과(짧고 명확, 해요체, 괄호·개발 용어 없음) |
| components/AddSheet.tsx:75 | <b>담았어요 · {p.displayName}</b> | 유지 | 유지: 점검표 통과(짧고 명확, 해요체, 괄호·개발 용어 없음) |
| components/AddSheet.tsx:78 | <br />내 기준 {LV[j.level][0]} · {j.found.flatMap((f) => f.items).join("·")} | 유지 | 유지: 점검표 통과(짧고 명확, 해요체, 괄호·개발 용어 없음) |
| components/AddSheet.tsx:90 | {inS ? "담김" : "담기"} | 유지 | 유지: 점검표 통과(짧고 명확, 해요체, 괄호·개발 용어 없음) |
| components/AddSheet.tsx:102 | title="화장대에 제품 담기" | 유지 | 유지: 점검표 통과(짧고 명확, 해요체, 괄호·개발 용어 없음) |
| components/AddSheet.tsx:118 | placeholder="제품 이름, 성분, 올리브영 링크" | 유지 | 유지: 점검표 통과(짧고 명확, 해요체, 괄호·개발 용어 없음) |
| components/AddSheet.tsx:119 | aria-label="담을 제품 찾기" | 유지 | 유지: 점검표 통과(짧고 명확, 해요체, 괄호·개발 용어 없음) |
| components/AddSheet.tsx:126 | <span>예:</span> | 유지 | 유지: 점검표 통과(짧고 명확, 해요체, 괄호·개발 용어 없음) |
| components/AddSheet.tsx:127 | {["레티놀", "선크림"].map((t) => <button key={t} type="button" onClick={() => setQ(t)}>{t}</button>)} | 유지 | 유지: 점검표 통과(짧고 명확, 해요체, 괄호·개발 용어 없음) |
| components/Art.tsx:8 | 세럼: "dropper", | 유지 | 유지: 제품 그림 고르는 키 |
| components/Art.tsx:9 | 크림: "jar", | 유지 | 유지: 제품 그림 고르는 키 |
| components/Art.tsx:10 | 패드: "jar", | 유지 | 유지: 제품 그림 고르는 키 |
| components/Art.tsx:11 | 마스크: "patch", | 유지 | 유지: 제품 그림 고르는 키 |
| components/Art.tsx:12 | 패치: "patch", | 유지 | 유지: 제품 그림 고르는 키 |
| components/Art.tsx:13 | 선크림: "tube", | 유지 | 유지: 제품 그림 고르는 키 |
| components/Art.tsx:14 | 클렌저: "tube", | 유지 | 유지: 제품 그림 고르는 키 |
| components/Art.tsx:15 | 토너: "tall", | 유지 | 유지: 제품 그림 고르는 키 |
| components/Art.tsx:16 | 기타: "tall", | 유지 | 유지: 제품 그림 고르는 키 |
| components/Art.tsx:17 | "바디·미스트": "pump", | 유지 | 유지: 제품 그림 고르는 키 |
| components/Art.tsx:18 | 로션: "pump", | 유지 | 유지: 제품 그림 고르는 키 |
| components/ComboCard.tsx:4 | export const SAFE = "같이 써도 돼요"; | 유지 | 유지: 점검표 통과(짧고 명확, 해요체, 괄호·개발 용어 없음) |
| components/ComboCard.tsx:14 | const sun = keys.some((p) => p.cat === "선크림"); | 유지 | 유지: 점검표 통과(짧고 명확, 해요체, 괄호·개발 용어 없음) |
| components/ComboCard.tsx:15 | const act = c.id === "aha-sun" && !sun ? "저녁에 바르고, 선크림을 먼저 챙겨요" : c.act; | 유지 | 유지: 점검표 통과(짧고 명확, 해요체, 괄호·개발 용어 없음) |
| components/ComboCard.tsx:21 | {isNew ? <span className="newtag">새로 생김</span> : null} | 유지 | 유지: 점검표 통과(짧고 명확, 해요체, 괄호·개발 용어 없음) |
| components/HowSheet.tsx:11 | "성분 근거표 읽기", | 유지 | 유지: 점검표 통과(짧고 명확, 해요체, 괄호·개발 용어 없음) |
| components/HowSheet.tsx:28 | nia: VALUE("나이아신아마이드", "나이아신아마이드 2-5%"), | 유지 | 유지: 점검표 통과(짧고 명확, 해요체, 괄호·개발 용어 없음) |
| components/HowSheet.tsx:29 | vc: VALUE("아스코빅애씨드 / 에틸아스코빌에텔 등", "에틸아스코빌에텔 1-2%"), | 유지 | 유지: 점검표 통과(짧고 명확, 해요체, 괄호·개발 용어 없음) |
| components/HowSheet.tsx:30 | ret: VALUE("레티놀 / 레티닐팔미테이트", "레티놀 2,500IU/g"), | 유지 | 유지: 점검표 통과(짧고 명확, 해요체, 괄호·개발 용어 없음) |
| components/HowSheet.tsx:70 | <Sheet title="이 결과를 어떻게 찾았나요" onClose={onClose}> | 유지 | 유지: 점검표 통과(짧고 명확, 해요체, 괄호·개발 용어 없음) |
| components/HowSheet.tsx:87 | <span className="kind rag">출처</span> 판정표의 출처. 이 화면은 AI 없이 규칙으로만 판정해요. | 유지 | 유지: 점검표 통과(짧고 명확, 해요체, 괄호·개발 용어 없음) |
| components/HowSheet.tsx:94 | return <button type="button" className="how" onClick={onClick}>이 결과를 어떻게 찾았나요</button>; | 유지 | 유지: 점검표 통과(짧고 명확, 해요체, 괄호·개발 용어 없음) |
| components/IngredientSheet.tsx:9 | const d = ING[name] ?? { text: "성분사전에 아직 설명이 없는 성분이에요.", source: "성분사전" }; | 유지 | 유지: 점검표 통과(짧고 명확, 해요체, 괄호·개발 용어 없음) |
| components/IngredientSheet.tsx:22 | 내 기준 <b>{hit.label}</b>에 걸리는 성분이에요. | 유지 | 유지: 점검표 통과(짧고 명확, 해요체, 괄호·개발 용어 없음) |
| components/LoadBanner.tsx:12 | 불러오지 못했어요. 연결을 확인하고 다시 시도해 주세요. | 유지 | 유지: 점검표 통과(짧고 명확, 해요체, 괄호·개발 용어 없음) |
| components/LoadBanner.tsx:23 | 다시 시도 | 유지 | 유지: 점검표 통과(짧고 명확, 해요체, 괄호·개발 용어 없음) |
| components/ProductRow.tsx:19 | const text = why ?? (j.found.length ? j.found.map((f) => f.items.join("·")).join(" / ") : "걸리는 성분 없음"); | 유지 | 유지: 점검표 통과(짧고 명확, 해요체, 괄호·개발 용어 없음) |
| components/ProductRow.tsx:34 | {/화장품$/.test(p.kind) ? null : <span className="ktag">{p.kind}</span>} | 유지 | 유지: 검색 규칙·데이터 키(화면 문구 아님) |
| components/SaveAccount.tsx:10 | <b>구글 계정으로 저장됨</b> | 유지 | 유지: 점검표 통과(짧고 명확, 해요체, 괄호·개발 용어 없음) |
| components/SaveAccount.tsx:22 | <b>저장해 두기</b> | 유지 | 유지: 점검표 통과(짧고 명확, 해요체, 괄호·개발 용어 없음) |
| components/SaveAccount.tsx:25 | {busy ? "구글로 이동하는 중이에요" : "구글 계정으로 저장하기"} | 유지 | 유지: 점검표 통과(짧고 명확, 해요체, 괄호·개발 용어 없음) |
| components/ValueCompare.tsx:14 | return `* 표시는 이 함량으로 시험한 연구가 없다는 뜻이에요. 효과가 없다는 뜻은 아니에요. 연구로 확인된 함량은 ${r[0]}-${r[1]}%예요(${r[2]}).`; | 유지 | 유지: 점검표 통과(짧고 명확, 해요체, 괄호·개발 용어 없음) |
| components/ValueCompare.tsx:36 | const cat = catPick && cats.includes(catPick) ? catPick : cats.includes("세럼") ? "세럼" : cats[0]; | 유지 | 유지: 검색 규칙·데이터 키(화면 문구 아님) |
| components/ValueCompare.tsx:44 | for (const x of r.unknown) whyUnknown[x.product.id] = "함량 모름"; | 유지 | 유지: 점검표 통과(짧고 명확, 해요체, 괄호·개발 용어 없음) |
| components/ValueCompare.tsx:49 | <Sec label={`가성비 비교 · ${T.name}`} /> | 유지 | 유지: 점검표 통과(짧고 명확, 해요체, 괄호·개발 용어 없음) |
| components/ValueCompare.tsx:63 | <p className="note" style={{ margin: "0 0 8px" }}>형태가 다르면 같은 함량이어도 효과가 달라서 따로 비교해요.</p> | 유지 | 유지: 점검표 통과(짧고 명확, 해요체, 괄호·개발 용어 없음) |
| components/ValueCompare.tsx:68 | <button type="button" aria-pressed={pass} onClick={() => setPass(!pass)}>내 기준 통과만</button> | 유지 | 유지: 점검표 통과(짧고 명확, 해요체, 괄호·개발 용어 없음) |
| components/ValueCompare.tsx:69 | <button type="button" aria-pressed={inRange} onClick={() => setInRange(!inRange)}>근거 범위 안만</button> | 유지 | 유지: 점검표 통과(짧고 명확, 해요체, 괄호·개발 용어 없음) |
| components/ValueCompare.tsx:78 | : "조건에 맞는 제품이 없어요. 위 조건을 풀어 보세요."} | 유지 | 유지: 점검표 통과(짧고 명확, 해요체, 괄호·개발 용어 없음) |
| components/ValueCompare.tsx:83 | <ProductList products={r.known.map((x) => x.product)} why={why} label="함량 확인됨" /> | 유지 | 유지: 점검표 통과(짧고 명확, 해요체, 괄호·개발 용어 없음) |
| components/ValueCompare.tsx:88 | {r.hidden ? <p className="note" style={{ marginTop: 8 }}>조건 때문에 숨긴 제품 {r.hidden}개</p> : null} | 유지 | 유지: 점검표 통과(짧고 명확, 해요체, 괄호·개발 용어 없음) |
| components/ValueCompare.tsx:92 | <Sec label={`함량 모름 ${r.unknown.length}`} /> | 유지 | 유지: 점검표 통과(짧고 명확, 해요체, 괄호·개발 용어 없음) |
| components/ValueCompare.tsx:96 | <ProductList products={r.unknown.map((x) => x.product)} why={whyUnknown} dim label="함량 모름" /> | 유지 | 유지: 점검표 통과(짧고 명확, 해요체, 괄호·개발 용어 없음) |
| components/layout.tsx:21 | aria-label="뒤로" | 유지 | 유지: 점검표 통과(짧고 명확, 해요체, 괄호·개발 용어 없음) |
| components/layout.tsx:32 | {home ? <button type="button" className="logo" aria-label="성분 비서">성분 비서</button> : null} | 유지 | 유지: 점검표 통과(짧고 명확, 해요체, 괄호·개발 용어 없음) |
| components/layout.tsx:65 | aria-label="검색" | 유지 | 유지: 점검표 통과(짧고 명확, 해요체, 괄호·개발 용어 없음) |
| components/layout.tsx:69 | <button type="submit">찾기</button> | 유지 | 유지: 점검표 통과(짧고 명확, 해요체, 괄호·개발 용어 없음) |
| components/layout.tsx:120 | <button type="button" className="close" aria-label="닫기" onClick={onClose} ref={close}> | 유지 | 유지: 점검표 통과(짧고 명확, 해요체, 괄호·개발 용어 없음) |
| components/layout.tsx:152 | 되돌리기 | 유지 | 유지: 점검표 통과(짧고 명확, 해요체, 괄호·개발 용어 없음) |
| components/pickers.tsx:29 | <div className="seg" role="group" aria-label="내 고민"> | 유지 | 유지: 점검표 통과(짧고 명확, 해요체, 괄호·개발 용어 없음) |
| components/pickers.tsx:105 | aria-label="다른 고민 적기" | 유지 | 유지: 점검표 통과(짧고 명확, 해요체, 괄호·개발 용어 없음) |
| components/pickers.tsx:124 | <div className="seg" role="group" aria-label="피하고 싶은 것"> | 유지 | 유지: 점검표 통과(짧고 명확, 해요체, 괄호·개발 용어 없음) |
| components/verdict.tsx:7 | pass: ["통과", "내 기준을 통과했어요"], | 유지 | 유지: 점검표 통과(짧고 명확, 해요체, 괄호·개발 용어 없음) |
| components/verdict.tsx:8 | cut: ["감점", "감점 기준에 걸렸어요"], | 유지 | 유지: 점검표 통과(짧고 명확, 해요체, 괄호·개발 용어 없음) |
| components/verdict.tsx:9 | out: ["제외", "내 기준에서 제외돼요"], | 유지 | 유지: 점검표 통과(짧고 명확, 해요체, 괄호·개발 용어 없음) |
| components/verdict.tsx:13 | 4: "근거 강함", | 유지 | 유지: 점검표 통과(짧고 명확, 해요체, 괄호·개발 용어 없음) |
| components/verdict.tsx:14 | 3: "근거 있음", | 유지 | 유지: 점검표 통과(짧고 명확, 해요체, 괄호·개발 용어 없음) |
| components/verdict.tsx:15 | 2: "근거 약함", | 유지 | 유지: 점검표 통과(짧고 명확, 해요체, 괄호·개발 용어 없음) |
| components/verdict.tsx:16 | 1: "근거 거의 없음", | 유지 | 유지: 점검표 통과(짧고 명확, 해요체, 괄호·개발 용어 없음) |
| components/verdict.tsx:19 | export const won = (n: number) => n.toLocaleString("ko-KR") + "원"; | 유지 | 유지: 점검표 통과(짧고 명확, 해요체, 괄호·개발 용어 없음) |
| components/verdict.tsx:20 | export const perMlText = (n: number) => `${n.toLocaleString("ko-KR")}원/ml`; | 유지 | 유지: 점검표 통과(짧고 명확, 해요체, 괄호·개발 용어 없음) |
| data/conversations.ts:29 | if (error) throw new Error(`conversations 저장 실패: ${error.message}`); | 유지 | 유지: 개발자용 오류, 화면에 직접 안 나옴 |
| data/conversations.ts:37 | if (error) throw new Error(`messages 저장 실패: ${error.message}`); | 유지 | 유지: 개발자용 오류, 화면에 직접 안 나옴 |
| data/drugs.ts:13 | if (error) throw new Error(`drugs 읽기 실패: ${error.message}`); | 유지 | 유지: 개발자용 오류, 화면에 직접 안 나옴 |
| data/products.ts:17 | if (error) throw new Error(`products 읽기 실패: ${error.message}`); | 유지 | 유지: 개발자용 오류, 화면에 직접 안 나옴 |
| data/products.ts:92 | if (error) throw new Error(`products 읽기 실패: ${error.message}`); | 유지 | 유지: 개발자용 오류, 화면에 직접 안 나옴 |
| data/products.ts:116 | if (error) throw new Error(`products 검색 실패: ${error.message}`); | 유지 | 유지: 개발자용 오류, 화면에 직접 안 나옴 |
| data/products.ts:124 | if (error) throw new Error(`products 검색 실패: ${error.message}`); | 유지 | 유지: 개발자용 오류, 화면에 직접 안 나옴 |
| data/profile.ts:59 | if (error) throw new Error(`profiles 저장 실패: ${error.message}`); | 유지 | 유지: 개발자용 오류, 화면에 직접 안 나옴 |
| data/profile.ts:67 | if (error) throw new Error(`profiles 읽기 실패: ${error.message}`); | 유지 | 유지: 개발자용 오류, 화면에 직접 안 나옴 |
| data/profile.ts:102 | const latest = useRef(state); // 화면에 보이는(낙관적) 값 | 유지 | 유지: 점검표 통과(짧고 명확, 해요체, 괄호·개발 용어 없음) |
| data/profile.ts:103 | const confirmed = useRef<ProfileData>(EMPTY); // 서버가 받은 마지막 값 | 유지 | 유지: 점검표 통과(짧고 명확, 해요체, 괄호·개발 용어 없음) |
| data/profile.ts:164 | const snapshot = latest.current; // 저장 시점의 가장 최근 전체 상태 | 유지 | 유지: 점검표 통과(짧고 명확, 해요체, 괄호·개발 용어 없음) |
| data/shelf.ts:11 | if (error) throw new Error(`shelf_items 읽기 실패: ${error.message}`); | 유지 | 유지: 개발자용 오류, 화면에 직접 안 나옴 |
| data/shelf.ts:17 | if (error) throw new Error(`shelf_items 저장 실패: ${error.message}`); | 유지 | 유지: 개발자용 오류, 화면에 직접 안 나옴 |
| data/shelf.ts:23 | if (error) throw new Error(`shelf_items 삭제 실패: ${error.message}`); | 유지 | 유지: 개발자용 오류, 화면에 직접 안 나옴 |
| data/shelf.ts:40 | const latest = useRef(ids); // 화면에 보이는(낙관적) 값 | 유지 | 유지: 점검표 통과(짧고 명확, 해요체, 괄호·개발 용어 없음) |
| data/shelf.ts:41 | const confirmed = useRef<string[]>([]); // 서버가 받은 마지막 값 | 유지 | 유지: 점검표 통과(짧고 명확, 해요체, 괄호·개발 용어 없음) |
| lib/config.ts:10 | throw new Error(`배포 환경변수가 비어 있다: ${missing.join(", ")}. 빌드 전에 설정해야 한다`); | 유지 | 유지: 개발자용 오류, 화면에 직접 안 나옴 |
| lib/link.ts:7 | export const ALREADY_LINKED = "이 구글 계정은 이미 다른 기록에 연결돼 있어요"; | 유지 | 유지: 점검표 통과(짧고 명확, 해요체, 괄호·개발 용어 없음) |
| lib/sentry.ts:65 | console.warn("Sentry 를 켜지 못했어요. 앱은 그대로 시작해요", e); | 유지 | 유지: 개발자용 오류, 화면에 직접 안 나옴 |
| lib/sentry.ts:102 | Sentry.captureMessage("sentry-test: 성분 비서 배포 확인"); | 유지 | 유지: 개발자용 오류, 화면에 직접 안 나옴 |
| lib/session.ts:14 | throw res.error ?? new Error("익명 로그인에 실패했다"); | 유지 | 유지: 점검표 통과(짧고 명확, 해요체, 괄호·개발 용어 없음) |
| screens/Care.tsx:47 | <TopBar title="처치" /> | 유지 | 유지: 점검표 통과(짧고 명확, 해요체, 괄호·개발 용어 없음) |
| screens/Care.tsx:71 | <Sec label="지금 할 일" /> | 유지 | 유지: 점검표 통과(짧고 명확, 해요체, 괄호·개발 용어 없음) |
| screens/Care.tsx:86 | <b>하지 마세요</b> | 유지 | 유지: 점검표 통과(짧고 명확, 해요체, 괄호·개발 용어 없음) |
| screens/Care.tsx:92 | <Sec label="약국·병원에서 이렇게 물어보세요" /> | 유지 | 유지: 점검표 통과(짧고 명확, 해요체, 괄호·개발 용어 없음) |
| screens/Criteria.tsx:11 | const SKINS = ["건성", "중성", "복합성", "지성"]; | 유지 | 유지: 점검표 통과(짧고 명확, 해요체, 괄호·개발 용어 없음) |
| screens/Criteria.tsx:43 | <h1 className="hello">내 기준</h1> | 유지 | 유지: 점검표 통과(짧고 명확, 해요체, 괄호·개발 용어 없음) |
| screens/Criteria.tsx:47 | <Sec label="피부 타입" /> | 유지 | 유지: 점검표 통과(짧고 명확, 해요체, 괄호·개발 용어 없음) |
| screens/Criteria.tsx:56 | <Sec label="고민" /> | 유지 | 유지: 점검표 통과(짧고 명확, 해요체, 괄호·개발 용어 없음) |
| screens/Criteria.tsx:63 | 여드름 | 유지 | 유지: 점검표 통과(짧고 명확, 해요체, 괄호·개발 용어 없음) |
| screens/Criteria.tsx:85 | <Sec label="피할 것" /> | 유지 | 유지: 점검표 통과(짧고 명확, 해요체, 괄호·개발 용어 없음) |
| screens/Criteria.tsx:133 | <div><Stamp level="cut" /><span>감점 기준에 걸린 성분이 있어요</span></div> | 유지 | 유지: 점검표 통과(짧고 명확, 해요체, 괄호·개발 용어 없음) |
| screens/Criteria.tsx:134 | <div><Stamp level="out" /><span>제외 기준이나 안전 규칙에 걸렸어요</span></div> | 유지 | 유지: 점검표 통과(짧고 명확, 해요체, 괄호·개발 용어 없음) |
| screens/Criteria.tsx:135 | <div><Grade n={3} text="" /><span>칸이 많을수록 연구 근거가 탄탄해요</span></div> | 유지 | 유지: 점검표 통과(짧고 명확, 해요체, 괄호·개발 용어 없음) |
| screens/Criteria.tsx:145 | <ProductList products={recentPs} label="최근 제품" /> | 유지 | 유지: 점검표 통과(짧고 명확, 해요체, 괄호·개발 용어 없음) |
| screens/Home.tsx:22 | 사기 전에, 이 성분<br />나한테 괜찮은지부터 | 유지 | 유지: 점검표 통과(짧고 명확, 해요체, 괄호·개발 용어 없음) |
| screens/Home.tsx:26 | <button type="button" onClick={() => navigate(`/search?q=${encodeURIComponent("트러블")}`)}>트러블 났을 때</button> | 유지 | 유지: 점검표 통과(짧고 명확, 해요체, 괄호·개발 용어 없음) |
| screens/Home.tsx:28 | <button type="button" onClick={() => openAsk("여드름 자국 지울 수 있어?")}>자국·톤 고민</button> | 유지 | 유지: 점검표 통과(짧고 명확, 해요체, 괄호·개발 용어 없음) |
| screens/Home.tsx:31 | <Sec label="내 기준" btn={["바꾸기", () => navigate("/criteria")]} /> | 유지 | 유지: 점검표 통과(짧고 명확, 해요체, 괄호·개발 용어 없음) |
| screens/Home.tsx:39 | <Sec label="요즘 많이 묻는 성분" /> | 유지 | 유지: 점검표 통과(짧고 명확, 해요체, 괄호·개발 용어 없음) |
| screens/Home.tsx:53 | <Sec label="최근 본 제품" /> | 유지 | 유지: 점검표 통과(짧고 명확, 해요체, 괄호·개발 용어 없음) |
| screens/Privacy.tsx:7 | <TopBar title="개인정보처리방침" /> | 유지 | 유지: 점검표 통과(짧고 명확, 해요체, 괄호·개발 용어 없음) |
| screens/Privacy.tsx:11 | <h2>모으는 정보</h2> | 유지 | 유지: 점검표 통과(짧고 명확, 해요체, 괄호·개발 용어 없음) |
| screens/Privacy.tsx:13 | <li>처음 들어오면 익명 계정을 하나 만들어요. 이름·이메일 없이 무작위 사용자 번호만 있어요.</li> | 유지 | 유지: 점검표 통과(짧고 명확, 해요체, 괄호·개발 용어 없음) |
| screens/Privacy.tsx:14 | <li>내 기준(피부 타입, 고민, 켜 둔 규칙), 내 화장대에 담은 제품, 물어보기에 쓴 질문과 받은 답을 그 번호에 묶어 저장해요.</li> | 유지 | 유지: 점검표 통과(짧고 명확, 해요체, 괄호·개발 용어 없음) |
| screens/Privacy.tsx:18 | <h2>쓰는 곳</h2> | 유지 | 유지: 점검표 통과(짧고 명확, 해요체, 괄호·개발 용어 없음) |
| screens/Privacy.tsx:20 | <li>저장한 정보는 판정·화장대·물어보기 기록을 다시 보여 주는 데만 써요. 광고나 판매에 쓰지 않아요.</li> | 유지 | 유지: 점검표 통과(짧고 명확, 해요체, 괄호·개발 용어 없음) |
| screens/Privacy.tsx:21 | <li>물어보기 질문은 답을 만들려고 NVIDIA의 AI 모델 API로 보내요.</li> | 유지 | 유지: 점검표 통과(짧고 명확, 해요체, 괄호·개발 용어 없음) |
| screens/Privacy.tsx:24 | <h2>맡기는 곳</h2> | 유지 | 유지: 점검표 통과(짧고 명확, 해요체, 괄호·개발 용어 없음) |
| screens/Privacy.tsx:26 | <li>데이터베이스와 로그인: Supabase(서울 리전)</li> | 유지 | 유지: 점검표 통과(짧고 명확, 해요체, 괄호·개발 용어 없음) |
| screens/Privacy.tsx:27 | <li>화면 호스팅: Vercel</li> | 유지 | 유지: 점검표 통과(짧고 명확, 해요체, 괄호·개발 용어 없음) |
| screens/Privacy.tsx:28 | <li>AI 답변·문서 검색: NVIDIA API</li> | 유지 | 유지: 점검표 통과(짧고 명확, 해요체, 괄호·개발 용어 없음) |
| screens/Privacy.tsx:31 | <h2>보관과 삭제</h2> | 유지 | 유지: 점검표 통과(짧고 명확, 해요체, 괄호·개발 용어 없음) |
| screens/Privacy.tsx:33 | <li>다른 사용자는 내 기록을 볼 수 없어요(데이터베이스 행 단위 권한).</li> | 유지 | 유지: 점검표 통과(짧고 명확, 해요체, 괄호·개발 용어 없음) |
| screens/Privacy.tsx:34 | <li>과제 평가가 끝나면 서비스를 내리고 저장된 데이터를 지워요. 그 전에 지우고 싶으면 과제 제출처의 개발자에게 알려 주세요.</li> | 유지 | 유지: 점검표 통과(짧고 명확, 해요체, 괄호·개발 용어 없음) |
| screens/Privacy.tsx:37 | <p className="muted">2026-11-30 기준</p> | 유지 | 유지: 점검표 통과(짧고 명확, 해요체, 괄호·개발 용어 없음) |
| screens/Product.tsx:31 | const SLOT = { am: "아침", pm: "저녁", both: "아침·저녁" } as const; | 유지 | 유지: 점검표 통과(짧고 명확, 해요체, 괄호·개발 용어 없음) |
| screens/Product.tsx:54 | <TopBar title="제품" /> | 유지 | 유지: 점검표 통과(짧고 명확, 해요체, 괄호·개발 용어 없음) |
| screens/Product.tsx:72 | const cs = ORD[p.cat] && p.cat !== "연고" ? combosFor(keys, p.id) : []; | 유지 | 유지: 점검표 통과(짧고 명확, 해요체, 괄호·개발 용어 없음) |
| screens/Product.tsx:102 | 이 제품 <b>{amountText(p, f.ing)} · {perMlText(myPerMl)}</b> | 유지 | 유지: 점검표 통과(짧고 명확, 해요체, 괄호·개발 용어 없음) |
| screens/Product.tsx:120 | <Sec label={`내 기준을 통과한 다른 ${p.cat}`} /> | 유지 | 유지: 점검표 통과(짧고 명확, 해요체, 괄호·개발 용어 없음) |
| screens/Product.tsx:123 | : <p className="note">통과한 같은 종류 제품이 아직 없어요.</p>} | 유지 | 유지: 점검표 통과(짧고 명확, 해요체, 괄호·개발 용어 없음) |
| screens/Product.tsx:161 | ? <a className="olink" href={p.url} target="_blank" rel="noreferrer noopener">올리브영에서 보기</a> | 유지 | 유지: 점검표 통과(짧고 명확, 해요체, 괄호·개발 용어 없음) |
| screens/Product.tsx:191 | 향료 표시가 없어도 착향제만 든 제품이 5.9% 있어서, 착향제 이름까지 따로 봐요 <span className="cite">Bennike 2018</span> | 유지 | 유지: 점검표 통과(짧고 명확, 해요체, 괄호·개발 용어 없음) |
| screens/Product.tsx:201 | <Sec label="제품이 내세우는 말" /> | 유지 | 유지: 점검표 통과(짧고 명확, 해요체, 괄호·개발 용어 없음) |
| screens/Product.tsx:226 | <Sec label="눈여겨볼 성분" /> | 유지 | 유지: 점검표 통과(짧고 명확, 해요체, 괄호·개발 용어 없음) |
| screens/Product.tsx:236 | <b>전성분 {p.inci.length}개</b> | 유지 | 유지: 점검표 통과(짧고 명확, 해요체, 괄호·개발 용어 없음) |
| screens/Product.tsx:242 | const suffix = { out: ", 제외 기준", cut: ", 감점 기준", good: ", 눈여겨볼 성분", "": "" }[k]; | 유지 | 유지: 점검표 통과(짧고 명확, 해요체, 괄호·개발 용어 없음) |
| screens/Product.tsx:251 | <span><i style={{ color: "var(--out)" }}>빨강</i> 제외 기준</span> | 유지 | 유지: 점검표 통과(짧고 명확, 해요체, 괄호·개발 용어 없음) |
| screens/Product.tsx:252 | <span><i style={{ color: "var(--cut)" }}>주황</i> 감점 기준</span> | 유지 | 유지: 점검표 통과(짧고 명확, 해요체, 괄호·개발 용어 없음) |
| screens/Product.tsx:253 | <span><i style={{ color: "var(--t1)" }}>굵게</i> 눈여겨볼 성분</span> | 유지 | 유지: 점검표 통과(짧고 명확, 해요체, 괄호·개발 용어 없음) |
| screens/Product.tsx:257 | {ORD[p.cat] && p.cat !== "연고" | 유지 | 유지: 점검표 통과(짧고 명확, 해요체, 괄호·개발 용어 없음) |
| screens/Product.tsx:260 | <Sec label={inShelf ? "내 루틴에서" : "내 루틴에 넣으면"} btn={["루틴 보기", () => navigate("/shelf")]} /> | 유지 | 유지: 점검표 통과(짧고 명확, 해요체, 괄호·개발 용어 없음) |
| screens/Product.tsx:263 | {[keep && `지킬 것 ${keep}개`, fine && `걱정 안 해도 되는 것 ${fine}개`].filter(Boolean).map((t) => " · " + t) | 유지 | 유지: 점검표 통과(짧고 명확, 해요체, 괄호·개발 용어 없음) |
| screens/Product.tsx:278 | 지금 쓰는 제품 담기 | 유지 | 유지: 점검표 통과(짧고 명확, 해요체, 괄호·개발 용어 없음) |
| screens/Search.tsx:14 | const TKEY = /뾰루지\|여드름\|트러블\|짰\|고름\|좁쌀\|올라왔\|났어/; | 유지 | 유지: 검색 규칙·데이터 키(화면 문구 아님) |
| screens/Search.tsx:17 | ["나이아신", "성분 이름"], | 유지 | 유지: 점검표 통과(짧고 명확, 해요체, 괄호·개발 용어 없음) |
| screens/Search.tsx:18 | ["선크림", "제품 종류"], | 유지 | 유지: 점검표 통과(짧고 명확, 해요체, 괄호·개발 용어 없음) |
| screens/Search.tsx:19 | ["PDRN", "유행 성분"], | 유지 | 유지: 점검표 통과(짧고 명확, 해요체, 괄호·개발 용어 없음) |
| screens/Search.tsx:20 | ["턱에 뾰루지 났어", "고민 · 트러블"], | 유지 | 유지: 점검표 통과(짧고 명확, 해요체, 괄호·개발 용어 없음) |
| screens/Search.tsx:21 | ["여드름 자국", "고민 · 자국"], | 유지 | 유지: 점검표 통과(짧고 명확, 해요체, 괄호·개발 용어 없음) |
| screens/Search.tsx:22 | ["하얘지고 싶어", "고민 · 미백"], | 유지 | 유지: 점검표 통과(짧고 명확, 해요체, 괄호·개발 용어 없음) |
| screens/Search.tsx:23 | ["https://www.oliveyoung.co.kr/store/goods/예시", "올리브영 링크 붙여넣기"], | 유지 | 유지: 점검표 통과(짧고 명확, 해요체, 괄호·개발 용어 없음) |
| screens/Search.tsx:71 | if (loading) return <p className="note">제품을 불러오는 중이에요.</p>; | 유지 | 유지: 점검표 통과(짧고 명확, 해요체, 괄호·개발 용어 없음) |
| screens/Search.tsx:80 | <Sec label="톤·자국 고민인가요?" /> | 유지 | 유지: 점검표 통과(짧고 명확, 해요체, 괄호·개발 용어 없음) |
| screens/Search.tsx:81 | <p className="note">자국 고민은 물어보기에서 답해요.</p> | 유지 | 유지: 점검표 통과(짧고 명확, 해요체, 괄호·개발 용어 없음) |
| screens/Search.tsx:83 | 물어보기로 질문하기 | 유지 | 유지: 점검표 통과(짧고 명확, 해요체, 괄호·개발 용어 없음) |
| screens/Search.tsx:91 | <Sec label="트러블이 났나요? 상태를 골라 주세요" /> | 유지 | 유지: 점검표 통과(짧고 명확, 해요체, 괄호·개발 용어 없음) |
| screens/Search.tsx:101 | p.inci.some((i) => i.includes(q)) \|\| (q.includes("나이아신") && p.inci.includes("나이아신아마이드")) \|\| | 유지 | 유지: 검색 규칙·데이터 키(화면 문구 아님) |
| screens/Search.tsx:102 | (q.includes("pdrn") && p.inci.includes("소듐디엔에이")) | 유지 | 유지: 검색 규칙·데이터 키(화면 문구 아님) |
| screens/Search.tsx:105 | const hit = (n: string) => (n.includes(q) \|\| (q.includes("나이아신") && n.includes("나이아신")) ? 0 : 1); | 유지 | 유지: 검색 규칙·데이터 키(화면 문구 아님) |
| screens/Search.tsx:108 | Number(a.p.cat === "마스크") - Number(b.p.cat === "마스크") | 유지 | 유지: 점검표 통과(짧고 명확, 해요체, 괄호·개발 용어 없음) |
| screens/Search.tsx:116 | <Sec label="성분" /> | 유지 | 유지: 점검표 통과(짧고 명확, 해요체, 괄호·개발 용어 없음) |
| screens/Search.tsx:130 | <Sec label={`제품 ${rs.length}`} /> | 유지 | 유지: 점검표 통과(짧고 명확, 해요체, 괄호·개발 용어 없음) |
| screens/Search.tsx:135 | <button type="button" aria-pressed={!passOnly} onClick={() => setPassOnly(false)}>전체 {rs.length}</button> | 유지 | 유지: 점검표 통과(짧고 명확, 해요체, 괄호·개발 용어 없음) |
| screens/Search.tsx:136 | <button type="button" aria-pressed={passOnly} onClick={() => setPassOnly(true)}>통과만 {pc}</button> | 유지 | 유지: 점검표 통과(짧고 명확, 해요체, 괄호·개발 용어 없음) |
| screens/Search.tsx:150 | 물어보기로 질문하기 | 유지 | 유지: 점검표 통과(짧고 명확, 해요체, 괄호·개발 용어 없음) |
| screens/Shelf.tsx:46 | if (nc.size) setToast({ msg: `새로 생긴 조합 ${nc.size}개에 표시했어요` }); | 유지 | 유지: 점검표 통과(짧고 명확, 해요체, 괄호·개발 용어 없음) |
| screens/Shelf.tsx:59 | <h1 className="hello">내 화장대</h1> | 유지 | 유지: 점검표 통과(짧고 명확, 해요체, 괄호·개발 용어 없음) |
| screens/Shelf.tsx:71 | <h1 className="hello">내 화장대</h1> | 유지 | 유지: 점검표 통과(짧고 명확, 해요체, 괄호·개발 용어 없음) |
| screens/Shelf.tsx:72 | <p className="note">화장대를 불러오는 중이에요.</p> | 유지 | 유지: 점검표 통과(짧고 명확, 해요체, 괄호·개발 용어 없음) |
| screens/Shelf.tsx:83 | <h1 className="hello">내 화장대</h1> | 유지 | 유지: 점검표 통과(짧고 명확, 해요체, 괄호·개발 용어 없음) |
| screens/Shelf.tsx:85 | <b>내 루틴 점검하기</b> | 유지 | 유지: 점검표 통과(짧고 명확, 해요체, 괄호·개발 용어 없음) |
| screens/Shelf.tsx:91 | <div className="stepn"><span>3</span>지금 쓰는 제품 담기</div> | 유지 | 유지: 점검표 통과(짧고 명확, 해요체, 괄호·개발 용어 없음) |
| screens/Shelf.tsx:92 | <button type="button" className="addbtn" onClick={() => setAdding(true)}>{PLUS}제품 담기</button> | 유지 | 유지: 점검표 통과(짧고 명확, 해요체, 괄호·개발 용어 없음) |
| screens/Shelf.tsx:104 | const sun = shelf.some((p) => p.cat === "선크림"); | 유지 | 유지: 점검표 통과(짧고 명확, 해요체, 괄호·개발 용어 없음) |
| screens/Shelf.tsx:112 | const nia = shelf.filter((p) => p.inci.includes("나이아신아마이드")); | 유지 | 유지: 검색 규칙·데이터 키(화면 문구 아님) |
| screens/Shelf.tsx:124 | setToast({ msg: `화장대에서 뺐어요 · ${p.displayName}`, undo: () => void addToShelf(p.id).catch(() => {}) }); | 유지 | 유지: 점검표 통과(짧고 명확, 해요체, 괄호·개발 용어 없음) |
| screens/Shelf.tsx:131 | <h1 className="hello">내 화장대</h1> | 유지 | 유지: 점검표 통과(짧고 명확, 해요체, 괄호·개발 용어 없음) |
| screens/Shelf.tsx:138 | <Sec label="내 고민에 맞는 성분" /> | 유지 | 유지: 점검표 통과(짧고 명확, 해요체, 괄호·개발 용어 없음) |
| screens/Shelf.tsx:148 | ? [<button key="sun" type="button" onClick={() => navigate(`/search?q=${encodeURIComponent("선크림")}`)}>{PLUS}선크림</button>] | 유지 | 유지: 점검표 통과(짧고 명확, 해요체, 괄호·개발 용어 없음) |
| screens/Shelf.tsx:151 | <button key={i} type="button" aria-label={i + " 든 제품 찾기"} onClick={() => navigate(`/search?q=${encodeURIComponent(i)}`)}> | 유지 | 유지: 점검표 통과(짧고 명확, 해요체, 괄호·개발 용어 없음) |
| screens/Shelf.tsx:162 | : <p className="miss">맞는 성분이 화장대에 아직 없어요.</p>} | 유지 | 유지: 점검표 통과(짧고 명확, 해요체, 괄호·개발 용어 없음) |
| screens/Shelf.tsx:163 | {C.sun && !sun ? <p className="miss">선크림이 없어요. 이 고민은 선크림이 먼저예요.</p> : null} | 유지 | 유지: 점검표 통과(짧고 명확, 해요체, 괄호·개발 용어 없음) |
| screens/Shelf.tsx:167 | <span>{have.length ? "더 채울 수 있는 성분" : "채울 수 있는 성분"}</span> | 유지 | 유지: 점검표 통과(짧고 명확, 해요체, 괄호·개발 용어 없음) |
| screens/Shelf.tsx:180 | <Sec label="내 루틴" /> | 유지 | 유지: 점검표 통과(짧고 명확, 해요체, 괄호·개발 용어 없음) |
| screens/Shelf.tsx:182 | {([["am", "아침"], ["pm", "저녁"]] as const).map(([v, t]) => ( | 유지 | 유지: 점검표 통과(짧고 명확, 해요체, 괄호·개발 용어 없음) |
| screens/Shelf.tsx:202 | : <p className="note">이 시간대에 쓸 제품이 없어요.</p>} | 유지 | 유지: 점검표 통과(짧고 명확, 해요체, 괄호·개발 용어 없음) |
| screens/Shelf.tsx:206 | <div className="wk" aria-label="이번 주 저녁"> | 유지 | 유지: 점검표 통과(짧고 명확, 해요체, 괄호·개발 용어 없음) |
| screens/Shelf.tsx:210 | <b>{w[i] ? ACTN[w[i] as keyof typeof ACTN] : "쉼"}</b> | 유지 | 유지: 점검표 통과(짧고 명확, 해요체, 괄호·개발 용어 없음) |
| screens/Shelf.tsx:215 | 레티놀과 AHA는 다른 날 저녁에 나눠요. 처음 2주는 이틀에 한 번으로 시작해요. | 유지 | 유지: 점검표 통과(짧고 명확, 해요체, 괄호·개발 용어 없음) |
| screens/Shelf.tsx:223 | <Sec label={`같이 쓸 때 지킬 것 ${need.length}`} /> | 유지 | 유지: 점검표 통과(짧고 명확, 해요체, 괄호·개발 용어 없음) |
| screens/Shelf.tsx:235 | <Sec label={`걱정 안 해도 되는 것 ${ok.length}`} /> | 유지 | 유지: 점검표 통과(짧고 명확, 해요체, 괄호·개발 용어 없음) |
| screens/Shelf.tsx:246 | <b>나이아신아마이드가 {nia.length}개 제품에 겹쳐요.</b>{" "} | 유지 | 유지: 점검표 통과(짧고 명확, 해요체, 괄호·개발 용어 없음) |
| screens/Shelf.tsx:247 | {nia.map((p) => p.displayName).join(", ")}. 한 단계로 충분하면 하나는 빼도 돼요. | 유지 | 유지: 점검표 통과(짧고 명확, 해요체, 괄호·개발 용어 없음) |
| screens/Shelf.tsx:260 | <button type="button" className="rm" aria-label={"화장대에서 빼기: " + p.displayName} onClick={() => void remove(p)}> | 유지 | 유지: 점검표 통과(짧고 명확, 해요체, 괄호·개발 용어 없음) |
| screens/Shelf.tsx:261 | 빼기 | 유지 | 유지: 점검표 통과(짧고 명확, 해요체, 괄호·개발 용어 없음) |
| screens/Topic.tsx:14 | const TOPIC_INCI: Record<string, string> = { pdrn: "소듐디엔에이" }; | 유지 | 유지: 점검표 통과(짧고 명확, 해요체, 괄호·개발 용어 없음) |
| screens/Topic.tsx:25 | <TopBar title="성분" /> | 유지 | 유지: 점검표 통과(짧고 명확, 해요체, 괄호·개발 용어 없음) |
| screens/Topic.tsx:37 | <TopBar title="성분" /> | 유지 | 유지: 점검표 통과(짧고 명확, 해요체, 괄호·개발 용어 없음) |
| screens/Topic.tsx:63 | {loading ? <p className="note">제품을 불러오는 중이에요.</p> : t.act | 유지 | 유지: 점검표 통과(짧고 명확, 해요체, 괄호·개발 용어 없음) |
| screens/Topic.tsx:74 | <Sec label={`이 성분이 든 제품 ${rs.length}`} /> | 유지 | 유지: 점검표 통과(짧고 명확, 해요체, 괄호·개발 용어 없음) |
| screens/Topic.tsx:75 | <p className="count">{rs.filter((r) => r.j.level === "pass").length}개가 내 기준을 통과했어요.</p> | 유지 | 유지: 점검표 통과(짧고 명확, 해요체, 괄호·개발 용어 없음) |
| state.tsx:70 | if (error) reloadProducts(); // 제품을 이미 읽었으면 다시 읽지 않는다 | 유지 | 유지: 점검표 통과(짧고 명확, 해요체, 괄호·개발 용어 없음) |
| state.tsx:123 | if (!v) throw new Error("AppDataProvider 밖에서 useAppData 를 불렀다"); | 유지 | 유지: 개발자용 오류, 화면에 직접 안 나옴 |
# 데이터 문구 전수 점검 (prototype.json · _shared · chat 고정 문구)

판정 근거 숫자는 vault 「UX 라이팅 원칙 (UX Writing)」 4절 점검표 문항 번호다.

- prototype.json 문자열 208개(성분 목록 hits·ings, FORM·ACTN·GOSI 값 제외) + TS 고정 문구 15곳 고침 + TS 유지 12묶음
- 고침 90, 유지 133(prototype.json) + TS 유지 묶음 12

| 위치 | 전 | 후 | 판정 근거 |
|---|---|---|---|
| RULES.0.label | 향료·착향제 25종 제외 | 유지 | rules.ts LABELS 가 「향료·착향제·에센셜오일 제외」로 덮어써 화면에 안 나옴 |
| RULES.0.sub | 하나라도 있으면 제외 | 유지 | 짧고 바로 읽힘(1·2) |
| RULES.1.label | 면포 유발 성분 감점 | 모공 막는 성분 감점 | 4 업계 용어(면포) 풀기 |
| RULES.1.sub | 여드름 피부 · 근거가 약한 목록이라 감점만 | 여드름 피부용. 근거가 약해서 빼지 않고 감점만 해요 | 1·9 가운뎃점 나열 풀기, 문장으로 |
| RULES.2.label | 변성알코올 감점 | 유지 | 성분 이름 그대로(뜻 보존) |
| RULES.2.sub | 건조함이 싫을 때 | 유지 | 짧고 바로 읽힘 |
| RULES.3.label | 탤크 감점 | 유지 | 성분 이름 그대로 |
| RULES.3.sub | 파우더류가 고민될 때 | 파우더가 답답할 때 | 5 피하고 싶은 것(AVOID) 문구와 같은 말로 |
| SAFETY.0.label | 여드름에 스테로이드 금지 | 유지 | 안전 규칙이라 단정 유지(12 예외: 안전) |
| SAFETY.0.sub | 스테로이드는 여드름을 유발한다 | 스테로이드는 여드름을 일으켜요 | 6 해요체, 1 한자어 풀기 |
| RANGE.나이아신아마이드.2 | RCT로 효과가 확인된 농도 | 임상시험에서 효과를 본 농도 | 4 RCT 용어 풀기 |
| RANGE.아스코빅애씨드.2 | 이 범위에서 흡수가 늘어남 | 유지 | 괄호 안 짧은 설명(명사형 허용) |
| RANGE.레티놀.2 | 0.025%부터 효과, 0.25%를 넘으면 더 늘지 않음 | 유지 | 숫자·사실 그대로, 괄호 안 설명 |
| EV.yes | 근거 있음 | 유지 | 등급 라벨 |
| EV.weak | 근거 약함 | 유지 | 등급 라벨 |
| EV.none | 근거 없음 | 유지 | 등급 라벨 |
| EV.refuted | 반증됨 | 유지 | 화면 설명(HowSheet)이 같은 낱말을 써서 유지. 쉬운 말(「아니라고 밝혀짐」)로 바꾸려면 화면 코드와 같이 바꿔야 함 |
| EV.form | 제형에 따라 다름 | 유지 | 등급 라벨 |
| COMBO.0.act | 다른 날 번갈아 쓰세요 | 다른 날 번갈아 써요 | 12 강요 줄이기, 행동 문장 끝을 해요로 통일 |
| COMBO.0.type | 자극 증가 | 유지 | 꼬리표 |
| COMBO.0.claim | 레티놀과 AHA를 같은 날 쓰면 자극이 쌓인다 | 유지 | 화면이 「…」는 말로 인용하는 속설 원문이라 유지 |
| COMBO.0.say | 둘을 따로 비교한 연구는 없어요. 둘 다 각질을 건드려서 자극이 쌓일 거라는 추론이라, 처음엔 다른 날 저녁에 나눠 써요. | 같은 날 쓴 경우와 비교한 연구는 없어요. 둘 다 각질을 건드려서 자극이 쌓일 거라는 추론이에요. 처음엔 다른 날 저녁에 나눠 써 보세요. | 1 「따로 비교」가 무엇과 비교인지 모호, 2 긴 문장 나누기 |
| COMBO.1.act | 다른 시간에 바르세요 | 다른 시간에 발라요 | 12 강요 줄이기, 해요로 통일 |
| COMBO.1.type | 효과 감소 | 유지 | 꼬리표 |
| COMBO.1.claim | BPO와 레티노이드를 같이 바르면 레티노이드가 분해된다 | 유지 | 속설 원문 인용 |
| COMBO.1.say | 처방 트레티노인 시판 젤은 BPO·빛과 섞으면 2시간에 절반 넘게 분해됐어요(시험관). 분해되지 않는 제형도 있고, 시판 레티놀로 본 연구는 없어요. | 처방약 트레티노인 젤은 BPO와 섞어 빛을 쬐면 2시간 만에 절반 넘게 분해됐어요(시험관 실험). 분해되지 않는 제형도 있고, 화장품 레티놀로 시험한 연구는 없어요. | 1 소리 내어 읽기 어색(시판 젤, 빛과 섞으면), 9 명사 나열 풀기. 숫자 그대로 |
| COMBO.2.act | 같이 써도 돼요 | 유지 | 해요체, 짧음 |
| COMBO.2.type | 자극 | 자극 증가 | 5 같은 걱정은 같은 꼬리표로(COMBO[0]) |
| COMBO.2.claim | 비타민C와 레티놀은 같이 쓰면 안 된다 | 유지 | 속설 원문 인용 |
| COMBO.2.say | 같이 쓰면 안 된다는 연구는 못 찾았어요. 같이 쓴 시험은 업체가 한 44명 연구 하나뿐이에요. 따가우면 아침 비타민C, 저녁 레티놀로 나눠요. | 같이 쓰면 안 된다는 연구는 못 찾았어요. 같이 써 본 시험은 업체가 44명에게 한 연구 하나뿐이에요. 따가우면 아침엔 비타민C, 저녁엔 레티놀로 나눠 써요. | 1 「업체가 한 44명 연구」 어순 어색, 조사 보충 |
| COMBO.3.act | 같이 써도 돼요 | 유지 | 해요체, 짧음 |
| COMBO.3.type | 효과 감소 | 유지 | 꼬리표 |
| COMBO.3.claim | 비타민C와 나이아신아마이드는 서로 효과를 없앤다 | 유지 | 속설 원문 인용 |
| COMBO.3.say | 사람 피부에서 효과가 떨어진다는 연구는 못 찾았어요. 문제없다고 보인 연구도 없어서 ‘근거 없음’으로 표시해요. | 사람 피부에서 효과가 떨어진다는 연구는 못 찾았어요. 문제없다는 연구도 없어서 근거 없음으로 표시했어요. | 10 따옴표 빼기, 1 「보인 연구」 어색 |
| SOLO.0.act | 저녁에 바르고, 다음 날 아침 선크림 | 저녁에 바르고, 다음 날 아침엔 선크림을 발라요 | 2 명사로 끊긴 행동 문장을 끝맺기, 해요 통일 |
| SOLO.0.type | 햇빛 민감 | 유지 | 꼬리표 |
| SOLO.0.claim | AHA를 쓰면 햇빛에 약해진다 | 유지 | 속설 원문 인용 |
| SOLO.0.say | 10% 글리콜산을 4주 바른 이중맹검 시험(29명)에서 자외선 민감도가 올랐고, 끊고 1주 뒤 돌아왔어요. | 유지 | 결론·숫자가 한 문장에 분명. 이중맹검은 연구 설계 사실이라 유지 |
| SOLO.1.act | 저녁에 바르세요 | 저녁에 발라요 | 12 강요 줄이기, 해요 통일 |
| SOLO.1.type | 햇빛 | 햇빛 민감 | 5 같은 걱정은 같은 꼬리표로(SOLO[0]) |
| SOLO.1.claim | 레티놀을 바르고 햇빛을 보면 피부가 탄다 | 유지 | 속설 원문 인용 |
| SOLO.1.say | 바른 피부가 햇빛에 더 탄다는 주장은 처방 레티노이드 대조 임상 4건에서 확인되지 않았어요. 다만 성분이 빛에 분해되는 건 시험관에서 확인돼서, 효과를 지키려고 저녁에 발라요. | 바른 피부가 햇빛에 더 탄다는 건 처방 레티노이드 임상시험 4건에서 확인되지 않았어요. 다만 성분은 빛에 분해돼서(시험관 실험), 효과를 지키려면 저녁에 바르는 게 좋아요. | 9 「대조 임상」 명사 나열, 1 소리 내어 읽기 |
| CONCERN.acne.t | 여드름·트러블 | 유지 | 칩 이름 |
| CONCERN.acne.q | 어떤 쪽에 가까워요? | 유지 | 해요체 질문, 짧음 |
| CONCERN.acne.ref.0 | 좁쌀·블랙헤드 | 유지 | 저장되는 값(REFKW 키·profiles)이라 못 바꿈 |
| CONCERN.acne.ref.1 | 빨갛게 올라옴 | 유지 | 저장되는 값 |
| CONCERN.acne.ref.2 | 고름이 잡힘 | 유지 | 저장되는 값 |
| CONCERN.acne.ref.3 | 턱·입가에 반복 | 유지 | 저장되는 값 |
| CONCERN.dry.t | 건조 | 유지 | 칩 이름 |
| CONCERN.dry.q | 번들거리기도 하나요? | 유지 | 해요체 질문 |
| CONCERN.dry.ref.0 | 겉도 속도 건조 | 유지 | 저장되는 값 |
| CONCERN.dry.ref.1 | 겉은 번들, 속은 당김 | 유지 | 저장되는 값 |
| CONCERN.sens.t | 민감·자극 | 유지 | 칩 이름 |
| CONCERN.sens.q | 언제 그래요? | 유지 | 해요체 질문 |
| CONCERN.sens.ref.0 | 자주 따가움 | 유지 | 저장되는 값 |
| CONCERN.sens.ref.1 | 새 제품 쓸 때만 | 유지 | 저장되는 값 |
| CONCERN.tone.t | 자국·톤 | 유지 | 칩 이름 |
| CONCERN.tone.q | 어떤 쪽이에요? | 유지 | 해요체 질문 |
| CONCERN.tone.ref.0 | 갈색 자국 | 유지 | 저장되는 값 |
| CONCERN.tone.ref.1 | 붉은 자국 | 유지 | 저장되는 값 |
| CONCERN.tone.ref.2 | 전체적으로 칙칙함 | 유지 | 저장되는 값 |
| CONCERN.oil.t | 유분·번들거림 | 유지 | 칩 이름 |
| CONCERN.red.t | 붉은기 | 유지 | 칩 이름. 용어 통일 기준어 |
| CONCERN.pore.t | 모공 | 유지 | 칩 이름 |
| CONCERN.wrinkle.t | 주름 | 유지 | 칩 이름 |
| AVOID.0.1 | 향이 들어간 건 피하고 싶어요 | 유지 | 사용자 말투 선택지, 자연스러움 |
| AVOID.1.1 | 트러블이 덜 나게 고르고 싶어요 | 유지 | 사용자 말투 선택지 |
| AVOID.2.1 | 바르면 건조해지는 알코올은 싫어요 | 유지 | 사용자 말투 선택지 |
| AVOID.3.1 | 파우더류가 답답해요 | 유지 | 사용자 말투 선택지 |
| TOPIC.pdrn.alias | 소듐디엔에이 · Polydeoxyribonucleotide | 유지 | 성분명 표기 |
| TOPIC.pdrn.line | 연어 정자에서 뽑은 DNA 조각이에요. 요즘 ‘연어 주사’, ‘PDRN 세럼’으로 많이 보여요. | 연어 정자에서 뽑은 DNA 조각이에요. 요즘 연어 주사, PDRN 세럼으로 많이 알려졌어요. | 10 따옴표 빼기 |
| TOPIC.pdrn.home.1 | 바르면 근거 거의 없음 | 유지 | 카드 꼬리표 |
| TOPIC.pdrn.q | 연어 주사 그 성분, 바르면? | 유지 | 사용자 질문 말투 카드 |
| TOPIC.pdrn.rows.0.0 | 주사 · 상처 회복 | 유지 | 표 항목 |
| TOPIC.pdrn.rows.0.2 | 완전 회복 37.3% vs 위약 18.9% | 완전 회복 37.3%, 위약은 18.9% | 4 vs 기호를 말로 |
| TOPIC.pdrn.rows.0.3 | RCT 216명 | 유지 | 출처 표기 |
| TOPIC.pdrn.rows.1.0 | 주사 · 주름·탄력 | 유지 | 표 항목 |
| TOPIC.pdrn.rows.1.2 | 연구 9개·219명, 질이 낮음 | 연구 9개(219명), 연구의 질이 낮음 | 1 가운뎃점 숫자 나열 풀기 |
| TOPIC.pdrn.rows.1.3 | Lampridou 2024 | 유지 | 출처 |
| TOPIC.pdrn.rows.2.0 | 바르는 제품 | 유지 | 표 항목 |
| TOPIC.pdrn.rows.2.2 | 분자가 커서 피부로 잘 못 들어감. 바르는 제품 효과를 직접 본 좋은 연구를 찾지 못함 | 분자가 커서 피부에 잘 스며들지 못함. 바르는 제품으로 효과를 본 좋은 연구는 못 찾음 | 9 「바르는 제품 효과」 명사 나열 풀기 |
| TOPIC.pdrn.rows.2.3 | 500 달톤 규칙 | 유지 | 출처 |
| TOPIC.pdrn.sum | PDRN 세럼은 효과보다 마케팅 비중이 커요. | 바르는 PDRN 세럼은 근거보다 광고가 앞서 있어요. | 9 「마케팅 비중」 한자어 명사, 표의 결론(바르면 근거 거의 없음)과 맞춤 |
| TOPIC.nia.alias | 비타민 B3 · Niacinamide | 유지 | 성분명 표기 |
| TOPIC.nia.line | 피지와 붉은기를 줄이는 데 근거가 있는 성분이에요. | 유지 | 결론 한 문장 |
| TOPIC.nia.home.1 | 근거 있음 | 유지 | 등급 |
| TOPIC.nia.q | 피지·붉은기에 진짜? | 유지 | 질문 카드 |
| TOPIC.nia.rows.0.0 | 피지 조절 | 피지 줄이기 | 9 한자어 명사 → 동사형(성분 설명과 같은 말) |
| TOPIC.nia.rows.0.2 | 2-5%에서 임상으로 확인 | 2-5%에서 임상시험으로 확인 | 5 같은 대상은 같은 낱말(임상시험) |
| TOPIC.nia.rows.0.3 | 임상 연구 | 유지 | 출처 표기 |
| TOPIC.nia.rows.1.0 | 붉은기 개선 | 붉은기 줄이기 | 9 한자어 명사 → 동사형 |
| TOPIC.nia.rows.1.2 | 2-5%에서 임상으로 확인 | 2-5%에서 임상시험으로 확인 | 5 같은 낱말 |
| TOPIC.nia.rows.1.3 | 임상 연구 | 유지 | 출처 표기 |
| TOPIC.nia.rows.2.0 | 고농도(10% 이상) | 유지 | 표 항목 |
| TOPIC.nia.rows.2.2 | 농도를 높일수록 더 좋다는 근거는 없어요 | 유지 | 앞서 고친 문장 |
| TOPIC.nia.rows.2.3 | 비교 연구 없음 | 유지 | 출처 칸 |
| TOPIC.nia.sum | 효과가 있는 성분이에요. 아래에서 함량이 확인된 제품을 ml당 가격으로 비교해요. | 아래에서 함량이 확인된 제품만 ml당 가격으로 비교해요. | 3 Remove empty sentences: 첫 문장이 line·등급과 같은 말 |
| TOPIC.vc.alias | 아스코빅애씨드 · L-Ascorbic acid | 유지 | 성분명 표기 |
| TOPIC.vc.line | 칙칙함과 자외선 색소 예방에 근거가 있는 성분이에요. 순수형과 유도체는 따로 봐야 해요. | 칙칙함과 자외선 색소를 막는 데 근거가 있는 성분이에요. 순수형과 유도체는 효과가 달라요. | 9 「자외선 색소 예방」 명사 나열 풀기, 3 sum 과 같은 말(따로 봐야) 겹침 줄이기 |
| TOPIC.vc.home.1 | 근거 있음 | 유지 | 등급 |
| TOPIC.vc.q | 순수형이랑 유도체 뭐가 달라? | 유지 | 질문 카드 |
| TOPIC.vc.rows.0.0 | 순수 비타민C 흡수 | 유지 | 표 항목 |
| TOPIC.vc.rows.0.2 | pH 3.5 미만에서 피부에 들어가고 20%까지 흡수가 늘어요(돼지 피부) | 유지 | 숫자·조건 그대로, 읽힘 |
| TOPIC.vc.rows.0.3 | Pinnell 2001 | 유지 | 출처 |
| TOPIC.vc.rows.1.0 | 유도체 | 유지 | 표 항목 |
| TOPIC.vc.rows.1.2 | 유도체 3종은 피부의 비타민C를 못 올렸어요. 사람 시험 1건은 5% 유도체와 순수형이 비슷했어요 | 유도체 3종은 피부 속 비타민C를 늘리지 못했어요. 사람 대상 시험 1건에서는 5% 유도체와 순수형이 비슷했어요 | 1 「못 올렸어요」, 「시험 1건은」 조사 어색 |
| TOPIC.vc.rows.1.3 | Pinnell 2001 외 | 유지 | 출처 |
| TOPIC.vc.rows.2.0 | 자외선 색소 예방 | 자외선 색소 막기 | 9 한자어 명사 줄이기(line 과 같은 말) |
| TOPIC.vc.rows.2.2 | 31개 RCT 메타분석, 10%에서 강했어요. 이미 생긴 색소를 지우는 근거는 아니에요 | 임상시험 31건을 묶은 메타분석에서 10%일 때 효과가 컸어요. 이미 생긴 색소를 지운다는 근거는 아니에요 | 4 RCT 풀기, 1 「강했어요」 주어 빠짐 |
| TOPIC.vc.rows.2.3 | 메타분석 31 RCT | 유지 | 출처 표기 |
| TOPIC.vc.sum | 순수형과 유도체는 같은 함량이어도 효과가 달라서 따로 비교해요. | 유지 | 비교 방식을 말하는 한 문장 |
| TOPIC.ret.alias | 비타민 A · Retinol | 유지 | 성분명 표기 |
| TOPIC.ret.line | 주름과 자국에 근거가 있는 성분이에요. 형태마다 효과가 나는 농도가 수십 배 달라요. | 유지 | 결론+핵심 사실 두 문장 |
| TOPIC.ret.home.1 | 근거 있음 | 유지 | 등급 |
| TOPIC.ret.q | 0.2%랑 1% 뭐가 나아? | 유지 | 질문 카드 |
| TOPIC.ret.rows.0.0 | 형태별 효과 농도 | 유지 | 표 항목(짧은 제목) |
| TOPIC.ret.rows.0.2 | 효과가 나는 농도가 레티날 0.01%, 레티놀 0.025%, 레티닐팔미테이트 0.6%(사람 피부) | 유지 | 숫자 나열이 핵심 |
| TOPIC.ret.rows.0.3 | Duell 1997 | 유지 | 출처 |
| TOPIC.ret.rows.1.0 | 더 높은 농도 | 유지 | 표 항목 |
| TOPIC.ret.rows.1.2 | 레티놀 0.25%를 넘으면 효과가 비례해서 늘지 않았어요 | 유지 | 읽힘 |
| TOPIC.ret.rows.1.3 | Duell 1997 | 유지 | 출처 |
| TOPIC.ret.rows.2.0 | 보관 | 유지 | 표 항목 |
| TOPIC.ret.rows.2.2 | 시판 12종이 6개월에 0-80% 분해됐고, 빛이 열보다 영향이 컸어요 | 시판 제품 12종이 6개월 동안 0-80% 분해됐고, 열보다 빛의 영향이 컸어요 | 1 「시판 12종」 주어 보충, 어순 |
| TOPIC.ret.rows.2.3 | Temova 2021 | 유지 | 출처 |
| TOPIC.ret.sum | 형태가 같은 것끼리만 ml당 가격을 비교해요. | 유지 | 비교 방식 한 문장 |
| ING.향료.0 | 여러 향 원료를 한 이름으로 묶어 적은 것이라, 속에 무엇이 들었는지 안 보여요. | 여러 향 원료를 한 이름으로 묶어 적은 거라, 무엇이 들었는지 알 수 없어요. | 1 「속에 … 안 보여요」 비유 → 일반 어휘, 형식명사 줄이기 |
| ING.리모넨.0 | 향을 내는 성분이에요. 알레르기 유발 착향제 25종이라 일정 농도를 넘으면 이름을 따로 적어야 해요. | 향을 내는 성분이에요. 알레르기를 일으킬 수 있는 착향제 25종 중 하나라, 일정 농도를 넘으면 이름을 따로 적어야 해요. | 9 「알레르기 유발 착향제」 명사 나열 풀기 |
| ING.리날룰.0 | 향을 내는 성분이에요. 알레르기 유발 착향제 25종 중 하나예요. | 향을 내는 성분이에요. 알레르기를 일으킬 수 있는 착향제 25종 중 하나예요. | 9 명사 나열 풀기, 5 같은 말로 |
| ING.시트로넬올.0 | 장미 계열 향 성분이에요. 알레르기 유발 착향제 25종 중 하나예요. | 장미 계열 향 성분이에요. 알레르기를 일으킬 수 있는 착향제 25종 중 하나예요. | 9·5 |
| ING.제라니올.0 | 꽃 향 성분이에요. 알레르기 유발 착향제 25종 중 하나예요. | 꽃 향 성분이에요. 알레르기를 일으킬 수 있는 착향제 25종 중 하나예요. | 9·5 |
| ING.라놀린.0 | 양털 기름에서 얻는 보습 성분이에요. 면포 유발 목록에 있지만, 완제품에서도 여드름을 만든다는 근거는 약해요. | 양털 기름에서 얻는 보습 성분이에요. 모공 막는 성분 목록에 있지만, 화장품에 든 양으로 여드름이 난다는 근거는 약해요. | 4 면포·완제품 용어 풀기, 5 규칙 이름과 같은 말 |
| ING.이소프로필미리스테이트.0 | 발림성을 좋게 하는 오일 성분이에요. 면포 유발 목록에 있지만 근거는 약해요. | 잘 발리게 하는 오일 성분이에요. 모공 막는 성분 목록에 있지만 근거는 약해요. | 4 발림성·면포 용어 풀기, 5 |
| ING.변성알코올.0 | 빨리 마르고 산뜻하게 하려고 넣는 알코올이에요. | 유지 | 쉬운 말, 한 문장 |
| ING.나이아신아마이드.0 | 비타민 B3예요. 2-5%에서 피지 조절과 붉은기 개선이 임상으로 확인됐어요. | 비타민 B3예요. 2-5%에서 피지와 붉은기를 줄인다는 게 임상시험으로 확인됐어요. | 9 「피지 조절과 붉은기 개선」 명사 나열 풀기 |
| ING.판테놀.0 | 보습 목적으로 넣는 성분이에요(프로비타민 B5). | 보습하려고 넣는 성분이에요(프로비타민 B5). | 9 「~ 목적으로」 한자어 |
| ING.알란토인.0 | 피부 컨디셔닝 목적으로 넣는 성분이에요. | 피부를 매끄럽게 가꾸려고 넣는 성분이에요(피부 컨디셔닝제). | 4 컨디셔닝 업계 용어 풀고 원어는 괄호 |
| ING.세라마이드엔피.0 | 피부 장벽을 이루는 지질 성분이에요. | 유지 | 짧고 정확(장벽·지질은 성분 설명에 필요) |
| ING.병풀추출물.0 | 진정 목적으로 넣는 식물 추출물이에요. | 진정하려고 넣는 식물 추출물이에요. | 9 「~ 목적으로」 |
| ING.징크옥사이드.0 | 빛을 반사하고 흡수하는 무기 자외선 차단 성분이에요. | 빛을 반사하고 흡수해 자외선을 막는 성분이에요(무기 자외선 차단제). | 9 「무기 자외선 차단 성분」 명사 4개 나열 풀기 |
| ING.에칠헥실메톡시신나메이트.0 | 유기 자외선 차단 성분이에요. 넣을 수 있는 양에 한도가 있어요. | 자외선을 흡수해 막는 성분이에요(유기 자외선 차단제). 넣을 수 있는 양에 한도가 있어요. | 9 명사 나열 풀기, 징크옥사이드와 같은 꼴 |
| ING.호모살레이트.0 | 유기 자외선 차단 성분이에요. 넣을 수 있는 양에 한도가 있어요. | 자외선을 흡수해 막는 성분이에요(유기 자외선 차단제). 넣을 수 있는 양에 한도가 있어요. | 9·5 |
| ING.소듐디엔에이.0 | PDRN의 성분명이에요. 연어 정자에서 뽑은 DNA 조각이에요. | 전성분에 PDRN을 적을 때 쓰는 이름이에요. 연어 정자에서 뽑은 DNA 조각이에요. | 1 「성분명」이 무엇의 이름인지 풀기 |
| ING.하이드로콜로이드.0 | 진물을 빨아들이고 상처를 촉촉하게 덮는 재질이에요. 촉촉하게 덮으면 딱지 밑보다 새살이 빨리 덮여요. | 진물을 빨아들이고 상처를 촉촉하게 덮는 재질이에요. 딱지가 앉을 때보다 새살이 빨리 차올라요. | 2 같은 말(촉촉하게 덮) 반복 빼기 |
| ING.벤조일퍼옥사이드.0 | 여드름균을 줄이는 성분(BPO)이에요. 2.5%면 충분하고 5·10%는 자극만 세요. 수건·옷을 탈색시켜요. | 여드름균을 줄이는 성분(BPO)이에요. 2.5%면 충분하고, 5%나 10%는 효과는 같고 자극만 세요. 수건이나 옷에 묻으면 색이 빠져요. | 1 「5·10%」 가운뎃점 숫자, 8 사동 「탈색시켜요」, 처치 화면과 같은 사실(효과 같음)로 |
| ING.센텔라아시아티카정량추출물.0 | 병풀(센텔라) 성분이에요. 흉터와 붉은 자국 개선 연구가 있어요. | 병풀(센텔라) 성분이에요. 흉터와 붉은 자국이 나아졌다는 연구가 있어요. | 9 「개선 연구」 명사 나열 |
| ING.히드로코르티손.0 | 스테로이드 성분이에요. 스테로이드는 여드름을 일으키는 인과관계가 확실한 약물이라 여드름에는 쓰면 안 돼요. | 스테로이드 성분이에요. 스테로이드가 여드름을 일으킨다는 건 확실히 밝혀져 있어서, 여드름에는 쓰면 안 돼요. | 1 「인과관계가 확실한 약물」 문어체. 안전 안내라 「쓰면 안 돼요」 유지(12 예외) |
| ING.네오마이신.0 | 항생제 성분이에요. 감염이 있을 때만 의미가 있어요. | 항생제 성분이에요. 감염됐을 때만 효과가 있어요. | 1 「의미가 있어요」 모호 |
| ING.퓨시드산.0 | 항생제(후시딘) 성분이에요. 국내 황색포도알균 내성률이 44%라, 감염 징후가 있을 때만 짧게 써요. | 항생제(후시딘) 성분이에요. 국내 황색포도알균의 44%가 이 약에 내성이 있어서, 감염 징후가 있을 때만 짧게 써요. | 9 「국내 황색포도알균 내성률」 명사 나열 풀기. 숫자 그대로 |
| CARE.white.t | 하얀 좁쌀 · 블랙헤드 | 유지 | 상태 이름(되묻기 선택지 라벨) |
| CARE.white.d | 염증 없이 모공만 막힌 상태 | 유지 | 상태 부제. 명사 종결이지만 상태를 고르는 칩 설명이라 허용 |
| CARE.white.steps.0.0 | 짜지 않기 | 유지 | 할 일 제목(~하기) |
| CARE.white.steps.0.1 | 짜면 모공 벽이 터져 더 커지고 오래가요 | 유지 | 이유 한 문장 |
| CARE.white.steps.1.0 | 바르는 약으로 시간 두고 보기 | 유지 | 할 일 제목 |
| CARE.white.steps.1.1 | 몇 주 단위로 봐요 | 효과는 몇 주에 걸쳐 나타나요 | 1 「단위로 봐요」 모호, 제목 반복 |
| CARE.white.steps.2.0 | 많으면 피부과 압출 | 많으면 피부과에서 압출하기 | 2 명사로 끊김, 다른 제목과 같은 ~하기 꼴 |
| CARE.white.steps.2.1 | 전용 도구로 주변을 안 다치게 빼요 | 유지 | 읽힘 |
| CARE.white.dont | 바늘로 터뜨리기, 손으로 짜기 | 유지 | 하지 말 것 목록 |
| CARE.white.asks.0.0 | 아다팔렌 | 유지 | 성분명 |
| CARE.white.asks.0.1 | 좁쌀 유지 관리에 근거가 높은 성분이에요. 처방이 필요해요(전문의약품). | 좁쌀이 다시 생기지 않게 관리하는 데 근거가 탄탄한 성분이에요. 처방이 필요한 전문의약품이에요. | 9 「좁쌀 유지 관리」 명사 나열, 「근거가 높은」 → 화면 다른 곳과 같은 「탄탄한」 |
| CARE.white.asks.0.2 | AAD 2024 | 유지 | 출처 |
| CARE.red.t | 빨갛게 올라옴 (고름 없음) | 유지 | 상태 이름 |
| CARE.red.d | 붓고 빨갛지만 노란 머리는 없음 | 유지 | 상태 부제 |
| CARE.red.steps.0.0 | 건드리지 않기 | 유지 | 할 일 제목 |
| CARE.red.steps.0.1 | 만질수록 염증이 퍼져요 | 유지 | 이유 |
| CARE.red.steps.1.0 | BPO 2.5% 스팟으로 바르기 | BPO 2.5%를 그 자리에만 바르기 | 4 「스팟」 외래어 풀기 |
| CARE.red.steps.1.1 | 그 자리에만 얇게. 5·10%는 효과 같고 자극만 세요 | 얇게 발라요. 5%나 10%는 효과는 같고 자극만 세요 | 2 제목과 겹침(그 자리에만), 1 가운뎃점 숫자 |
| CARE.red.steps.2.0 | 낮에 선크림 | 낮에 선크림 바르기 | 2 명사로 끊김 |
| CARE.red.steps.2.1 | 자국 색이 진해지는 걸 막아요 | 유지 | 이유 |
| CARE.red.dont | 짜기, 스크럽 | 유지 | 목록 |
| CARE.red.asks.0.0 | 벤조일퍼옥사이드(BPO) 2.5% | 유지 | 성분명 |
| CARE.red.asks.0.1 | 약국에서 ‘BPO 2.5% 겔’을 찾아보세요. 일반의약품이에요. | 처방 없이 사는 일반의약품이에요. 약국에서 BPO 2.5% 겔을 찾으면 돼요. | 10 따옴표 빼기, 4 일반의약품 뜻 풀기 |
| CARE.red.asks.0.2 | AAD 2024 | 유지 | 출처 |
| CARE.pus.t | 고름이 올라옴 | 유지 | 상태 이름 |
| CARE.pus.d | 노란 머리가 표면에 보임 | 유지 | 상태 부제 |
| CARE.pus.steps.0.0 | 짜지 않기 | 유지 | 제목 |
| CARE.pus.steps.0.1 | 그냥 두면 7-10일, 짜면 2-3주 이상 가요 | 유지 | 숫자 비교 한 문장 |
| CARE.pus.steps.1.0 | 하이드로콜로이드 패치 붙이기 | 유지 | 제목 |
| CARE.pus.steps.1.1 | 고름을 빨아들이고 손이 안 가게 막아 줘요 | 유지 | 이유 |
| CARE.pus.steps.2.0 | 패치가 하얗게 부풀면 갈기 | 패치가 하얗게 부풀면 새로 갈기 | 1 무엇으로 가는지 보충 |
| CARE.pus.steps.2.1 | 하루 한두 번 | 보통 하루 한두 번 갈아요 | 2 명사로 끊김 |
| CARE.pus.dont | 바늘로 터뜨리기(소독해도 모공 벽 파열은 똑같아요) | 바늘로 터뜨리기(소독해도 모공 벽이 터지는 건 같아요) | 9 「모공 벽 파열」 명사 나열 |
| CARE.deep.t | 깊고 단단하고 아픔 | 유지 | 상태 이름 |
| CARE.deep.d | 만지면 아픈 덩어리, 머리가 안 보임 | 유지 | 상태 부제 |
| CARE.deep.steps.0.0 | 절대 건드리지 않기 | 건드리지 않기 | 12 겁주기(절대) 빼기 |
| CARE.deep.steps.0.1 | 짜도 안 나오고 흉터만 남아요 | 유지 | 이유 |
| CARE.deep.steps.1.0 | 피부과 가기 | 유지 | 제목 |
| CARE.deep.steps.1.1 | 병변 안에 스테로이드를 소량 주사하면 1주 만에 많이 가라앉아요 | 여드름 안에 스테로이드를 조금 주사하면 1주 만에 많이 가라앉아요 | 4 「병변」 의학 용어 풀기 |
| CARE.deep.dont | 짜기, 바늘, 뜨거운 찜질로 억지로 올리기 | 유지 | 목록 |
| CARE.deep.doctor | 이 상태는 집에서 처치하는 단계가 아니에요. 피부과에서 ‘병변 내 주사’를 요청해 보세요. 1주 만에 70%의 환자가 66% 호전됐다는 연구가 있어요 [JAMA Dermatol]. | 집에서 처치하기 어려운 상태예요. 피부과에서 여드름 안에 놓는 주사(병변 내 주사)를 물어보세요. 1주 만에 환자 70%가 66% 나아졌다는 연구가 있어요(JAMA Dermatol). | 10 따옴표 빼기, 4 병변 풀고 원어 괄호, 11 부정문 → 상태 설명. 숫자 그대로 |
| CARE.popped.t | 이미 짰음 | 유지 | 상태 이름 |
| CARE.popped.d | 짠 자리가 열려 있음 | 유지 | 상태 부제 |
| CARE.popped.steps.0.0 | 더 건드리지 않기 | 유지 | 제목 |
| CARE.popped.steps.0.1 | 남은 것도 짜지 마세요 | 남은 것도 그대로 둬요 | 12 「~마세요」 연속 줄이기 |
| CARE.popped.steps.1.0 | 미지근한 물로 씻고 눌러서 물기 제거 | 미지근한 물로 씻고 눌러서 물기 닦기 | 2·9 「물기 제거」 한자어 명사 → ~하기 |
| CARE.popped.steps.1.1 | 문지르지 않기 | 문지르지 말고 톡톡 눌러요 | 2 제목 꼴이 설명 자리에 옴 |
| CARE.popped.steps.2.0 | 하이드로콜로이드 패치 붙이기 | 유지 | 제목 |
| CARE.popped.steps.2.1 | 딱지를 만들지 않아야 자국이 덜 남아요. 촉촉하게 덮으면 새살이 2배 빨리 덮여요 | 딱지가 앉지 않아야 자국이 덜 남아요. 촉촉하게 덮으면 새살이 2배 빨리 차올라요 | 8 「딱지를 만들지」 → 자연스러운 피동, 「덮으면 … 덮여요」 반복 |
| CARE.popped.steps.3.0 | 그 자리만 레티놀·아젤라산 며칠 쉬기 | 그 자리엔 며칠 레티놀·아젤라익산 쉬기 | 5 같은 성분은 같은 이름(아젤라익산) |
| CARE.popped.steps.3.1 | 열린 상처를 자극하면 자국이 더 남아요 | 유지 | 이유 |
| CARE.popped.steps.4.0 | 낮에 선크림 | 낮에 선크림 바르기 | 2 명사로 끊김 |
| CARE.popped.steps.4.1 | 자국 색이 진해지는 최대 원인이 햇빛이에요 | 자국 색을 가장 진하게 만드는 게 햇빛이에요 | 9 「최대 원인」 한자어 |
| CARE.popped.dont | 복합 마데카솔처럼 스테로이드가 든 연고(여드름 유발), 예방 삼아 항생제 연고 | 복합 마데카솔처럼 스테로이드가 든 연고(여드름을 일으켜요), 감염도 없는데 미리 바르는 항생제 연고 | 9 「여드름 유발」, 1 「예방 삼아」 뜻 풀기 |
| CARE.popped.asks.0.0 | 센텔라 단일 연고 | 유지 | 제품 종류 이름 |
| CARE.popped.asks.0.1 | 아물고 난 뒤 붉은 자국에. ‘복합’이 붙은 건 스테로이드가 들어 있으니 이름을 끝까지 확인하세요. | 아문 뒤 남은 붉은 자국에 발라요. 이름에 복합이 붙은 건 스테로이드가 들어 있으니 끝까지 확인해 보세요. | 2 명사로 끊김, 10 따옴표, 12 강요 완화 |
| CARE.popped.asks.0.2 | RCT 280명 | 유지 | 출처 |
| CARE.popped.asks.1.0 | 퓨시드산(후시딘) | 유지 | 성분명 |
| CARE.popped.asks.1.1 | 번지는 붉기·붓기·욱신거림·노란 진물 같은 감염 징후가 있을 때만 1주 이내로. | 붉은기가 번지거나, 붓고 욱신거리거나, 노란 진물이 나면(감염 징후) 그때만 1주 안으로 써요. | 1 가운뎃점 명사 4개 나열, 2 끝맺기, 5 붉기 → 붉은기 통일 |
| CARE.popped.asks.1.2 | Baek 2016 | 유지 | 출처 |
| supabase/functions/_shared/core/amount.ts | "이 함량 연구 없음" | "이 함량으로 한 연구 없음" | 5 화면(parts.tsx)과 같은 말 |
| supabase/functions/_shared/core/routine.ts | "마지막 단계 · 매일" | "마지막 단계, 매일" | 1 가운뎃점 |
| supabase/functions/_shared/core/routine.ts | "아침에 (예시 기준)" | "아침에" | 3 만든 사람 사정(예시 기준) 빼기 |
| supabase/functions/_shared/core/care_drugs.ts | 약국에서 ‘여드름 패치’를 찾아보세요. | 약국에서 여드름 패치를 찾아보세요. | 10 따옴표 |
| supabase/functions/_shared/data/claims.ts | "미백·주름 등 기능성 심사필 제품이에요", "상품고시정보에 「기능성 화장품 심사(또는 보고)를 필함」. 어떤 효능으로 받았는지는 상품 정보에 없어요" | "기능성 화장품 심사를 받은 제품이에요", "상품 정보에 기능성 화장품 심사(또는 보고)를 마쳤다고 적혀 있어요. 미백인지 주름인지는 나와 있지 않아요" | 4 심사필 용어, 10 괄호 인용 |
| supabase/functions/_shared/data/claims.ts | "기능성 심사필이 아닌데 미백을 내세워요", "기능성화장품이 아닌 화장품을 기능성화장품으로 잘못 알게 할 수 있는 광고는 금지돼요" | "기능성 화장품이 아닌데 미백을 내세워요", "기능성 화장품이 아닌데 그렇게 보이게 하는 광고는 법으로 금지돼 있어요" | 4 심사필, 1 법조문 문어체 풀기 |
| supabase/functions/_shared/data/claims.ts | "기능성 심사필 제품이에요", "어떤 효능(주름 등)으로 받았는지는 상품 정보에 없어요" | "기능성 화장품 심사를 받은 제품이에요", "주름 개선으로 받았는지는 상품 정보에 나와 있지 않아요" | 4 심사필 |
| supabase/functions/_shared/data/claims.ts | "기능성 심사필이 아닌데 주름 개선을 내세워요", "기능성화장품으로 잘못 알게 할 수 있는 광고는 금지돼요" | "기능성 화장품이 아닌데 주름 개선을 내세워요", "기능성 화장품이 아닌데 그렇게 보이게 하는 광고는 법으로 금지돼 있어요" | 4 심사필, 5 미백과 같은 말 |
| supabase/functions/_shared/data/claims.ts | "「자극 0」을 보장하는 기준은 확인하지 못했어요" | "자극 0을 보장하는 기준은 찾지 못했어요" | 10 괄호 |
| supabase/functions/_shared/data/claims.ts | `${pc}%는 확인했지만, 이 성분(${form})은 근거 함량 범위를 정리하지 않았어요`, "함량이 적절한지 판단할 연구 범위가 없어요. 높다·낮다를 말하지 않아요" | `${pc}%라고 적혀 있지만, 이 성분(${form})은 아직 효과 범위를 정리하지 않았어요`, "그래서 많다 적다를 판단하지 않아요" | 9 「근거 함량 범위」 명사 나열, 3 같은 말 반복 |
| supabase/functions/_shared/data/claims.ts | "제품명·전성분에 함량이 없어요. 「고함량」은 기준이 정해진 표현이 아니에요" | "제품명과 전성분에 함량이 적혀 있지 않아요. 고함량이라는 말에는 정해진 기준이 없어요" | 10 괄호, 1 가운뎃점 |
| supabase/functions/chat/prompts.ts | "이 경우는 화장품으로 해결하기보다 피부과 진료를 먼저 받는 게 좋아요.",   "처방약이 필요하거나, 깊고 아픈 염증·열·붓기처럼 흉터나 감염으로 번질 수 있는 신호라서 의사가 직접 봐야 해요." | "화장품보다 피부과 진료를 먼저 받아 보세요.",   "처방약이 필요하거나, 깊고 아픈 염증, 열, 붓기처럼 흉터나 감염으로 번질 수 있는 신호라서 의사가 직접 보는 게 좋아요." | 2 「이 경우는 … 해결하기보다」 군말, 12 「봐야 해요」 강요 |
| supabase/functions/chat/handler.ts | "지금은 AI 연결 키가 없어 답할 수 없어요" | "지금은 AI 답변을 쓸 수 없어요. 잠시 뒤 다시 물어봐 주세요" | 4 「연결 키」 시스템 용어, 14 해결책 |
| supabase/functions/chat/handler.ts | "사용자 기준을 읽지 못했어요. 잠시 뒤 다시 해 주세요" | "내 기준을 불러오지 못했어요. 잠시 뒤 다시 물어봐 주세요" | 5 화면 용어(내 기준), 14 |
| supabase/functions/chat/lib/auth.ts | "로그인을 확인하지 못했어요. 잠시 뒤 다시 해 주세요" | "로그인을 확인하지 못했어요. 잠시 뒤 다시 보내 주세요" | 5 물어보기 화면의 다른 오류(다시 보내 주세요)와 같은 말 |
| _shared/core/amount.ts | 근거 범위 안 / 함량 모름 / 기능성(…) | 유지 | 라벨, 화면 토글(근거 범위 안만)과 같은 말 |
| _shared/core/routine.ts | 세안 직후 / 토너 다음 / 마지막 보습 / 빛에 분해돼서 저녁에 / 햇빛에 민감해져서 저녁에 / 그 자리에만 얇게 / (요일)만 | 유지 | 루틴 표 「왜」 칸 짧은 이유 |
| _shared/data/claims.ts | 의약품처럼 보이게 하는 표현이에요 / 화장품은 질병을 치료한다고 광고할 수 없어요 | 유지 | 쉬운 말, 결론 먼저 |
| _shared/data/claims.ts | 자극 시험 결과는 그 시험 조건(사람 수·기간)에서만 의미가 있어요. 내 피부 반응은 따로 봐야 해요 | 유지 | 읽힘 |
| _shared/data/claims.ts | amount.above / below / inRange / pureVc / pdrn 제목·본문 | 유지 | 결론 먼저, 숫자 그대로, 해요체 |
| _shared/data/rules.ts | 향료·착향제·에센셜오일 제외 | 유지 | 규칙 이름(목록이 실제로 잡는 것) |
| chat/prompts.ts | ASK_QUESTION 지금 상태가 어떤가요? 가장 가까운 걸 골라 주세요. / ASK_TEXT 상태를 고르면 맞는 처치를 알려 드릴게요. | 유지 | 해요체 질문, 앞서 경어 정리함 |
| chat/graph.ts | 근거를 찾지 못했어요. 질문을 조금 바꿔 다시 물어봐 주세요. | 유지 | 상황+해결책(14) |
| chat/handler.ts | 답을 만드는 중에 문제가 생겼어요. 질문을 조금 바꿔 다시 물어봐 주세요. / 대화가 너무 길어요. 새 대화로 물어봐 주세요 | 유지 | 상황+해결책 |
| chat/handler.ts | POST 만 받아요 / 요청이 너무 커요 / 요청 본문이 JSON 이 아니에요 / messages 배열이 필요해요 / 마지막 글은 user 질문이어야 해요 / messages 모양이 맞지 않아요 | 유지 | 개발자용 API 응답(화면에 안 나감) |
| chat/lib/auth.ts | 로그인이 필요해요 / 서버 설정이 빠졌어요 | 유지 | 짧은 상황 안내 / 개발자용 |
| chat/tools.ts | 데이터를 불러오지 못했어요 | 유지 | 모델에게 가는 도구 결과 |
| prototype.json FORM·ACTN 값 | 순수 비타민C, 유도체, 레티놀 등 | 유지 | 성분 형태·성분 이름(뜻 보존) |
