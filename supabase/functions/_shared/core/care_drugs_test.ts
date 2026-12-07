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
  // 효능 글에 「여드름」이 들어 있지만 좁쌀 처치와 상관없는 약들(2026-12-07 점검에서 좁쌀 목록에 섞여 나왔다)
  d("7", "네오시덤연고(퓨시드산나트륨)", "퓨시드산나트륨", "농피증, 감염성 여드름"),
  d("8", "노스카나겔", "헤파린나트륨, 알란토인, 덱스판테놀", "여드름 흉터, 수술 흉터"),
  d("9", "더마그램아젤릭크림(아젤라산)", "아젤라산", "심상성여드름(보통여드름)"),
  d("10", "물리나겔", "L-멘톨, 살리실산글리콜, 프레드니솔론아세테이트", "벌레 물린 데, 여드름"),
];

Deno.test("빨갛게 올라옴은 과산화벤조일 여드름 약만", () => {
  assertEquals(drugsForCare("red", DRUGS).map((x) => x.id), ["1"]);
});

Deno.test("좁쌀은 살리실산·과산화벤조일 여드름 외용제만(이름 순). 항생제 연고·흉터 겔·아젤라산·살리실산글리콜은 아니다", () => {
  assertEquals(drugsForCare("white", DRUGS).map((x) => x.id), ["2", "1"]);
});

Deno.test("이미 짰음은 센텔라 단일과 퓨시드산, 복합(스테로이드)은 빼고 같은 이름은 하나만", () => {
  assertEquals(drugsForCare("popped", DRUGS).map((x) => x.id), ["7", "3", "5"]);
});

Deno.test("고름·깊고 아픔은 약 목록이 없다", () => {
  assertEquals(drugsForCare("pus", DRUGS), []);
  assertEquals(drugsForCare("deep", DRUGS), []);
});
