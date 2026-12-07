import { assert, assertEquals, assertRejects } from "@std/assert";
import { loadProducts } from "../_shared/core/testdata/load.ts";
import { CARE } from "../_shared/core/mod.ts";
import type { RuleId } from "../_shared/core/mod.ts";
import { memoryStore } from "./lib/store.ts";
import type { DocHit } from "./lib/store.ts";
import { fakeEmbedder, nvidiaEmbedder } from "./lib/embed.ts";
import type { Embedder } from "./lib/embed.ts";
import {
  careFor,
  checkRoutine,
  concernIngredients,
  findCategory,
  findProducts,
  getProduct,
  makeTools,
  searchEvidence,
} from "./tools.ts";
import type { ToolCtx } from "./tools.ts";

const PRODUCTS = Object.values(loadProducts());
const RULES: RuleId[] = ["frag", "come", "alc", "talc"];
const fake = fakeEmbedder();

function ctxWith(
  opts: {
    shelf?: string[];
    docs?: (DocHit & { vec: number[] })[];
    embed?: Embedder;
  } = {},
): ToolCtx {
  return {
    store: memoryStore(PRODUCTS, opts.docs ?? [], {
      rules: RULES,
      shelf: opts.shelf ?? [],
    }),
    embed: opts.embed ?? fake,
    rules: new Set(RULES),
  };
}
const ctx = ctxWith();

Deno.test("오타 성분도 찾고, 세럼 1등은 더마팩토리 20%", async () => {
  const r = await findProducts(ctx, {
    ingredient: "니아신아마이드",
    category: "세럼",
  });
  assertEquals(r.incis, ["나이아신아마이드"]);
  assertEquals(r.groups[0].known[0].id, "A000000225217");
  assertEquals(r.groups[0].known[0].outOfRange, true);
});

Deno.test("제외 제품도 남기되 판정 순(pass → cut → out), 같은 판정 안은 ml당 가격 순", async () => {
  const r = await findProducts(ctx, {
    ingredient: "나이아신아마이드",
    category: "세럼",
  });
  const known = r.groups[0].known;
  // 달바(185원/ml)는 향료로 제외라 ml당 가격은 더 싸도 뒤로 간다
  const dalba = known.find((x) => x.id === "A000000260054")!;
  assertEquals([dalba.level, dalba.found], ["out", ["frag"]]);
  const ord = { pass: 0, cut: 1, out: 2 };
  for (let i = 1; i < known.length; i++) {
    const [x, y] = [known[i - 1], known[i]];
    assert(
      ord[x.level] < ord[y.level] ||
        (ord[x.level] === ord[y.level] && x.perMl! <= y.perMl!),
    );
  }
});

Deno.test("모르는 성분은 빈 결과(추측 안 함)", async () => {
  assertEquals(await findProducts(ctx, { ingredient: "유니콘추출물" }), {
    incis: [],
    groups: [],
    others: [],
    othersTotal: 0,
  });
});

Deno.test("PDRN 처럼 형태 비교가 없는 성분은 others 로", async () => {
  const r = await findProducts(ctx, { ingredient: "PDRN" });
  assertEquals(r.groups.length, 0);
  assertEquals(r.others.length > 0, true);
});

Deno.test("종류별 그룹은 함량 아는 제품이 많은 종류부터, maxPrice 로 거른다", async () => {
  const r = await findProducts(ctx, {
    ingredient: "나이아신아마이드",
    maxPrice: 15000,
  });
  const totals = r.groups.map((g) => g.knownTotal);
  assertEquals(totals, [...totals].sort((a, b) => b - a));
  assert(r.groups.length > 0);
  for (const g of r.groups) assert(g.known.length <= 12 && g.unknown.length <= 12);
  for (const g of r.groups) {
    for (const row of [...g.known, ...g.unknown]) assert(row.price <= 15000);
  }
});

Deno.test("상세페이지 문구는 판정을 못 바꾼다", async () => {
  const a = await getProduct(ctx, {
    query:
      "https://www.oliveyoung.co.kr/store/goods/getGoodsDetail.do?goodsNo=A000000246297",
  });
  assertEquals("product" in a && a.product.level, "out");
});

Deno.test("getProduct: 없는 제품은 notFound, topic 은 주 성분 주제", async () => {
  assertEquals(await getProduct(ctx, { query: "goodsNo=A999999999999" }), {
    notFound: true,
  });
  const a = await getProduct(ctx, { query: "goodsNo=A000000225217" });
  assert("product" in a);
  assertEquals(a.topic, "nia");
  assertEquals(a.product.inci.includes("나이아신아마이드"), true);
});

Deno.test("findCategory: 판정별로 가격 순", async () => {
  const r = await findCategory(ctx, { category: "세럼" });
  assertEquals(r.cat, "세럼");
  // 인기순 120개까지만 판정하고, 판정마다 12개까지만 싣는다. 전체 개수는 …Total
  const n = Math.min(PRODUCTS.filter((p) => p.cat === "세럼").length, 120);
  assertEquals(r.total, n);
  assertEquals(r.passTotal + r.cutTotal + r.outTotal, n);
  for (const list of [r.pass, r.cut, r.out]) assert(list.length <= 12);
  for (const list of [r.pass, r.cut, r.out]) {
    for (let i = 1; i < list.length; i++) {
      const [x, y] = [list[i - 1], list[i]];
      assert(x.price < y.price || (x.price === y.price && x.id < y.id));
    }
  }
  for (const row of r.out) assertEquals(row.level, "out");
});

Deno.test("checkRoutine: productIds 가 빈 목록이면 화장대를 쓴다", async () => {
  const retinol = PRODUCTS.find((p) => p.pa === "ret")!;
  const r = await checkRoutine(ctxWith({ shelf: [retinol.id] }), {
    productIds: [],
  });
  assert(r.pm.some((x) => x.id === retinol.id));
});

Deno.test("nvidiaEmbedder: 응답이 없으면 시간 제한으로 끊고, 오류 글에 키가 없다", async () => {
  const KEY = "nvapi-secret-test-key";
  // 끊기 신호가 올 때까지 기다리는 가짜 fetch
  const hang: typeof fetch = (_url, init) =>
    new Promise((_res, rej) => {
      const s = init?.signal;
      s?.addEventListener("abort", () => rej(s.reason));
    });
  const embed = nvidiaEmbedder(KEY, { fetch: hang, timeoutMs: 50 });
  const err = await assertRejects(() => embed(["질문"], "query"));
  assert(err instanceof Error);
  assert(err.message.includes("시간 초과"), err.message);
  assert(!err.message.includes(KEY));
  assert(!String(err.stack).includes(KEY));
});

Deno.test("nvidiaEmbedder: input_type 은 kind, 결과는 index 순", async () => {
  let body: { input_type?: string } = {};
  const ok: typeof fetch = (_url, init) => {
    body = JSON.parse(String(init?.body));
    return Promise.resolve(Response.json({
      data: [{ index: 1, embedding: new Array(2048).fill(2) }, {
        index: 0,
        embedding: new Array(2048).fill(1),
      }],
    }));
  };
  const [a, b] = await nvidiaEmbedder("k", { fetch: ok })(
    ["x", "y"],
    "passage",
  );
  assertEquals(body.input_type, "passage");
  assertEquals([a[0], b[0]], [1, 2]);
});

Deno.test("화장대가 없으면 checkRoutine 은 빈 루틴", async () => {
  const r = await checkRoutine(ctx, {});
  assertEquals(r.am, []);
  assertEquals(r.pm, []);
  assertEquals(r.week, null);
  assertEquals(r.combos, []);
});

Deno.test("checkRoutine 은 화장대를 읽어 아침·저녁으로 나눈다", async () => {
  const retinol = PRODUCTS.find((p) => p.pa === "ret")!;
  const vitc = PRODUCTS.find((p) => p.pa === "vc")!;
  const c = ctxWith({ shelf: [vitc.id, retinol.id] });
  const r = await checkRoutine(c, {});
  assert(r.pm.some((x) => x.id === retinol.id));
  assert(r.week !== null);
  // 직렬화해도 그대로
  assertEquals(JSON.parse(JSON.stringify(r)), r);
});

Deno.test("careFor 는 판정표 그대로", async () =>
  assertEquals((await careFor(ctx, { state: "red" })).title, CARE.red.t));

Deno.test("concernIngredients: 고민 글에서 고민과 성분", () => {
  const r = concernIngredients(ctx, { concern: "모공이 넓어요" });
  assertEquals(r.concerns, ["pore"]);
  assert(r.ingredients.length > 0);
});

Deno.test("searchEvidence 는 query 임베딩으로 찾는다", async () => {
  const kinds: string[] = [];
  const spy: Embedder = (texts, kind) => {
    kinds.push(kind);
    return fake(texts, kind);
  };
  const [va, vb] = await fake([
    "PDRN 상처 회복 임상",
    "나이아신아마이드 미백 근거",
  ], "passage");
  const docs = [
    {
      id: "a#0",
      docId: "a",
      kind: "paper",
      title: "A",
      url: "https://a",
      content: "PDRN 상처 회복 임상",
      similarity: 0,
      vec: va,
    },
    {
      id: "b#0",
      docId: "b",
      kind: "law",
      title: "B",
      url: "https://b",
      content: "나이아신아마이드 미백 근거",
      similarity: 0,
      vec: vb,
    },
  ];
  const c = ctxWith({ docs, embed: spy });
  const r = await searchEvidence(c, { query: "나이아신아마이드 미백 근거" });
  assertEquals(r.hits[0].docId, "b");
  assert(Math.abs(r.hits[0].similarity - 1) < 1e-9);
  assertEquals(kinds, ["query"]);
  const onlyPaper = await searchEvidence(c, {
    query: "나이아신아마이드 미백 근거",
    kinds: ["paper"],
  });
  assertEquals(onlyPaper.hits.map((h) => h.docId), ["a"]);
});

Deno.test("fakeEmbedder 는 결정적이고 2048 차원", async () => {
  const [a, b] = await fake(["같은 글", "같은 글"], "query");
  assertEquals(a.length, 2048);
  assertEquals(a, b);
});

Deno.test("makeTools: 이름 8개, 부르면 progress 를 보내고 JSON 글을 돌려준다", async () => {
  const sent: unknown[] = [];
  const tools = makeTools({ ...ctx, writer: (c) => sent.push(c) });
  assertEquals(tools.map((t) => t.name), [
    "concernIngredients",
    "searchEvidence",
    "findProducts",
    "findCategory",
    "getProduct",
    "checkRoutine",
    "checkIngredients",
    "careFor",
  ]);
  const fp = tools.find((t) => t.name === "findProducts")!;
  const out = await fp.invoke({
    ingredient: "나이아신아마이드",
    category: "세럼",
  });
  assertEquals(
    JSON.parse(out as string).groups[0].known[0].id,
    "A000000225217",
  );
  assertEquals(sent, [{ type: "progress", data: { tool: "findProducts" } }]);
});

Deno.test("makeTools: 저장소·임베딩 오류는 모델·화면에 일반 안내 JSON, 자세한 내용은 서버 로그에만", async () => {
  const store = memoryStore(PRODUCTS);
  store.products = () => Promise.reject(new Error("products 읽기 실패: relation secret_table does not exist"));
  const broken: Embedder = () => Promise.reject(new Error("NVIDIA 임베딩 실패: HTTP 401 key=abc"));
  const logged: string[] = [];
  const orig = console.error;
  console.error = (...a: unknown[]) => logged.push(a.map(String).join(" "));
  try {
    const tools = makeTools({ ...ctx, store, embed: broken });
    const fc = await tools.find((t) => t.name === "findCategory")!.invoke({ category: "세럼" });
    const se = await tools.find((t) => t.name === "searchEvidence")!.invoke({ query: "PDRN" });
    for (const out of [fc, se]) {
      assertEquals(JSON.parse(out as string), { error: "데이터를 불러오지 못했어요" });
      assert(!String(out).includes("secret_table") && !String(out).includes("401"));
    }
  } finally {
    console.error = orig;
  }
  assert(logged.some((l) => l.includes("findCategory") && l.includes("secret_table")), logged.join("\n"));
  assert(logged.some((l) => l.includes("searchEvidence") && l.includes("401")), logged.join("\n"));
});

Deno.test("careFor 는 처치 상태에 맞는 허가 약을 같이 준다(빨갛게 올라옴 → 과산화벤조일)", async () => {
  const drugs = [
    { id: "1", name: "파티마겔2.5%(가수과산화벤조일)", company: "제약사", ingredients: "가수과산화벤조일", efficacy: "심상성 여드름", class: "일반의약품" as const },
    { id: "2", name: "마데카솔연고(센텔라정량추출물)", company: "제약사", ingredients: "센텔라정량추출물", efficacy: "상처", class: "일반의약품" as const },
  ];
  const c = { ...ctx, store: memoryStore(PRODUCTS, [], { rules: RULES, shelf: [] }, drugs) };
  assertEquals((await careFor(c, { state: "red" })).drugs.map((d) => d.name), ["파티마겔2.5%(가수과산화벤조일)"]);
  assertEquals((await careFor(c, { state: "popped" })).drugs.map((d) => d.name), ["마데카솔연고(센텔라정량추출물)"]);
  assertEquals((await careFor(c, { state: "pus" })).drugs, []);
});

Deno.test("checkIngredients: 붙여 넣은 전성분을 사용자 기준으로 판정한다", async () => {
  const { checkIngredients } = await import("./tools.ts");
  const r = checkIngredients(ctx, { text: "전성분: 정제수, 글리세린, 나이아신아마이드(5%), 향료, 리모넨" });
  assertEquals(r.count, 5);
  assertEquals(r.level, "out");
  assertEquals(r.found.map((f) => f.rule), ["frag"]);
  assertEquals(r.found[0].items, ["향료", "리모넨"]);
  assertEquals(r.amounts, { "나이아신아마이드": 5 });
  assertEquals(checkIngredients(ctx, { text: "이 제품 어때요" }).level, null);
});
