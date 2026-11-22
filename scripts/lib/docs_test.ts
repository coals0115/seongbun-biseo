import { assertEquals } from "jsr:@std/assert@1";
import { chunk, lawFrom, papersFrom, pmidsFromCsv } from "./docs.ts";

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
