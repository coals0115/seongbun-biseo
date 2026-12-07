import { assertEquals } from "jsr:@std/assert";
import { build, catByName, imageUrl, pctInName, volumeOf } from "./build-products.ts";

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
