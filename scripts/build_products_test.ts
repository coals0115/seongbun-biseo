import { assertEquals } from "jsr:@std/assert";
import { build, catByName, firstComponent, imageUrl, pctInName, suspiciousNames, tidyLines, volumeOf } from "./build-products.ts";

Deno.test("volumeOf: 본품 용량만 세고, 같은 것을 더한 표기·묶음 수는 반영한다", () => {
  assertEquals(volumeOf("", "라운드랩 1025 독도 토너 200ml"), 200);
  assertEquals(volumeOf("", "라운드랩 1025 독도 토너 500ml 어워즈 한정기획 (+토너 200ml +드롭세럼 20ml)"), 500);
  assertEquals(volumeOf("", "구달 맑은 어성초 진정 수분 선크림 50+50ml 기획"), 100);
  assertEquals(volumeOf("", "아누아 피디알엔 히알루론산 100 수분 크림 60mL 2입 기획"), 120);
  assertEquals(volumeOf("", "코스알엑스 더 비타민C 23 세럼 20g*2"), 40);
  assertEquals(volumeOf("", "토리든 셀메이징 앰플 30ml 기획 (+10ml)"), 30);
});

Deno.test("volumeOf: 용량을 고르는 상품과 알 수 없는 것은 null", () => {
  assertEquals(volumeOf("500ml/250ml", "브링그린 티트리 시카 수딩 토너 (500ml/250ml)"), null);
  assertEquals(volumeOf("30ml / 50ml", "어떤 세럼 30ml/50ml 택1"), null);
  assertEquals(volumeOf("상세페이지 참조", "어떤 마스크 1매"), null);
});

Deno.test("volumeOf: 이름에 없으면 고시표 용량이 하나일 때만 쓴다", () => {
  assertEquals(volumeOf("150ml", "어떤 로션 기획"), 150);
  assertEquals(volumeOf("150ml, 30ml", "어떤 로션 기획"), null);
  assertEquals(volumeOf("", "어떤 토너 (250ml)"), 250);
});

Deno.test("volumeOf: 같은 것을 더한 표기는 합친다(대문자 단위, 괄호 안 표기 포함)", () => {
  assertEquals(volumeOf("", "어떤 바디워시 350ml + 350ml 리필팩"), 700);
  assertEquals(volumeOf("", "어떤 샴푸 350+100ML 기획"), 450);
  assertEquals(volumeOf("", "미쟝센 퍼펙트 세럼 트리트먼트 더블 기획(180+180ML)"), 360);
  assertEquals(volumeOf("", "일리윤 세라마이드 아토 로션기획(600ML+600ML)"), 1200);
  assertEquals(volumeOf("", "아누아 립 세럼 더블 기획(10mL+10mL)"), 20);
  assertEquals(volumeOf("", "어떤 크림 50G 2개"), 100);
  assertEquals(volumeOf("", "닥터자르트 시카페어 로션 기획(150ml+30ml*2ea)"), 210);
  assertEquals(volumeOf("", "라보에이치 캡슐 트리트먼트200ML*2+50ML증정"), 450);
  assertEquals(volumeOf("", "유리아쥬 제모스 토너 (본품500ml+250ml 추가 증정)"), 750);
  // 다른 제품을 더한 것(「+」 바로 뒤에 숫자가 안 온다)은 본품만
  assertEquals(volumeOf("", "어떤 토너 200ml + 크림 50ml 세트"), 200);
});

Deno.test("volumeOf: 덤만 적은 괄호·제품 이름 속 숫자는 용량이 아니다", () => {
  assertEquals(volumeOf("", "어떤 세럼 50ml 기획 (+크림 20ml)"), 50);
  assertEquals(volumeOf("150ml", "어떤 세럼 기획 (+크림 20ml)"), 150);
  assertEquals(volumeOf("", "센텔리안24 아이크림 더블 기획 (세럼10ml x 2ea 증정)"), null);
  assertEquals(volumeOf("", "라로슈포제 시카플라스트 밤 B5+ 100ml"), 100);
  assertEquals(volumeOf("", "바이오더마 포토덤 스팟에이지 SPF50+ 40ml"), 40);
  assertEquals(volumeOf("", "메디힐 더마 토너패드 100+100매"), null);
});

Deno.test("volumeOf: 「&」·「/」로 나열한 선택형은 null", () => {
  assertEquals(volumeOf("", "스킨유 샤워젤 700G & 500G 기획/단품"), null);
  assertEquals(volumeOf("", "어떤 로션 200ml/400ML 택1"), null);
});

Deno.test("firstComponent: 구성품 머리말이 있으면 첫 구성품의 전성분만 꺼낸다", () => {
  const cases: [string, string, number][] = [
    ["*토너\n정제수, 글리세린, 판테놀\n*젤크림\n정제수, 스쿠알란, 향료", "정제수, 글리세린, 판테놀", 2],
    ["[토너] 정제수, 글리세린, 판테놀\n[크림] 정제수, 스쿠알란, 향료", "정제수, 글리세린, 판테놀", 2],
    ["[토너] 정제수, 글리세린, 판테놀\n/ [크림] \n정제수, 스쿠알란, 향료", "정제수, 글리세린, 판테놀", 2],
    ["[토너] 정제수, 글리세린, 판테놀 [크림] 정제수, 스쿠알란, 향료", "정제수, 글리세린, 판테놀", 2],
    ["[1025 독도토너 500ml / 200ml]\n정제수, 글리세린, 판테놀\n\n[자작나무 수분 드롭 세럼 20ml]\n정제수, 스쿠알란, 향료", "정제수, 글리세린, 판테놀", 2],
    ["[본품] 헤브블루 크림 100mL\n병풀잎수, 글리세린, 판테놀\n[증정] 헤브블루 토너 25mL\n정제수, 스쿠알란, 향료", "병풀잎수, 글리세린, 판테놀", 2],
    ["1) 정제수, 글리세린, 판테놀 2) 정제수, 스쿠알란, 향료", "정제수, 글리세린, 판테놀", 2],
    ["1) 모로칸로즈:수크로오스, 글리세린, 실리카\n2) 코코넛라임:수크로오스, 글리세린, 향료", "수크로오스, 글리세린, 실리카", 2],
    ["■본품 정제수, 글리세린, 판테놀 ■증정 정제수, 스쿠알란, 향료", "정제수, 글리세린, 판테놀", 2],
    ["■본품: 정제수, 글리세린, 판테놀\n■증정: 정제수, 스쿠알란, 향료", "정제수, 글리세린, 판테놀", 2],
    ["본품 : *글리세린, 정제수, 스테아릭애씨드, 증정 : 돌콩오일, 스쿠알란, 향료", "*글리세린, 정제수, 스테아릭애씨드,", 2],
    ["● 토너 : 정제수, 글리세린, 판테놀\n● 젤 클렌저 : 정제수, 데실글루코사이드, 향료", "정제수, 글리세린, 판테놀", 2],
    ["아쿠아 오아시스 토너 300ml (본품/일반화장품) : 정제수, 글리세린, 판테놀\n아쿠아 스쿠알란 수분크림 30ml (증정품/기능성화장품): 정제수, 스쿠알란(150,000ppm), 향료", "정제수, 글리세린, 판테놀", 2],
    // 머리말 없이 「정제수,」로 다시 시작
    ["정제수, 글리세린, 판테놀\n정제수, 스쿠알란, 향료", "정제수, 글리세린, 판테놀", 2],
    // 색상 옵션 이름(립·쿠션)
    ["01 디토핑크\n다이아이소스테아릴말레이트, 폴리부텐, 적색202호\n02 스퀴즈드\n다이아이소스테아릴말레이트, 폴리부텐, 황색4호", "다이아이소스테아릴말레이트, 폴리부텐, 적색202호", 2],
    ["[21호 라이트 베이지] 정제수, 티타늄디옥사이드, 향료\n[23호 내추럴 베이지] 정제수, 티타늄디옥사이드, 황색산화철", "정제수, 티타늄디옥사이드, 향료", 2],
    ["15C\n정제수, 징크옥사이드, 글리세린\n21N\n정제수, 징크옥사이드, 적색산화철", "정제수, 징크옥사이드, 글리세린", 2],
  ];
  for (const [text, want, parts] of cases) assertEquals(firstComponent(text), { text: want, parts }, text);
});

Deno.test("firstComponent: 구성품이 하나면 글을 그대로 둔다", () => {
  for (
    const text of [
      "정제수, 글리세린, 판테놀",
      "전성분: 정제수, 글리세린, 판테놀",
      "세범 밸런싱 스킨 2.0(본품):  정제수*, 메틸프로판다이올, 1,2-헥산다이올*",
      "정제수, 변성알코올, 벤잘코늄클로라이드 [ILN32346]\n*제공된 성분은 동일 제품이라도 경우에 따라 변경될 수 있습니다.",
      "정제수, 글리세린* (4%), 리날룰\n*표시: Hyalucid™ water formula\n**표시: Napiers original formula",
      "정제수, *리모넨, 소듐파이테이트, *리날룰, 1,2-헥산다이올 (*에센셜 오일에는 알레르기를 유발할 수 있는 성분이 있습니다.)",
      "온천수(아벤느 온천수)\n글리세린\n향료\n정제수",
      "정제수, 1,2-헥산다이올, 알로에베라잎즙,\n글리세린, 귀리커넬추출물, 라미나리아\n오크롤레우카추출물, 판테놀",
    ]
  ) assertEquals(firstComponent(text), { text, parts: 1 }, text);
});

Deno.test("tidyLines: 각주 줄을 지우고 이름 가운데에서 꺾인 줄을 잇는다", () => {
  assertEquals(tidyLines("정제수, 판테놀, 소듐하이알루로네이트\n*CeraACT"), "정제수, 판테놀, 소듐하이알루로네이트");
  assertEquals(tidyLines("정제수, 판테놀, 리날룰\n*표시: Hyalucid™ water formula\n+표시: Napiers Aqua formula\n++표시: 식물 유래 향"), "정제수, 판테놀, 리날룰");
  assertEquals(tidyLines("정제수, 글리세린, 소듐올레오일하이알루로네이트\n히아루론산 총량 140ppm*"), "정제수, 글리세린, 소듐올레오일하이알루로네이트");
  // 쉼표로 끝난 줄 다음의 「*리모넨」은 성분이다
  assertEquals(tidyLines("정제수, 트로메타민,\n*리모넨, 소듐파이테이트"), "정제수, 트로메타민,\n*리모넨, 소듐파이테이트");
  assertEquals(
    tidyLines("정제수, 1,2-헥산다이올, 알로에베라잎즙,\n글리세린, 에틸헥실글리세린, 라미나리아\n오크롤레우카추출물, 카프릴릭/\n카프릭트라이글리세라이드, 글리세릴폴리\n아크릴레이트, 알진"),
    "정제수, 1,2-헥산다이올, 알로에베라잎즙,\n글리세린, 에틸헥실글리세린, 라미나리아오크롤레우카추출물, 카프릴릭/카프릭트라이글리세라이드, 글리세릴폴리아크릴레이트, 알진",
  );
  assertEquals(tidyLines("정제수, 레몬추출물(24,750mg), 나팔수선화추출물\n(0.0025mg), 장미추출물(0.0025mg), 부틸렌글라이콜"), "정제수, 레몬추출물(24,750mg), 나팔수선화추출물(0.0025mg), 장미추출물(0.0025mg), 부틸렌글라이콜");
  // 긴 줄 두 개는 꺾인 줄이 아니다. 한 줄에 하나씩 적은 글도 그대로
  const two = "정제수, 글리세린, 부틸렌글라이콜, 판테놀, 알란토인, 다이소듐이디티에이, 소듐하이알루로네이트, 향료\n병풀잎수, 글리세린, 스쿠알란, 세테아릴알코올, 카보머, 트로메타민, 토코페롤, 아데노신, 잔탄검";
  assertEquals(tidyLines(two), two);
  assertEquals(tidyLines("온천수\n글리세린\n향료*"), "온천수\n글리세린\n향료*");
});

Deno.test("suspiciousNames: 성분 이름으로 보기 어려운 것만 고른다", () => {
  const ok = ["정제수", "1,2-헥산다이올", "4,4'-아이소프로필리덴다이페놀", "N,N-다이메틸아세타마이드", "다이소듐이디티에이", "알로에", "포도", "적색104호의(1)", "하이드로제네이티드폴리(C6-14올레핀)", "금", "꿀", "폴리쿼터늄-51", "t-부틸알코올", "락토바실러스/우유발효여과물"];
  const bad = ["성분은", "드립니다", "제품이라도 경우에", "9.세틸알코올", "아이소아밀라우레이트.2,3-부탄다이올", "글리세레스-26, 1,2-헥산다이올", "수", "1", "500", "히아루론산총량140ppm", "토너:정제수", "[토너]", "PROCERA™", "(0.0025mg)", "하이드로제네이티드폴리(C6-14올레핀"];
  assertEquals(suspiciousNames(ok), []);
  assertEquals(suspiciousNames(bad), bad);
});

Deno.test("pctInName: 성분 이름 바로 뒤의 %만 함량으로 읽는다", () => {
  assertEquals(pctInName("더마팩토리 나이아신아마이드 20% 세럼 30ml", "nia"), 20);
  assertEquals(pctInName("달바 비타 토닝 스프레이 세럼 비타민C 8퍼센트 70ml", "vc"), 8);
  assertEquals(pctInName("수분 78% 토너 나이아신아마이드", "nia"), null);
  assertEquals(pctInName("레티놀 시카 흔적 앰플", "ret"), null);
});

Deno.test("catByName: 이름에서 맨 뒤 종류 낱말로 정한다", () => {
  assertEquals(catByName("라로슈포제 시카플라스트 밤 B5+ 100ml", "더모스킨케어"), "크림");
  assertEquals(catByName("아벤느 클리낭스 클렌징 젤 200ml", "더모클렌징"), "클렌징폼");
  assertEquals(catByName("유리아쥬 배리어썬 선크림 SPF50", "더모선케어"), "선크림");
  assertEquals(catByName("세타필 모이스춰라이징 바디 로션 591ml", "더모바디케어"), "바디로션");
  assertEquals(catByName("어떤 페이셜 미스트", "미스트/오일"), "미스트");
});

Deno.test("imageUrl: 올리브영 썸네일 주소만 작은 webp 주소로 바꾼다", () => {
  assertEquals(
    imageUrl("https://image.oliveyoung.co.kr/cfimages/cf-goods/uploads/images/thumbnails/400/10/0000/0100/A00000100629301ko.png?l=ko"),
    "https://image.oliveyoung.co.kr/cfimages/cf-goods/uploads/images/thumbnails/10/0000/0100/A00000100629301ko.png?l=ko&RS=160x160&QT=80&SF=webp",
  );
  assertEquals(imageUrl("https://evil.example.com/a.png"), null);
  assertEquals(imageUrl(""), null);
});

Deno.test("build: 전성분이 없는 제품·가격 없는 제품은 빼고, 이름의 공백 낀 성분을 붙인다", () => {
  const list = [
    { no: "A1", brand: "브", name: "브 수분 토너 200ml", price: 10000, org: null, img: "", catCode: "1", catName: "스킨/토너", rank: 1 },
    { no: "A2", brand: "브", name: "브 크림", price: 10000, org: null, img: "", catCode: "1", catName: "크림", rank: 2 },
    { no: "A3", brand: "브", name: "브 세럼", price: null, org: null, img: "", catCode: "1", catName: "에센스/세럼/앰플", rank: 3 },
  ];
  const art = (inci: string) => [{ title: "화장품", items: [["내용물의 용량 또는 중량", "200ml"], ["화장품법에 따라 기재해야 하는 모든 성분", inci], ["기능성 화장품 식품의약품안전처 심사필 여부", "해당사항 없음"]] as [string, string][] }];
  const { rows, skipped } = build(list, [
    { no: "A1", articles: art("정제수, 소듐아세틸레 이티드하이알루로네이트, 글리세린, 나이아신아마이드(2%)") },
    { no: "A2", articles: art("상세페이지 참조") },
    { no: "A3", articles: art("정제수, 글리세린, 판테놀") },
  ]);
  assertEquals([...rows.keys()], ["A1"]);
  const a = rows.get("A1")!;
  assertEquals(a.raw.inci, ["정제수", "소듐아세틸레이티드하이알루로네이트", "글리세린", "나이아신아마이드"]);
  assertEquals(a.raw.inciPct, { "나이아신아마이드": 2 });
  assertEquals(a.raw.cat, "토너");
  assertEquals(a.raw.ml, 200);
  assertEquals(skipped, { "전성분 없음": 1, "가격 없음": 1 });
});

const row = (no: string, name: string) => ({ no, brand: "브", name, price: 10000, org: null, img: "", catCode: "1", catName: "스킨/토너", rank: 1 });
const articles = (inci: string) => [{ title: "화장품", items: [["내용물의 용량 또는 중량", "200ml"], ["화장품법에 따라 기재해야 하는 모든 성분", inci]] as [string, string][] }];

Deno.test("build: 구성품이 여럿이면 본품 전성분만 쓰고 머리말 낱말은 성분이 되지 않는다", () => {
  const { rows, firstOnly } = build(
    [row("A1", "브 토너 300ml 기획 (+젤크림 30ml)"), row("A2", "브 토너 200ml"), row("A3", "브 로션 200ml")],
    [
      { no: "A1", articles: articles("*토너\n정제수, 글리세레스-26, 1,2-헥산다이올, 하이드로제네이티드폴리(C6-14올레핀)\n*젤크림\n정제수, 스쿠알란, 향료, 리날룰") },
      { no: "A2", articles: articles("정제수, 글리세린, 람노오스 ※제공된 성분은 동일 제품이라도 경우에 따라 변경될 수 있습니다. 최신정보는 제품 포장의 성분을 참고하시거나 본사 고객센터(02-523-7676)으로 연락 부탁 드립니다") },
      { no: "A3", articles: articles("정제수, 변성알코올, 글리세린, 벤잘코늄클로라이드 [ILN32346]\n\n*제공된 성분은 동일 제품이라도 경우에 따라 변경될 수 있습니다.  최신정보는 제품 포장의 성분을 참고하시거나 본사 고객관리지원팀으로 연락 부탁 드립니다.") },
    ],
  );
  assertEquals(firstOnly, 1);
  assertEquals(rows.get("A1")!.raw.inci, ["정제수", "글리세레스-26", "1,2-헥산다이올", "하이드로제네이티드폴리(C6-14올레핀)"]);
  assertEquals(rows.get("A2")!.raw.inci, ["정제수", "글리세린", "람노오스"]);
  assertEquals(rows.get("A3")!.raw.inci, ["정제수", "변성알코올", "글리세린", "벤잘코늄클로라이드"]);
  assertEquals(suspiciousNames([...rows.values()].flatMap((r) => r.raw.inci)), []);
});

Deno.test("build: 전성분이 120개를 넘으면 여러 제품 묶음으로 보고 뺀다", () => {
  const many = (n: number) => Array.from({ length: n }, (_, i) => `성분가${i}추출물`).join(", ");
  const { rows, skipped } = build([row("A1", "브 패드 골라담기"), row("A2", "브 토너 200ml")], [{ no: "A1", articles: articles(many(121)) }, { no: "A2", articles: articles(many(120)) }]);
  assertEquals([...rows.keys()], ["A2"]);
  assertEquals(skipped, { "전성분이 너무 많음(여러 제품 묶음)": 1 });
});

Deno.test("구성품 이름은 성분이 아니다: 종류 낱말뿐이거나 띄어 쓴 이름이 종류 낱말로 끝나면", async () => {
  const { isPartName } = await import("./build-products.ts");
  for (const n of ["크림", "토너", "PDRN 수분크림", "시카 앰플", "증정품"]) assertEquals(isPartName(n), true, n);
  for (const n of ["정제수", "호호바씨오일", "세라마이드엔피", "아르간 커넬 오일", "크림쉐어버터"]) assertEquals(isPartName(n), false, n);
});

Deno.test("끝 글자가 겹친 원문 오타는 흔한 원래 이름으로 고친다", async () => {
  const { fixDoubledEnd } = await import("./build-products.ts");
  const seen = new Map([["향료", 300], ["향료료", 2], ["코코", 1], ["베베", 1]]);
  assertEquals(fixDoubledEnd("향료료", seen), "향료");
  assertEquals(fixDoubledEnd("코코", seen), "코코");
  assertEquals(fixDoubledEnd("정제수", seen), "정제수");
});
