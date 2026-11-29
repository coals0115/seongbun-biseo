import { assertEquals } from "jsr:@std/assert@1";
import { type Drug, drugsForCare } from "./care_drugs.ts";

const d = (id: string, name: string, ingredients: string, efficacy: string): Drug => ({
  id, name, company: "회사", ingredients, efficacy, class: "일반의약품",
});
const DRUGS = [
  d("1", "파티마겔2.5%(가수과산화벤조일)", "가수과산화벤조일", "심상성 여드름(보통여드름)"),
  d("2", "애크린외용액(살리실산)", "살리실산", "여드름 치료"),
  d("3", "마데카솔연고(센텔라정량추출물)", "센텔라정량추출물", "상처, 피부궤양"),
  d("4", "복합마데카솔연고", "센텔라정량추출물, 히드로코르티손아세테이트, 네오마이신황산염", "2차 감염된 피부질환"),
  d("5", "후시딘연고(퓨시드산나트륨)", "퓨시드산나트륨", "농피증, 감염 상처"),
  d("6", "후시딘연고(퓨시드산나트륨)", "퓨시드산나트륨", "중복 이름"),
];

Deno.test("빨갛게 올라옴은 과산화벤조일 여드름 약만", () => {
  assertEquals(drugsForCare("red", DRUGS).map((x) => x.id), ["1"]);
});

Deno.test("좁쌀은 처방 없이 사는 여드름 외용제 전부(이름 순)", () => {
  assertEquals(drugsForCare("white", DRUGS).map((x) => x.id), ["2", "1"]);
});

Deno.test("이미 짰음은 센텔라 단일과 퓨시드산, 복합(스테로이드)은 빼고 같은 이름은 하나만", () => {
  assertEquals(drugsForCare("popped", DRUGS).map((x) => x.id), ["3", "5"]);
});

Deno.test("고름·깊고 아픔은 약 목록이 없다", () => {
  assertEquals(drugsForCare("pus", DRUGS), []);
  assertEquals(drugsForCare("deep", DRUGS), []);
});
