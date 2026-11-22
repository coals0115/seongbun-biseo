import { assertEquals } from "jsr:@std/assert@1";
import type { JudgedItem } from "./lib/judgment_table.ts";
import { tableDistribution } from "./sample_kr1.ts";

const row = (verdict: JudgedItem["verdict"], goodsNo: string, reason = "", section = "립"): JudgedItem => ({
  verdict,
  name: "n",
  url: `https://www.oliveyoung.co.kr/store/goods/getGoodsDetail.do?goodsNo=${goodsNo}`,
  source: "oliveyoung",
  reason,
  price: null,
  section,
});

Deno.test("tableDistribution 은 판정표 전체와 표본 후보(제외·중복 뺀 것)의 판정 수를 센다", () => {
  const d = tableDistribution([
    row("pass", "A1"),
    row("pass", "A1"), // 같은 제품이 두 절에 → 후보에서는 한 번
    row("cut", "A2", "면포 감점: 라놀린"),
    row("cut", "A3", "쿨링: 멘톨"), // 코어에 없는 감점 → 후보에서 뺀다
    row("out", "A4", "향 성분: 향료"),
  ]);
  assertEquals(d.all, { pass: 2, cut: 2, out: 1 });
  assertEquals(d.eligible, { pass: 1, cut: 1, out: 1 });
});
