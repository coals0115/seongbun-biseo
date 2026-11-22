import { assertEquals } from "@std/assert";
import { fakeEmbedder } from "./lib/embed.ts";
import type { Embedder } from "./lib/embed.ts";
import { ASK_OPTIONS, CARE } from "../_shared/core/mod.ts";
import { classify, DERM_PATTERNS, readAskAnswer, ROUTE_EXAMPLES, safetyRoute } from "./router.ts";
import type { Route } from "./router.ts";

const deps = { embed: fakeEmbedder() };

Deno.test("처방약 이름은 무조건 피부과", async () => {
  assertEquals((await classify([{ role: "user", text: "트레티노인 크림 같이 써도 돼?" }], deps)).route, "derm");
});
Deno.test("위험 신호는 무조건 피부과", async () => {
  assertEquals((await classify([{ role: "user", text: "턱에 난 게 깊고 아파요" }], deps)).layer, 1);
});
Deno.test("되묻기 답을 읽는다", async () => {
  const r = await classify([
    { role: "user", text: "턱에 뭐 났어" },
    { role: "assistant", text: "어떤 모양인가요?" },
    { role: "user", text: CARE.red.t },
  ], deps);
  assertEquals([r.route, r.state], ["trouble", "red"]);
});
Deno.test("되묻기 답 「깊고 아픔」은 피부과", async () => {
  const r = await classify([
    { role: "user", text: "턱에 뭐 났어" },
    { role: "assistant", text: "어떤 모양인가요?" },
    { role: "user", text: CARE.deep.t },
  ], deps);
  assertEquals([r.route, r.layer], ["derm", 1]);
  assertEquals(readAskAnswer([{ role: "user", text: CARE.deep.t }]), "derm");
});
Deno.test("readAskAnswer: 마지막 user 글만 보고, 라벨이 아니면 null", () => {
  assertEquals(readAskAnswer([{ role: "user", text: CARE.red.t }, { role: "assistant", text: "네" }]), "red");
  assertEquals(readAskAnswer([{ role: "user", text: CARE.red.t }, { role: "user", text: "고마워" }]), null);
  assertEquals(readAskAnswer([{ role: "assistant", text: CARE.red.t }]), null);
  for (const o of ASK_OPTIONS) {
    const a = readAskAnswer([{ role: "user", text: o.label }]);
    assertEquals(a, o.state === "deep" ? "derm" : o.state);
  }
});
Deno.test("예시 문장과 같은 질문은 2층에서 그 길로", async () => {
  const r = await classify([{ role: "user", text: "PDRN 진짜 효과 있어?" }], deps);
  assertEquals([r.route, r.layer], ["evidence", 2]);
});
Deno.test("애매하면 LLM 에게 묻는다", async () => {
  const r = await classify([{ role: "user", text: "음" }], { ...deps, llmRoute: async () => "products" });
  assertEquals([r.route, r.layer], ["products", 3]);
});
Deno.test("LLM 이 null 이면 2층 1등", async () => {
  const r = await classify([{ role: "user", text: "음" }], { ...deps, llmRoute: async () => null });
  assertEquals(r.layer, 3);
});
Deno.test("assistant 글은 분류에 쓰지 않는다", async () => {
  const r = await classify([{ role: "assistant", text: "트레티노인" }, { role: "user", text: "PDRN 진짜 효과 있어?" }], deps);
  assertEquals(r.route, "evidence");
});
Deno.test("사용자 유즈케이스 질문은 각자 길로 간다", async () => {
  const cases: [string, Route][] = [
    ["PDRN 진짜 효과 있어?", "evidence"],
    ["나이아신아마이드 효과 있으면 괜찮은 거 찾아 줘", "products"],
    ["향료 없는 립", "category"],
    ["이거 어때?", "product"],
    ["비타민C랑 레티놀 같이?", "routine"],
    ["여드름 났는데 지금 뭐 발라?", "trouble"],
    ["갈색 자국 없앨 수 있어?", "mark"],
  ];
  for (const [q, route] of cases) {
    assertEquals((await classify([{ role: "user", text: q }], deps)).route, route, q);
  }
});
Deno.test("길마다 예시 6개 이상, 중복 없음", () => {
  for (const [route, list] of Object.entries(ROUTE_EXAMPLES)) {
    if (list.length < 6) throw new Error(`${route} 예시 ${list.length}개`);
  }
  const all = Object.values(ROUTE_EXAMPLES).flat();
  assertEquals(new Set(all).size, all.length);
});
Deno.test("DERM_PATTERNS: 위험 표현 열 가지 이상", () => {
  const risky = [
    "깊고아파요",
    "깊고 아파요",
    "열 나요",
    "열이 나는 것 같아요",
    "고름이 퍼지는 것 같아",
    "얼굴이 부었어요",
    "붓고 열감이 있어요",
    "진물이 나요",
    "자꾸 번져요",
    "일주일 넘게 안 낫네요",
    "흉터가 깊게 남았어요",
    "로아큐탄 먹는 중인데 크림 추천",
    "이소트레티노인 먹고 있어요",
    "스테로이드 연고 발라도 돼?",
    "클린다마이신 바르는데",
    "독시사이클린 복용 중",
    "디페린 같이 써도 되나요",
    "에피듀오 처방받았어요",
    "아다팔렌 처방받았어",
  ];
  for (const t of risky) assertEquals(safetyRoute(t), "derm", t);
  assertEquals(DERM_PATTERNS.length > 0, true);
});
Deno.test("처방약 이름이 있으면 일반 맥락이어도 피부과(의도)", () => {
  assertEquals(safetyRoute("아다팔렌 성분이 뭐야? 궁금해서"), "derm");
});
Deno.test("일반 질문은 안전 규칙에 안 걸린다", () => {
  for (const t of ["PDRN 진짜 효과 있어?", "향료 없는 립", "비타민C랑 레티놀 같이?", "여드름 났는데 지금 뭐 발라?"]) {
    assertEquals(safetyRoute(t), null, t);
  }
});
Deno.test("예시 임베딩 캐시는 임베더 인스턴스마다 따로", async () => {
  let calls = 0;
  const inner = fakeEmbedder();
  const counting: Embedder = (t, k) => {
    if (k === "passage") calls++;
    return inner(t, k);
  };
  const q = [{ role: "user", text: "PDRN 진짜 효과 있어?" }];
  await classify(q, { embed: counting });
  await classify(q, { embed: counting });
  assertEquals(calls, 1);
  // 다른 임베더(차원이 다름)는 자기 캐시를 만든다. 공유하면 차원이 달라 점수가 깨진다
  const r = await classify(q, { embed: fakeEmbedder(64) });
  assertEquals(r.route, "evidence");
});
