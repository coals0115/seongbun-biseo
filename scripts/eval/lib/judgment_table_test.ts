import { assertEquals } from "jsr:@std/assert@1";
import { parseJudgmentTable } from "./judgment_table.ts";

const MD = `# 립 전수 판정표

## 판정 규칙

| 표시 | 뜻 |
|:-:|---|
| ❌ | 향료 … |

## 다이소 — 립메이크업

| 판정 | 제품 (대표 호수) | 가격 | 사유 |
|:-:|---|--:|---|
| ✅ | [후시덤 큐어 립 마스크](https://www.daisomall.co.kr/pd/pdr/SCR_PDR_0001?pdNo=1079336) | 3,000원 | 향 성분 없음, 감점 성분 없음 |
| ⚠️ | [[01 핑크 베이지] 플레이 101 립 프라이머](https://www.daisomall.co.kr/pd/pdr/SCR_PDR_0001?pdNo=1061832) | 3,000원 | 면포 감점: 라놀린 |
| ❓ | [후시덤 큐어 립 크림](https://www.daisomall.co.kr/pd/pdr/SCR_PDR_0001?pdNo=1079335) | 3,000원 | 상세 이미지를 못 받아 판독 못 함 |

## 올리브영 — 쿠션

| 판정 | 제품 | 현재가 | 용량 | 사유 |
|:-:|---|--:|---|---|
| ❌ | [브랜드 — [기획] 어떤 쿠션 15g](https://www.oliveyoung.co.kr/store/goods/getGoodsDetail.do?goodsNo=A000000259593) | 13,600원 | 7 g / 0.24 oz. | 향료 / 산화철 3종 |
`;

Deno.test("✅⚠️❌ 줄을 읽고 ❓ 줄과 규칙 표는 뺀다", () => {
  const items = parseJudgmentTable(MD);
  assertEquals(items.map((i) => i.verdict), ["pass", "cut", "out"]);
});

Deno.test("이름 안의 대괄호·출처·사유·절 제목을 그대로 둔다", () => {
  const [a, b, c] = parseJudgmentTable(MD);
  assertEquals(a, {
    verdict: "pass",
    name: "후시덤 큐어 립 마스크",
    url: "https://www.daisomall.co.kr/pd/pdr/SCR_PDR_0001?pdNo=1079336",
    source: "daiso",
    reason: "향 성분 없음, 감점 성분 없음",
    price: 3000,
    section: "다이소 — 립메이크업",
  });
  assertEquals(b.name, "[01 핑크 베이지] 플레이 101 립 프라이머");
  assertEquals(c.source, "oliveyoung");
  assertEquals(c.name, "브랜드 — [기획] 어떤 쿠션 15g");
  assertEquals(c.reason, "향료 / 산화철 3종");
  assertEquals(c.price, 13600);
});

Deno.test("⚠ 뒤에 변형 선택자가 없어도 cut 으로 읽는다", () => {
  const md = "| ⚠ | [x](https://www.oliveyoung.co.kr/store/goods/getGoodsDetail.do?goodsNo=A1) | 1원 |  | 변성알코올 |";
  assertEquals(parseJudgmentTable(md).map((i) => i.verdict), ["cut"]);
});
