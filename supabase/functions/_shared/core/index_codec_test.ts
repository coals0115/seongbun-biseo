import { assertEquals } from "jsr:@std/assert";
import { decodeIndex, encodeIndex } from "./index_codec.ts";
import { loadProducts } from "./testdata/load.ts";

Deno.test("제품 색인: 묶었다 풀면 원래 제품과 같다(283개)", () => {
  const all = Object.values(loadProducts());
  const back = decodeIndex(JSON.parse(JSON.stringify(encodeIndex(all))));
  assertEquals(back, all);
});

Deno.test("제품 색인: 사진·인기순이 있는 제품도 그대로 돌아온다", () => {
  const [a] = Object.values(loadProducts());
  const p = {
    ...a,
    img: "https://image.oliveyoung.co.kr/cfimages/cf-goods/uploads/images/thumbnails/10/0000/0100/A00000100629301ko.png?l=ko&RS=160x160&QT=80&SF=webp",
    rank: 7,
    asOf: "2026-12-07",
  };
  const ix = encodeIndex([p]);
  assertEquals(ix.p[0][13], "10/0000/0100/A00000100629301ko.png");
  assertEquals(decodeIndex(ix), [p]);
});

Deno.test("제품 색인: 행을 그대로 싣는 것보다 훨씬 작다", () => {
  const all = Object.values(loadProducts());
  const packed = JSON.stringify(encodeIndex(all)).length;
  const plain = JSON.stringify(all).length;
  assertEquals(packed < plain * 0.5, true, `${packed} / ${plain}`);
});
