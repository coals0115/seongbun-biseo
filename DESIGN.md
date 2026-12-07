---
name: 성분 비서
description: 토스·올리브영 화면 옆에 두어도 같은 회사가 만든 것처럼 보이는, 화장품 전성분을 내 기준으로 확인하는 휴대폰 웹앱
colors:
  background: "#F2F4F6"
  card: "#FFFFFF"
  fill: "#F2F4F6"
  fill-strong: "#E5E8EB"
  hairline: "#EEF0F2"
  text-1: "#191F28"
  text-2: "#4E5968"
  text-3: "#606B79"
  text-4: "#8B95A1"
  accent: "#191F28"
  on-accent: "#FFFFFF"
  mine: "#1B64DA"
  pass: "#007A48"
  pass-soft: "#E3F6EC"
  cut: "#A35600"
  cut-soft: "#FFF1DC"
  out: "#D22030"
  out-soft: "#FFEBED"
  toast: "#333D4B"
typography:
  headline:
    fontFamily: "Pretendard Variable, Pretendard, -apple-system, BlinkMacSystemFont, Apple SD Gothic Neo, Noto Sans KR, sans-serif"
    fontSize: "24-26px"
    fontWeight: 700
    lineHeight: 1.35
    letterSpacing: "-0.03em"
  verdict:
    fontFamily: "Pretendard Variable, Pretendard, -apple-system, sans-serif"
    fontSize: "20px"
    fontWeight: 700
    lineHeight: 1.4
    letterSpacing: "-0.03em"
  title:
    fontFamily: "Pretendard Variable, Pretendard, -apple-system, sans-serif"
    fontSize: "17px"
    fontWeight: 700
    letterSpacing: "-0.02em"
  body:
    fontFamily: "Pretendard Variable, Pretendard, -apple-system, sans-serif"
    fontSize: "15px"
    fontWeight: 400
    lineHeight: 1.5
    letterSpacing: "-0.01em"
  meta:
    fontFamily: "Pretendard Variable, Pretendard, -apple-system, sans-serif"
    fontSize: "13px"
    fontWeight: 400
    lineHeight: 1.45
  stamp:
    fontFamily: "Pretendard Variable, Pretendard, -apple-system, sans-serif"
    fontSize: "12px"
    fontWeight: 600
rounded:
  tag: "6px"
  input: "12px"
  button: "14px"
  photo: "14-18px"
  card: "20px"
  sheet: "24px"
  chip: "999px"
spacing:
  screen-side: "16px"
  card-padding: "20px"
  card-gap: "12px"
components:
  button-primary:
    backgroundColor: "{colors.accent}"
    textColor: "{colors.on-accent}"
    rounded: "{rounded.button}"
    height: "54px"
  button-secondary:
    backgroundColor: "{colors.fill}"
    textColor: "{colors.text-1}"
    rounded: "{rounded.button}"
    height: "54px"
  chip:
    backgroundColor: "{colors.fill}"
    textColor: "{colors.text-2}"
    rounded: "{rounded.chip}"
    height: "38px"
  chip-selected:
    backgroundColor: "{colors.accent}"
    textColor: "{colors.on-accent}"
  card:
    backgroundColor: "{colors.card}"
    rounded: "{rounded.card}"
    padding: "20px"
  product-photo:
    backgroundColor: "{colors.fill}"
    rounded: "{rounded.photo}"
    size: "88px"
---

# Design System: 성분 비서

## 기준

토스 앱 화면 옆에 놓았을 때 같은 회사가 만든 것처럼 보이는가. 이 한 줄로 판단한다. 토스·올리브영 실제 화면을 옆에 두고 맞췄고, 사용자가 「AI 티가 덜 난다」고 통과시킨 모습이다(커밋 084597c). 그다음에 시도한 「화장품 상자 뒷면」 모양(흰 바탕+8px 띠, 굵은 괘선, 테두리 칩, 코발트)은 「오히려 AI 슬롭 티가 난다」는 말을 듣고 되돌렸다.

## 모양

- **바탕과 카드.** 회색 바탕(#F2F4F6) 위에 흰 둥근 카드(모서리 20px, 안쪽 20px)를 쌓는다. 카드에는 테두리도 그림자도 없다. 화면 바로 아래 묶음(div·section) 하나가 카드 하나다. 옆 여백은 16px, 카드 사이는 12px.
- **글자.** Pretendard 한 벌. 위계는 크기와 굵기로만 만든다. 화면 제목 24-26px 700, 카드 제목 17px 700, 본문 15px, 보조 글 13px 회색. 800 굵기와 30px 넘는 제목은 쓰지 않는다.
- **칩.** 면을 채운 둥근 칩(회색 면, 모서리 999px). 고르면 검정 면에 흰 글자. 회색 바탕 위에 바로 놓인 칩은 흰 면이다. 보이는 높이 38px, 위아래 투명 테두리로 누르는 높이 44px.
- **버튼.** 면을 채운 둥근 버튼(모서리 14px, 높이 54px). 주 버튼은 검정 면, 보조 버튼은 카드 안에서 회색 면, 회색 바탕 위에서 흰 면. 테두리 버튼은 쓰지 않는다.
- **판정.** 판정 3색(통과 초록·감점 주황·제외 빨강)은 카드 안의 판정 글자(결론 한 문장)와 옅은 면 도장에만 쓴다. 판정은 늘 낱말(통과·감점·제외)이나 표시(체크·가위표·물음표)와 같이 나온다.
- **제품 사진.** 목록 줄은 88px, 제품 화면 머리는 104px, 홈은 카드 안 3칸 격자. 모서리는 둥글게(14-18px). 감점·제외 제품은 흐리지 않고 사진 왼쪽 아래에 판정색 면 도장(「감점」·「제외」)을 찍는다.
- **전성분.** 쉼표 목록에서 걸린 성분은 판정색 글자에 같은 색 2px 밑줄. 눈여겨볼 성분은 파랑(#1B64DA) 글자. 파랑은 이곳에만 쓴다(토스처럼 파랑 한 색을 아주 적게).
- **강조색.** 누르는 것, 내가 고른 것(칩·스위치·체크), 근거 등급 칸은 검정이다. 따로 「내 것」 색을 두지 않는다.
- **시트.** 아래에서 올라오는 흰 시트, 위 모서리 24px, 닫기는 회색 원 버튼.
- **어두운 화면.** 같은 토큰 이름을 바꿔 끼운다(바탕 #101013, 카드 #1C1C22, 강조는 밝은 회백으로 뒤집힘). 값은 web/src/app.css.

## 새 화면

- **시작 화면(/welcome).** 회색 바탕 위 큰 제목 26px 700 과 설명, 결과 예시는 흰 카드 한 장(실제 제품의 판정 요약). 아래에 검정 「구글로 시작하기」(구글 로고는 흰 원 안), 흰 면 「로그인 없이 둘러보기」.
- **내 피부 맨 위 계정 줄.** 흰 카드 한 장. 왼쪽에 굵은 한 줄 + 회색 설명, 오른쪽에 버튼. 기록을 저장할 때는 검정 「구글로 저장」, 그 밖(로그인하기·로그아웃)은 회색 면 버튼.
- **기록 합치기 묻기(AccountReturn).** 일반 시트. 주 버튼은 검정, 「이 기기에서 계속 쓰기」·「더하지 않기」는 회색 면.

## 지킬 것

- 본문 대비 4.5:1. text-4 는 화살표·구분점·꺼진 상태에만 쓰고 읽어야 하는 글자에 쓰지 않는다.
- 누르는 곳 44px. 입력 칸 글자 16px(휴대폰 확대 방지).
- 360px 폭에서 가로 넘침 없음. 밝은·어두운 화면 둘 다.

## 넣지 않는 것

굵은 괘선, 테두리 상자, 라벨 위 작은 제목(키커), 그라디언트, 이모지, 카드 그림자, 둘째 글꼴, 코발트 같은 「내 것」 색, 화면마다 다른 모서리 크기.
