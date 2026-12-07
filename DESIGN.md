---
name: 성분 비서
description: 화장품 상자 뒷면의 표시사항 칸을 내 기준으로 다시 인쇄한 휴대폰 웹앱
colors:
  paper: "#FFFFFF"
  band: "#F2F3F5"
  fill: "#F4F5F7"
  fill-strong: "#E8EAED"
  hairline: "#ECEDF0"
  rule-line: "#D5D8DD"
  ink: "#111317"
  text-2: "#41464F"
  text-3: "#656C76"
  text-4: "#959BA4"
  on-ink: "#FFFFFF"
  mine: "#2546D0"
  mine-soft: "#EDF1FF"
  on-mine: "#FFFFFF"
  pass: "#0A7A45"
  pass-soft: "#E5F5EC"
  cut: "#9E4E00"
  cut-soft: "#FFF0DC"
  out: "#CC1B2B"
  out-soft: "#FFEDEF"
  toast: "#1E2228"
typography:
  display:
    fontFamily: "Pretendard Variable, Pretendard, -apple-system, BlinkMacSystemFont, Apple SD Gothic Neo, Noto Sans KR, sans-serif"
    fontSize: "30px"
    fontWeight: 800
    lineHeight: 1.28
    letterSpacing: "-0.05em"
  headline:
    fontFamily: "Pretendard Variable, Pretendard, -apple-system, sans-serif"
    fontSize: "26px"
    fontWeight: 800
    lineHeight: 1.32
    letterSpacing: "-0.04em"
  verdict:
    fontFamily: "Pretendard Variable, Pretendard, -apple-system, sans-serif"
    fontSize: "22px"
    fontWeight: 800
    lineHeight: 1.38
    letterSpacing: "-0.04em"
  title:
    fontFamily: "Pretendard Variable, Pretendard, -apple-system, sans-serif"
    fontSize: "18px"
    fontWeight: 800
    lineHeight: 1.4
    letterSpacing: "-0.035em"
  body:
    fontFamily: "Pretendard Variable, Pretendard, -apple-system, sans-serif"
    fontSize: "15px"
    fontWeight: 400
    lineHeight: 1.5
    letterSpacing: "-0.012em"
    fontFeature: "\"ss06\""
  row-name:
    fontFamily: "Pretendard Variable, Pretendard, -apple-system, sans-serif"
    fontSize: "14.5px"
    fontWeight: 500
    lineHeight: 1.4
    letterSpacing: "-0.02em"
  label:
    fontFamily: "Pretendard Variable, Pretendard, -apple-system, sans-serif"
    fontSize: "13px"
    fontWeight: 800
    lineHeight: 1.5
    letterSpacing: "-0.02em"
  meta:
    fontFamily: "Pretendard Variable, Pretendard, -apple-system, sans-serif"
    fontSize: "12.5px"
    fontWeight: 400
    lineHeight: 1.45
  stamp:
    fontFamily: "Pretendard Variable, Pretendard, -apple-system, sans-serif"
    fontSize: "11.5px"
    fontWeight: 800
    lineHeight: 1.5
    letterSpacing: "-0.01em"
rounded:
  tag: "3px"
  cell: "4px"
  tile: "6px"
  chip: "8px"
  button: "10px"
  sheet: "16px"
spacing:
  xs: "4px"
  sm: "8px"
  md: "12px"
  lg: "16px"
  gutter: "20px"
  section: "24px"
  band: "8px"
components:
  button-primary:
    backgroundColor: "{colors.ink}"
    textColor: "{colors.on-ink}"
    rounded: "{rounded.button}"
    padding: "0 18px"
    height: "52px"
  button-primary-disabled:
    backgroundColor: "{colors.fill-strong}"
    textColor: "{colors.text-3}"
  button-line:
    backgroundColor: "{colors.paper}"
    textColor: "{colors.ink}"
    rounded: "{rounded.button}"
    padding: "0 18px"
    height: "52px"
  chip:
    backgroundColor: "{colors.paper}"
    textColor: "{colors.ink}"
    rounded: "{rounded.chip}"
    padding: "0 13px"
    height: "38px"
  chip-selected:
    backgroundColor: "{colors.mine}"
    textColor: "{colors.on-mine}"
    rounded: "{rounded.chip}"
  search-field:
    backgroundColor: "{colors.fill}"
    textColor: "{colors.ink}"
    rounded: "{rounded.button}"
    padding: "0 4px 0 14px"
    height: "48px"
  stamp-out:
    backgroundColor: "{colors.out-soft}"
    textColor: "{colors.out}"
    typography: "{typography.stamp}"
    rounded: "{rounded.tag}"
    padding: "1px 6px"
  stamp-cut:
    backgroundColor: "{colors.cut-soft}"
    textColor: "{colors.cut}"
    typography: "{typography.stamp}"
    rounded: "{rounded.tag}"
    padding: "1px 6px"
  stamp-pass:
    backgroundColor: "{colors.pass-soft}"
    textColor: "{colors.pass}"
    typography: "{typography.stamp}"
    rounded: "{rounded.tag}"
    padding: "1px 6px"
  product-photo:
    backgroundColor: "{colors.fill}"
    rounded: "{rounded.tile}"
    size: "88px"
  sheet:
    backgroundColor: "{colors.paper}"
    rounded: "{rounded.sheet}"
  toast:
    backgroundColor: "{colors.toast}"
    textColor: "{colors.on-ink}"
    rounded: "{rounded.button}"
    padding: "6px 16px"
    height: "52px"
---

# Design System: 성분 비서

## Overview

**Creative North Star: "표시 칸"**

화장품 상자 뒷면의 표시사항 칸이 사용자의 기준으로 다시 인쇄된다. 판정은 장식 카드에 담기지 않고, 괘선으로 나눈 칸에 적힌다. 항목 이름은 왼쪽 열, 내용은 오른쪽 열이다. 화면은 흰 종이에 먹색 글자를 쓰고, 머리카락 굵기 괘선(1px)과 굵은 윗괘선(3px)으로 칸을 나눈다. 회색 바탕 위에 흰 카드를 쌓는 모양(카테고리 기본값)은 버렸다.

구역은 카드 테두리가 아니라 8px 회색 띠로 끊는다. 한국 쇼핑 앱이 쓰는 관례다. 밀도는 쇼핑 앱 수준으로 촘촘하고, 위계는 색이 아니라 글자 크기와 굵기 대비로 만든다. 제품 사진이 목록의 주인공이고, 옅은 회색 정사각 칸 위에 놓인다.

색은 일을 할 때만 쓴다. 먹색은 누르는 것, 코발트는 「내 것」, 판정 3색은 도장과 걸린 성분이다. 판정은 색만으로 말하지 않는다. 도장 안의 낱말(통과·감점·제외)과 표시(체크·가위표·물음표)가 늘 같이 나온다.

**Key Characteristics:**
- 흰 종이 바탕, 구역 사이 8px 회색 띠, 칸 안은 1px 괘선
- 요약은 굵은 윗괘선 아래 결론 한 문장 + 항목 열(64px) + 내용 열
- 먹색 = 누르는 것, 코발트 = 내 것, 판정 3색 = 도장과 걸린 성분
- 제품 사진 88px 정사각 칸(모서리 6px), 홈은 3열 사진 격자
- 그림자 없음. 깊이는 띠와 괘선으로, 떠 있는 것은 시트와 알림뿐
- 밝은·어두운 화면 모두 같은 역할 토큰으로 바뀐다

## Colors

흰 종이와 먹색이 대부분이고, 색은 세 가지 일(누름·내 것·판정)에만 나온다.

### Primary
- **먹색 (ink)**: 본문 글자이면서 주 버튼 바탕이다. 「담기」, 「다음」, 구글로 시작하기, 단계 번호 칸, 내 말풍선. 누르는 것 중 하나만 이 색으로 찬다.

### Secondary
- **내 것 코발트 (mine)**: 내 고민에 맞는 성분, 내가 고른 칩·스위치·체크 칸, 내 루틴 번호와 요일 칸, 「내 피부」 한 줄, 맞는 점 표시(체크)와 결론이 「맞아요」일 때의 결론 문장. 포커스 테두리와 입력 커서도 이 색이다. 옅은 판(mine-soft)은 내 것이 깔린 바탕(계정 유지 줄, 「지금 쓰는 제품 담기」 안내, 요일 칸)에 쓴다.

### Tertiary
- **통과 초록 (pass)**, **감점 호박 (cut)**, **제외 빨강 (out)**: 판정 도장, 요약 결론 문장의 색, 목록 줄의 걸린 점, 전성분 안 걸린 성분 밑줄, 「하지 말 것」 상자 바탕(out-soft)에만 쓴다. 각자 옅은 판(-soft)을 도장 바탕으로 짝지어 쓴다.

### Neutral
- **종이 (paper)**: 화면 바탕, 둘째 버튼과 칩의 바탕.
- **띠 (band)**: 구역 사이 8px 띠, 넓은 화면에서 앱 열 바깥 바탕.
- **회색 칸 (fill)**, **진한 회색 칸 (fill-strong)**: 검색 칸, 사진 칸, 입력 칸, 태그, 꺼진 스위치, 꺼진 주 버튼.
- **머리카락 괘선 (hairline)**: 줄 사이, 탭 막대 윗선, 칸 안 구분선.
- **테두리 괘선 (rule-line)**: 칩·둘째 버튼·성분 칸의 1px 안쪽 테두리.
- **글자 4단계 (ink → text-2 → text-3 → text-4)**: 제목·본문 / 설명 / 보조 정보·안내 / 장식 화살표와 구분점. text-4 는 대비가 낮아 글 내용에 쓰지 않는다.
- **알림 (toast)**: 아래 알림 바탕.

어두운 화면은 같은 이름의 토큰을 바꿔 끼운다. 바탕은 거의 검정(#111214), 띠는 더 깊은 검정(#060607), 먹색은 밝은 회백(#F2F3F5)이 되어 주 버튼이 밝게 뒤집힌다. 코발트는 #93A8FF, 판정 3색은 밝은 쪽(#45D18F·#FFB24D·#FF6E7B)으로 올라가고 도장 글자는 어두운 바탕색이 된다. 값은 사이드카와 web/src/app.css 에 있다.

### Named Rules
**한 색은 한 층에만 규칙.** 코발트는 「내 것」에만 쓴다. 주 버튼·링크·강조 글자에 코발트를 쓰지 않는다. 누르는 것은 먹색이다.

**도장으로만 규칙.** 판정 3색은 도장, 판정 결론 문장, 걸린 성분, 「하지 말 것」 상자에만 나온다. 장식·제목·아이콘·새 표시에 판정색을 빌려 쓰지 않는다.

**색만으로 말하지 않기 규칙.** 판정색이 나오는 곳에는 늘 낱말(통과·감점·제외)이나 표시(체크·가위표·물음표)가 같이 있다.

## Typography

**Display Font:** Pretendard Variable (npm `pretendard`, 동적 서브셋), 대체 글꼴 -apple-system, Apple SD Gothic Neo, Noto Sans KR
**Body Font:** 같은 글꼴 한 벌

**Character:** 글꼴은 한 벌이고, 위계는 크기와 굵기(400·500·600·700·800) 대비로만 만든다. 큰 글자일수록 자간을 더 좁힌다(-0.012em 에서 -0.05em). 한국어 줄바꿈은 낱말 단위(keep-all)다.

### Hierarchy
- **Display** (800, 30px, 1.28): 시작 화면 첫 문장 한 곳.
- **Headline** (800, 26-28px, 1.32): 화면 제목(홈 질문 28px, 고민 화면 제목 26px). 성분 화면 이름은 28px.
- **Verdict** (800, 22px, 1.38): 표시 칸의 결론 한 문장. 판정색이나 코발트로 칠한다. 시작 화면 예시에서는 19px.
- **Title** (800, 18px, -0.035em): 구역 제목, 접는 구역 머리, 시트 제목(19px). 개수는 옆에 600 굵기 회색으로 붙인다.
- **Body** (400, 15px, 1.5): 본문. 설명 문단은 14px, 줄 간격 1.6.
- **Row name** (500, 14.5px, 1.4): 제품 이름. 두 줄에서 자른다. 가격은 바로 아래 16px 800, 숫자 폭 고정.
- **Label** (800, 13px): 표시 칸의 항목 열(걸리는 점·맞는 점·모르는 점), 구역 안 작은 제목. 안내 글(note)은 13px 400 text-3.
- **Meta** (12.5px): 맞는 점·걸리는 점 줄, 출처, 기준일.
- **Stamp** (800, 11.5px): 판정 도장과 종류 태그.

### Named Rules
**크기 대비로만 위계 규칙.** 위계를 위해 색이나 대문자, 다른 글꼴을 쓰지 않는다. 한 글꼴 안에서 크기와 굵기로 나눈다.

**숫자는 칸에 맞춰 규칙.** 가격·개수·순서 번호는 숫자 폭 고정(tabular-nums)이다.

## Layout

휴대폰 한 열이다. 폰에서는 화면 전체를 쓰고, 640px 이상에서는 가운데 480px 열에 1px 괘선 테두리를 두르고 바깥을 띠 색으로 칠한다. 옆 여백은 20px 하나다.

화면 본문 안의 묶음(div·section)은 위아래 24px, 옆 20px 안쪽 여백을 갖고, 묶음과 묶음 사이에는 8px 띠가 들어간다. 묶음이 아닌 낱개(안내 글, 버튼, 알림 상자)는 옆 여백 20px 안에 놓이고 띠로 끊지 않는다. 묶음 안의 줄은 1px 머리카락 괘선으로 나눈다.

위는 54px 막대(뒤로·제목, 또는 로고), 아래는 다섯 칸 탭 막대(누르는 높이 50px)다. 제품 화면은 탭 위에 담기 막대를 고정한다(둘째 버튼 1 : 주 버튼 1.35).

제품 목록은 두 모양이다. 일반 목록은 사진 88px 열 + 글 열(이름 → 가격 → 맞는 점·걸리는 점)이고, 줄 높이는 112px 이상이다. 홈은 같은 줄을 3열 사진 격자(세로 간격 22px, 가로 10px)로 세우고, 격자에서는 판정과 맞는 점 줄만 남긴다.

가로로 넘기는 칸(성분 칸 156px, 거르기 칩)은 옆 여백까지 화면 끝으로 뻗고, 첫 칸은 여백 20px 에 맞춰 멈춘다. 360px 폭에서 가로 넘침이 없어야 한다.

### Named Rules
**띠로 끊기 규칙.** 구역은 카드 테두리나 그림자로 나누지 않는다. 8px 띠 하나로 끊는다.

**누르는 곳 44px 규칙.** 모든 누르는 곳은 44px 이상이다. 보이는 칩이 38px 이면 위아래 3px 투명 테두리로 누르는 영역을 44px 로 맞춘다.

## Elevation & Depth

평평하다. 그림자는 거의 쓰지 않고 깊이는 띠와 괘선, 회색 칸으로 만든다. 떠 있는 것은 두 가지뿐이다. 아래에서 올라오는 시트(위 모서리 16px, 뒤를 반투명 먹색으로 덮음)와, 아래 알림·물어보기 실패 띠(넓게 퍼지는 그림자 하나)다. 사진 칸에는 그림자 대신 5% 먹색 안쪽 테두리를 둔다.

### Shadow Vocabulary
- **떠 있는 것** (`box-shadow: 0 10px 30px rgba(17,19,23,.16)`, 어두운 화면 `rgba(0,0,0,.55)`): 알림과 물어보기 실패 띠에만.
- **스위치 손잡이** (`box-shadow: 0 1px 3px rgba(0,0,0,.22)`): 켜고 끄는 손잡이에만.

### Named Rules
**평평한 종이 규칙.** 줄·칸·버튼·칩에는 그림자가 없다. 테두리가 필요하면 안쪽 1px 괘선(inset box-shadow)을 쓴다.

## Shapes

모서리는 작고 각졌다. 도장·태그 3px, 작은 칸(단계 번호, 기준 태그) 4px, 사진 칸과 작은 버튼 6px, 칩과 알림 상자 8px, 주 버튼·검색 칸·알림 10px, 시트 위 모서리 16px 다. 둥근 알약 모양은 스위치와 시트 손잡이에만 쓴다.

괘선은 세 굵기다. 칸 안 구분 1px(hairline), 칩·버튼 테두리 1px(rule-line), 표시 칸과 정리표의 머리 3px·2px 먹색 윗괘선. 화살표(›)는 글자가 아니라 6px 사각의 두 변을 45도 돌린 선이다.

## Components

### Buttons
도장처럼 단단하고 각진 버튼이다.
- **Shape:** 모서리 10px, 높이 52px, 너비는 여백 안 가득.
- **Primary:** 먹색 바탕에 흰 글자, 16px 700. 한 화면에 하나.
- **Disabled:** 진한 회색 칸 바탕에 text-3 글자. 흐리게(opacity) 하지 않는다.
- **Secondary (line):** 종이 바탕에 rule-line 1px 안쪽 테두리, 먹색 글자. 묶음 안의 버튼은 기본이 이 모양이고, 주 버튼만 먹색으로 찬다.
- **Text button:** 테두리 없이 text-2 글자, 옅은 괘선 밑줄. 「더 보기 ›」 같은 구역 머리 버튼은 밑줄 없이 화살표만 붙인다.
- **Small action (담기·빼기):** 모서리 6px, 보이는 높이 34-36px 에 투명 테두리로 44px. 「담기」는 먹색, 담긴 뒤는 코발트 옅은 판.
- **Focus:** 코발트 2px 테두리, 2px 띄움.

### Chips
- **Style:** 종이 바탕, rule-line 1px 안쪽 테두리, 모서리 8px, 보이는 높이 38px(누르는 높이 44px), 14px 500.
- **State:** 고르면 먹색으로 차고 흰 글자 700(거르기·종류 칩). 내 것을 고르는 칩(내 고민, 되묻기 답, 피하고 싶은 것, 아침·저녁)만 코발트로 찬다. 거르기 칩은 한 줄로 가로로 넘긴다. 고르는 줄(피하고 싶은 것)은 칩 대신 줄 전체를 누르는 칸으로 쓰고, 오른쪽 24px 사각 체크 칸이 코발트로 찬다.

### Cards / Containers
- **Corner Style:** 묶음은 모서리가 없다(띠로 끊는 흰 구역). 화면 바로 아래 알림 상자만 8px.
- **Background:** 묶음은 종이. 안내 상자는 회색 칸, 「하지 말 것」은 out-soft, 「피부과 안내」는 종이에 먹색 1.5px 테두리.
- **Shadow Strategy:** 없음(Elevation & Depth 참고).
- **Internal Padding:** 묶음 24px 20px, 알림 상자 14px 16px.

### Inputs / Fields
- **Style:** 테두리 없는 회색 칸(fill), 모서리 8-10px, 높이 46-48px, 글자 16px(휴대폰 확대 방지). 검색 칸은 왼쪽 돋보기, 오른쪽 먹색 「검색」 글자 버튼.
- **Focus:** 칸 안쪽 코발트 2px 테두리.

### Navigation
- **Style:** 아래 다섯 칸 탭. 선 아이콘 24px 위, 11px 글자 아래. 기본 text-3, 지금 화면은 먹색 700 에 선 굵기 2.2. 위 막대는 뒤로(44px) + 17px 700 제목.

### Product Row
사진이 주인공인 한 줄이다. 88px 정사각 사진 칸(회색 칸 바탕, 모서리 6px, 사진이 없으면 종류별 병 그림) 옆에 이름(14.5px 500, 두 줄) → 가격(16px 800, ml당 가격 12px 회색) → 맞는 점(코발트 체크 + 굵은 고민 이름) → 걸린 점(판정색 글자) → 함량·종류. 감점·제외 제품은 흐리지 않는다. 사진 왼쪽 아래 모서리에 판정색으로 찬 「감점」·「제외」 도장을 찍는다(글 줄의 도장은 숨긴다). 사진이 없으면 회색 칸에 먹색 선으로 그린 종류별 병 그림을 둔다. 홈 격자에서는 사진이 칸 너비 가득 정사각이 되고 이름 13px, 맞는 점·걸린 점 줄만 두 줄까지 남는다.

### Stamp
판정 낱말을 사각 테두리 안에 찍는다. 11.5px 800, 모서리 3px, 판정색 1.25px 안쪽 테두리 + 옅은 판 바탕. 표시 칸 머리의 도장은 14px, 2px 테두리, 바탕 없음. 통과일 때 표시 칸 머리에는 도장을 찍지 않는다.

### 표시 칸 (FitCard)
이 시스템의 서명이다. 먹색 3px 윗괘선 아래에 결론 한 문장(22px 800, 판정색 또는 코발트)과 오른쪽 도장, 그 밑에 먹색 1px 괘선. 그 아래 칸은 「걸리는 점 · 맞는 점 · 모르는 점」 순서로, 항목 열 64px(13px 800 먹색) + 내용 열이고 칸 사이는 1px hairline 이다. 내용 한 줄은 18px 표시(가위표·체크·물음표) + 15px 600 문장 + 13px text-3 보충 줄. 한 칸은 세 줄까지 보이고 나머지는 「N개 더 보기」로 편다. 성분 이름은 1px 테두리 6px 모서리 칸으로 붙고, 누르면 성분 설명 시트가 열린다. 시작 화면은 실제 표시 칸 하나를 예시로 보여 준다.

### 전성분 (INCI list)
상자 뒷면처럼 촘촘한 쉼표 목록이다. 13.5px, 줄 간격 2, text-2. 걸린 성분은 판정색 700 에 2px 밑줄(4px 띄움), 맞는 성분은 코발트 700(밑줄 없음). 각 성분은 누르는 글자다. 접힌 상태에서는 「걸리는 것 / 맞는 것」 두 줄만 보인다.

### Bottom Sheet
위 모서리 16px, 회색 손잡이 36×4px, 19px 800 제목과 44px 닫기. 뒤는 반투명 먹색으로 덮고, 0.34초 `cubic-bezier(.16,1,.3,1)` 로 올라온다. 움직임 줄이기 설정이면 움직임을 끈다.

### Switch
48×28px 알약. 꺼지면 진한 회색 칸, 켜지면 코발트. 손잡이는 0.22초에 20px 옮긴다. 끌 수 없는 안전 규칙 줄은 스위치 대신 자물쇠를 둔다.

## Do's and Don'ts

### Do:
- **Do** 구역 사이를 8px 띠(band)로 끊고, 묶음 안의 줄은 1px 머리카락 괘선으로 나눈다.
- **Do** 판정 요약은 표시 칸으로 쓴다: 먹색 3px 윗괘선, 결론 한 문장 22px, 항목 열 64px + 내용 열.
- **Do** 주 버튼은 먹색으로, 한 화면에 하나만 채운다. 나머지는 1px 괘선 테두리 버튼이다.
- **Do** 내가 고른 칩·스위치·체크 칸과 내 고민에 맞는 성분, 내 루틴 표시는 코발트로 칠한다.
- **Do** 판정색 옆에는 늘 낱말 도장이나 표시를 붙인다.
- **Do** 제품 사진은 회색 칸 위 정사각(목록 88px, 모서리 6px)으로, 홈은 3열 사진 격자로 둔다.
- **Do** 본문 대비 4.5:1, 누르는 곳 44px, 360px 폭 넘침 없음을 밝은·어두운 화면 둘 다에서 지킨다.

### Don't:
- **Don't** 회색 바탕 위에 흰 카드를 쌓거나 줄·칸에 그림자를 넣지 않는다.
- **Don't** 코발트를 주 버튼, 링크, 강조 글자, 장식 캡션에 쓰지 않는다.
- **Don't** 판정 3색을 장식, 제목 강조, 「새로 생김」 점 같은 상태 표시에 빌려 쓰지 않는다.
- **Don't** 제외된 제품의 이름·사진·줄을 흐리게 하지 않는다. 사진 모서리 도장이 말한다.
- **Don't** 둥근 테두리 카드를 가로로 늘어놓지 않는다. 넘기는 줄(많이 묻는 성분)은 굵은 윗괘선 칸으로 만든다.
- **Don't** 항목 이름을 제목 위 작은 라벨로 얹지 않는다. 표시 칸의 항목 열(64px)로 옮긴다(같이 쓸 때 지킬 것).
- **Don't** 위계를 위해 둘째 글꼴이나 대문자, 색 글자를 쓰지 않는다. 크기와 굵기로 나눈다.
- **Don't** 구역 제목 위에 작은 머리말(키커)을 얹지 않는다. 구역 제목 한 줄이 이름이다.
- **Don't** text-4 를 읽어야 하는 글자에 쓰지 않는다. 화살표·구분점·꺼진 상태에만 쓴다.
