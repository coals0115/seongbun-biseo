// 바르는 법 기본 지식. 출처 원문 조회일: 2026-12-11
// content 는 url 의 원문이 말하는 것만 담는다. 고칠 때는 원문을 다시 확인한다.

export interface Basic {
  id: string;
  title: string;
  content: string;
  url: string;
  tags: string[];
}

export const BASICS: Basic[] = [
  {
    id: "order",
    title: "바르는 순서",
    content:
      "세안하고 물기를 살살 닦은 뒤, 약이나 치료용 제품을 먼저 발라요. 그다음 보습제나 선크림, 화장 순서예요. 바르는 순서에 따라 제품이 작용하는 정도가 달라져요.",
    url: "https://www.aad.org/public/everyday-care/skin-care-basics/care/apply-skin-care-certain-order",
    tags: ["순서", "바르는법", "세안", "보습", "선크림", "화장", "연고", "처방"],
  },
  {
    id: "sunscreen-position",
    title: "선크림 바르는 위치",
    content:
      "선크림은 다른 기초 제품을 다 바른 뒤, 화장하기 전에 발라요. 밖에 나가기 15분 전에, 옷으로 가려지지 않는 곳까지 발라 주세요.",
    url: "https://www.aad.org/public/everyday-care/skin-care-basics/care/skin-care-in-your-20s",
    tags: ["선크림", "자외선", "순서", "아침", "화장"],
  },
  {
    id: "treatment-with-moisturizer",
    title: "처방 연고와 보습제를 같이 쓸 때",
    content:
      "스테로이드 연고 같은 피부 치료제와 보습제는 20-30분 간격을 두고 발라요. 그래야 치료제가 묽어지거나 필요 없는 곳까지 번지는 것을 막을 수 있어요. 어느 것을 먼저 바를지는 의사에게 물어보세요.",
    url: "https://www.nhs.uk/tests-and-treatments/emollients/",
    tags: ["처방", "연고", "스테로이드", "보습", "순서", "간격"],
  },
  {
    id: "morning-evening",
    title: "아침과 저녁 나누기",
    content:
      "낮에 밖에 나간다면 아침에 선크림을 챙겨요. 비타민 C 는 아침 세안 뒤 선크림 전에, 레티놀 같은 레티노이드는 자기 전에 바르는 방법을 피부과 의사가 권해요.",
    url: "https://www.aad.org/public/everyday-care/skin-care-basics/care/skin-care-in-your-20s",
    tags: ["아침", "저녁", "밤", "선크림", "비타민C", "레티놀", "루틴"],
  },
  {
    id: "minimal-routine",
    title: "단계가 많을 때 남길 것",
    content:
      "기본은 세안, 보습, 자외선 차단 세 가지예요. 제품 수를 줄여도 괜찮아요. 여러 제품을 겹쳐 쓰면 돈이 더 들고, 피부가 자극받거나 접촉피부염이 생길 수도 있어요.",
    url: "https://www.aad.org/public/everyday-care/skin-care-basics/care/skin-care-budget",
    tags: ["단계", "루틴", "필수", "줄이기", "빼기", "많이", "기본", "자극"],
  },
  {
    id: "exfoliation",
    title: "각질 제거 빈도",
    content:
      "각질 제거는 누구에게나 필요한 것은 아니에요. 한다면 횟수는 피부 타입과 방법에 따라 다르고, 센 방법일수록 덜 자주 해요. 레티놀이나 벤조일퍼옥사이드를 쓰는 중이면 더 건조해지거나 트러블이 날 수 있고, 상처나 햇볕에 탄 피부에는 하지 마세요.",
    url: "https://www.aad.org/public/everyday-care/skin-care-secrets/routine/safely-exfoliate-at-home",
    tags: ["각질", "필링", "스크럽", "산", "AHA", "BHA", "빈도", "레티놀"],
  },
  {
    id: "one-at-a-time",
    title: "새 제품은 하나씩",
    content:
      "새 제품은 한 번에 하나씩 들여야 피부에 맞는지 알 수 있어요. 피부가 예민하다면 얼굴 전체에 바르기 전에 조금만 발라 시험해 보세요.",
    url: "https://www.aad.org/news/dermatologist-guide-skincare",
    tags: ["새 제품", "하나씩", "시작", "민감", "테스트"],
  },
  {
    id: "patch-test",
    title: "패치 테스트 하는 법",
    content:
      "팔 안쪽이나 팔꿈치 접히는 곳에 동전만 한 크기로, 평소 쓰는 양만큼 하루 두 번 7-10일 발라 보세요. 씻어내는 제품은 5분 또는 설명서에 적힌 시간만큼 두었다 씻어요. 그동안 붉음, 가려움, 부기가 없으면 써도 돼요.",
    url: "https://www.aad.org/public/everyday-care/skin-care-secrets/prevent-skin-problems/test-skin-care-products",
    tags: ["패치", "테스트", "새 제품", "알레르기", "민감"],
  },
  {
    id: "retinol-start",
    title: "레티놀 시작하기",
    content:
      "가장 순한(낮은 함량) 제품을 이틀에 한 번 밤에 바르는 것으로 시작해 천천히 늘려요. 햇빛에 예민해질 수 있으니 낮에는 자외선 차단을 꼭 해 주세요. 임신 중에는 쓰지 않고, 건조하거나 붉은기·염증이 많은 피부는 피부과에 먼저 물어보세요.",
    url: "https://www.aad.org/public/everyday-care/skin-care-secrets/anti-aging/retinoid-retinol",
    tags: ["레티놀", "레티노이드", "시작", "빈도", "밤", "자극", "임신"],
  },
  {
    id: "stinging-stop",
    title: "따갑거나 화끈거릴 때",
    content:
      "바른 제품이 따갑거나 화끈거리거나 찌릿하면 피부가 자극받는 것이니 사용을 멈추세요. 다만 처방받은 제품은 원래 그럴 수 있는지 의사에게 먼저 물어보고 멈추세요.",
    url: "https://www.aad.org/public/everyday-care/skin-care-secrets/anti-aging/maximize-anti-aging-products",
    tags: ["따가움", "자극", "화끈", "중단", "처방"],
  },
  {
    id: "reaction-care",
    title: "붉어지거나 가려운 반응이 생겼을 때",
    content:
      "제품 때문에 피부 반응이 생기면 되도록 빨리 부드럽게 씻어내고 그 제품은 다시 쓰지 마세요. 필요하면 시원한 찜질이나 바셀린으로 달래요. 반응이 심하고 이렇게 해도 가라앉지 않으면 피부과에 가세요.",
    url: "https://www.aad.org/public/everyday-care/skin-care-secrets/prevent-skin-problems/test-skin-care-products",
    tags: ["붉음", "가려움", "부기", "트러블", "자극", "중단", "알레르기"],
  },
  {
    id: "see-doctor",
    title: "병원에 가야 하는 신호",
    content:
      "피부가 가렵고 갈라지거나 물집이 생기는 증상이 오래가거나, 자꾸 되풀이되거나, 심하면 병원에서 진료를 받으세요. 원인 물질을 찾고 맞는 치료를 안내받을 수 있어요.",
    url: "https://www.nhs.uk/conditions/contact-dermatitis/",
    tags: ["병원", "피부과", "접촉피부염", "물집", "반복", "심함"],
  },
  {
    id: "emergency",
    title: "바로 응급실에 가야 하는 신호",
    content:
      "입술, 입안, 목, 혀가 갑자기 붓거나, 숨쉬기 힘들거나, 목이 조이는 느낌이 들면 바로 119에 연락하세요. 갑자기 심하게 어지럽거나 정신이 흐려지거나 쓰러지는 것도 심한 알레르기 반응의 신호예요.",
    url: "https://www.nhs.uk/conditions/anaphylaxis/",
    tags: ["응급", "붓기", "호흡", "알레르기", "병원", "어지러움"],
  },
  {
    id: "face-washing",
    title: "세안 횟수와 물 온도",
    content:
      "세안은 아침, 저녁 두 번과 땀을 많이 흘린 뒤에 해요. 미지근한 물에 순한 세안제를 손끝으로 바르고, 문지르지 말고 헹군 뒤 수건으로 톡톡 닦아요.",
    url: "https://www.aad.org/public/everyday-care/skin-care-basics/care/face-washing-101",
    tags: ["세안", "클렌징", "횟수", "물 온도", "아침", "저녁", "땀"],
  },
  {
    id: "moisturizer-timing",
    title: "보습제 바르는 때",
    content:
      "보습제는 샤워나 목욕 뒤 피부가 아직 촉촉할 때 발라요. 손을 씻은 뒤나 건조하다고 느낄 때도 덧발라 주세요.",
    url: "https://www.aad.org/public/everyday-care/skin-care-basics/dry/dermatologists-tips-relieve-dry-skin",
    tags: ["보습", "크림", "샤워", "건조", "타이밍"],
  },
  {
    id: "dry-itchy",
    title: "건조하고 가려울 때 기본 관리",
    content:
      "긁지 말고 톡톡 두드리거나 시원한 젖은 수건을 대 주세요. 샤워는 시원하거나 미지근한 물로 짧게 하고, 향 없는 보습제를 꾸준히 발라요. 스스로 관리해도 낫지 않거나 자꾸 생기거나, 심하거나 온몸이 가렵거나, 임신 중이면 병원에 가세요.",
    url: "https://www.nhs.uk/symptoms/itchy-skin/",
    tags: ["건조", "가려움", "보습", "샤워", "병원"],
  },
];
