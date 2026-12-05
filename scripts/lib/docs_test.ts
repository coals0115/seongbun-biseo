import { assertEquals } from "jsr:@std/assert@1";
import { chunk, lawFrom, papersFrom, pmidsFromCsv, pruneDecision, type ServiceData, serviceFrom, staleIds, withEmbedding } from "./docs.ts";

Deno.test("초록 없는 논문은 건너뛴다", () => {
  const r = papersFrom({ "1": { title: "T", abstract: "A", journal: "J", year: "2020" }, "2": null, "3": { title: "T3", abstract: "", journal: "", year: "" } });
  assertEquals(r.docs.map((d) => d.id), ["pmid-1"]);
  assertEquals(r.skipped, ["2", "3"]);
  assertEquals(r.docs[0].text, "T\n\nA");
  assertEquals(r.docs[0].url, "https://pubmed.ncbi.nlm.nih.gov/1/");
});
Deno.test("긴 조문은 문단으로 나누고 조각마다 제목·출처가 같다", () => {
  const doc = { id: "law-x", kind: "law" as const, title: "제목", url: "u", pmid: null, text: ("가".repeat(700) + "\n\n").repeat(3) };
  const rows = chunk(doc, 1200);
  assertEquals(rows.length, 3);
  assertEquals(rows.every((r) => r.title === "제목" && r.url === "u"), true);
  assertEquals(rows.map((r) => r.id), ["law-x#0", "law-x#1", "law-x#2"]);
  assertEquals(rows.map((r) => r.chunk), [0, 1, 2]);
  assertEquals(rows.every((r) => r.doc_id === "law-x"), true);
});
Deno.test("한 문단이 길면 문장 경계로 자른다", () => {
  const doc = { id: "p", kind: "paper" as const, title: "t", url: "u", pmid: "9", text: ("나".repeat(500) + ". ").repeat(5) };
  const rows = chunk(doc, 1200);
  assertEquals(rows.length > 1, true);
  assertEquals(rows.every((r) => r.content.length <= 1200 && r.pmid === "9"), true);
});
Deno.test("lawFrom 은 law 문서로 바꾼다", () => {
  const d = lawFrom([{ id: "law-a", title: "T", url: "u", text: "x" }]);
  assertEquals(d, [{ id: "law-a", kind: "law", title: "T", url: "u", pmid: null, text: "x" }]);
});
Deno.test("CSV 에서 PMID 만 뽑는다(따옴표·URL 제외)", () => {
  const csv = '성분,제목,PMID 또는 URL,연도\n가,"a, b",PMID 123,2020\n나,c,https://x.y/z,2021\n다,d,PMID 456,2022\n';
  assertEquals(pmidsFromCsv(csv), ["123", "456"]);
});

Deno.test("이번에 넣지 않은 paper·law·service 조각 id 를 고른다", () => {
  const existing = [
    { id: "pmid-1#0", kind: "paper" },
    { id: "pmid-1#1", kind: "paper" },
    { id: "law-a#0", kind: "law" },
    { id: "svc-1#0", kind: "service" },
    { id: "svc-2#0", kind: "service" },
  ];
  assertEquals(staleIds(existing, new Set(["pmid-1#0", "law-a#0", "svc-2#0"])), ["pmid-1#1", "svc-1#0"]);
});

const svcData: ServiceData = {
  TOPIC: {
    pdrn: {
      name: "PDRN", alias: "소듐디엔에이", line: "연어 DNA 조각이에요.", home: [1, "바르면 근거 거의 없음"],
      rows: [["주사 · 상처 회복", 3, "완전 회복 37.3% vs 위약 18.9%", "RCT 216명"], ["고농도", 2, "예시 문구", "예시"]],
      sum: "마케팅 비중이 커요.",
    },
  },
  COMBO: [{ id: "vc-nia", a: "vc", b: "nia", claim: "같이 쓰면 효과가 없다", act: "같이 써도 돼요", type: "효과 감소", ev: "none", say: "연구를 못 찾았어요.", src: "원출처 미확인" }],
  CARE: { pus: { t: "고름이 올라옴", d: "노란 머리", steps: [["짜지 않기", "오래가요"]], dont: "바늘", asks: [] } },
  ING: { 라놀린: ["보습 성분이에요.", "Draelos 2006", 1] },
  EV: { none: "근거 없음" },
  ACTN: { vc: "비타민C", nia: "나이아신아마이드" },
};

Deno.test("serviceFrom 은 주제·같이 쓰기·처치·성분을 service 문서로 만든다", () => {
  const docs = serviceFrom(svcData);
  assertEquals(docs.map((d) => d.id), ["svc-topic-pdrn", "svc-combo-vc-nia", "svc-care-pus", "svc-ing-라놀린"]);
  assertEquals(docs.every((d) => d.kind === "service" && d.pmid === null), true);
  const topic = docs[0];
  assertEquals(topic.url, "https://seongbun-biseo.vercel.app/topic/pdrn");
  assertEquals(topic.text.includes("바르면 근거 거의 없음"), true);
  assertEquals(topic.text.includes("37.3% vs 위약 18.9% (출처: RCT 216명)"), true);
  assertEquals(docs[1].text.includes("판정: 근거 없음"), true);
  // 제목에 주장을 쓰지 않는다(출처 줄이 답과 반대 말처럼 읽힘)
  assertEquals(docs[1].title, "같이 쓰기 근거: 비타민C + 나이아신아마이드 (성분 비서)");
  assertEquals(docs[3].text, "라놀린: 보습 성분이에요. 근거 수준: 근거 거의 없음. (출처: Draelos 2006)");
});

Deno.test("serviceFrom 은 예시 문구 행을 근거로 넣지 않는다", () => {
  const topic = serviceFrom(svcData)[0];
  assertEquals(topic.text.includes("예시"), false);
  assertEquals(topic.text.includes("고농도"), false);
});

const row = { id: "p#0", doc_id: "p", kind: "paper" as const, title: "t", url: "u", pmid: "1", chunk: 0, content: "새 본문" };

Deno.test("--no-embed 에서 본문이 바뀐 행은 embedding 을 null 로 보낸다", () => {
  assertEquals(withEmbedding(row, null, new Map([["p#0", "옛 본문"]])), { ...row, embedding: null });
});

Deno.test("--no-embed 에서 본문이 같거나 새 행이면 embedding 을 보내지 않는다", () => {
  assertEquals("embedding" in withEmbedding(row, null, new Map([["p#0", "새 본문"]])), false);
  assertEquals("embedding" in withEmbedding(row, null, new Map()), false);
});

Deno.test("벡터가 있으면 embedding 으로 보낸다", () => {
  assertEquals(withEmbedding(row, [0.5, 1], new Map()).embedding, "[0.5,1]");
});

Deno.test("넣은 행이 없으면 지우지 않는다", () => {
  const d = pruneDecision({ ingested: 0, existing: 10, stale: 10, force: false });
  assertEquals(d, { prune: false, reason: "넣은 조각이 0개" });
});

Deno.test("기존 행의 30% 넘게 지우게 되면 멈춘다", () => {
  assertEquals(pruneDecision({ ingested: 5, existing: 10, stale: 5, force: false }).prune, false);
});

Deno.test("10% 만 지우면 지운다", () => {
  assertEquals(pruneDecision({ ingested: 9, existing: 10, stale: 1, force: false }), { prune: true });
});

Deno.test("--force-prune 이면 빈 입력·대량 삭제도 지운다", () => {
  assertEquals(pruneDecision({ ingested: 5, existing: 10, stale: 5, force: true }), { prune: true });
  assertEquals(pruneDecision({ ingested: 0, existing: 10, stale: 10, force: true }), { prune: true });
});
