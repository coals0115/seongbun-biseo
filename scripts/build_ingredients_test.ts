import { assertEquals } from "jsr:@std/assert";
import { buildRows, cleanDefinition, obfNames, parseObf, splitNames } from "./build-ingredients.ts";

Deno.test("splitNames: 이름 안의 쉼표(자리 번호·N,N-)는 자르지 않는다", () => {
  assertEquals(splitNames("1,2-Hexanediol"), ["1,2-Hexanediol"]);
  assertEquals(splitNames("2,3-Butanediol"), ["2,3-Butanediol"]);
  assertEquals(splitNames("1,2,6-Hexanetriol"), ["1,2,6-Hexanetriol"]);
  assertEquals(splitNames("4,4'-Isopropylidenediphenol/Epichlorohydrin Copolymer"), ["4,4'-Isopropylidenediphenol/Epichlorohydrin Copolymer"]);
  assertEquals(splitNames("2-Bromo-2-Nitropropane-1,3-Diol"), ["2-Bromo-2-Nitropropane-1,3-Diol"]);
  assertEquals(splitNames("N,N-Bis(2-Hydroxyethyl)-p-Phenylenediamine Sulfate"), ["N,N-Bis(2-Hydroxyethyl)-p-Phenylenediamine Sulfate"]);
});

Deno.test("splitNames: 여러 이름을 이은 쉼표에서는 나눈다(식약처 원자료 모양)", () => {
  assertEquals(splitNames("Citrus Nobilis (Mandarin Orange) Peel Oil,CITRUS NOBILIS PEEL OIL EXPRESSED"), ["Citrus Nobilis (Mandarin Orange) Peel Oil", "CITRUS NOBILIS PEEL OIL EXPRESSED"]);
  assertEquals(splitNames("Flavor,Fragrance,perfume,Parfum,Aroma"), ["Flavor", "Fragrance", "perfume", "Parfum", "Aroma"]);
  assertEquals(splitNames("CI 77480,Gold"), ["CI 77480", "Gold"]);
  assertEquals(splitNames("Iron Oxide Red,Ferric Oxide,CI 77491"), ["Iron Oxide Red", "Ferric Oxide", "CI 77491"]);
  assertEquals(splitNames("Phloxine B,CI 45410"), ["Phloxine B", "CI 45410"]);
  assertEquals(splitNames("rh-Oligopeptide-1,Human Oligopeptide-1"), ["rh-Oligopeptide-1", "Human Oligopeptide-1"]);
  // 이명
  assertEquals(splitNames("폴리소르베이트20,폴리솔베이트 20"), ["폴리소르베이트20", "폴리솔베이트 20"]);
  assertEquals(splitNames("1,5-나프탈렌다이올,1,5-나프탈렌디올"), ["1,5-나프탈렌다이올", "1,5-나프탈렌디올"]);
  assertEquals(splitNames("N,N-비스(2-하이드록시에틸)-p-페닐렌다이아민설페이트,황산N,N-비스(2-하이드록시에틸)-P-페닐렌디아민"), ["N,N-비스(2-하이드록시에틸)-p-페닐렌다이아민설페이트", "황산N,N-비스(2-하이드록시에틸)-P-페닐렌디아민"]);
  assertEquals(splitNames("비스-헤마폴리(1,4-부탄디올)-9^비스-에이치이엠에이폴리(1,4-부타네디올)-9"), ["비스-헤마폴리(1,4-부탄디올)-9", "비스-에이치이엠에이폴리(1,4-부타네디올)-9"]);
  assertEquals(splitNames(""), []);
});

Deno.test("obfNames: 「, 」로 이은 다른 이름은 나누고 이름 안 쉼표는 둔다(Open Beauty Facts 파일 모양)", () => {
  assertEquals(obfNames(" 1,2-HEXANEDIOL"), ["1,2-HEXANEDIOL"]);
  assertEquals(obfNames(" 2\\,3\\,6-TRIMETHYLCYCLOHEXYLMETHYL ACETATE"), ["2,3,6-TRIMETHYLCYCLOHEXYLMETHYL ACETATE"]);
  assertEquals(obfNames(" BETA,4-DIMETHYL-3-CYCLOHEXENE-1-PROPANAL"), ["BETA,4-DIMETHYL-3-CYCLOHEXENE-1-PROPANAL"]);
  assertEquals(obfNames(" AQUA, water, aqua / water, H2O, dihydrogen monoxide"), ["AQUA", "WATER", "AQUA / WATER", "H2O", "DIHYDROGEN MONOXIDE"]);
  assertEquals(obfNames(" TOCOPHEROL, vitamin E"), ["TOCOPHEROL", "VITAMIN E"]);
  // 대문자뿐인 조각이 잇따르면 CosIng 이름 하나다
  assertEquals(obfNames(" N, N-BIS(2-HYDROXYETHYL)-P-PHENYLENEDIAMINE SULFATE"), ["N,N-BIS(2-HYDROXYETHYL)-P-PHENYLENEDIAMINE SULFATE"]);
  assertEquals(obfNames(" CINNAMOMUM CAMPHORA WOOD OIL, DECAMPHORISED"), ["CINNAMOMUM CAMPHORA WOOD OIL,DECAMPHORISED"]);
});

const OBF = `en: 1-METHYL-1\\,3-CYCLOHEXADIENE
inci_functions:en: en:perfuming

en: 1,2-HEXANEDIOL
cas:en: 6920-22-5
inci_functions:en: en:solvent

en: 2,3-BUTANEDIOL
inci_functions:en: en:humectant, en:solvent

en: fragrance
inci_functions:en: en:perfuming

en: AQUA, water
inci_functions:en: en:solvent

en: N, N-BIS(2-HYDROXYETHYL)-P-PHENYLENEDIAMINE SULFATE
inci_functions:en: en:hair-dyeing
`;

Deno.test("parseObf: 쉼표 든 이름을 조각내 엉뚱한 기능에 잇지 않는다", () => {
  const obf = parseObf(OBF);
  assertEquals(obf.get("1,2-HEXANEDIOL"), ["solvent"]);
  assertEquals(obf.get("1"), undefined);
  assertEquals(obf.get("2-HEXANEDIOL"), undefined);
  assertEquals(obf.get("WATER"), ["solvent"]);
  assertEquals(obf.get("N,N-BIS(2-HYDROXYETHYL)-P-PHENYLENEDIAMINE SULFATE"), ["hair-dyeing"]);
});

Deno.test("buildRows: 1,2-헥산다이올의 영문명·하는 일이 맞고 잘린 이름 행이 없다", () => {
  const { rows, dropped } = buildRows(
    [
      ["1,2-헥산다이올", "1,2-Hexanediol", null, "이 원료는 다음의 구조식을 갖는 유기화합물이다.", "1,2-헥산디올"],
      ["2,3-부탄다이올", "2,3-Butanediol", null, "이 원료는 다음의 구조를 갖는 유기화합물이다.", null],
      ["N,N-비스(2-히드록시에틸)-p-페닐렌디아민설페이트", "N,N-Bis(2-Hydroxyethyl)-p-Phenylenediamine Sulfate", null, "이 원료는 치환된 방향족 아민이다.", "황산N,N-비스(2-히드록시에칠)-P-페닐렌디아민"],
      ["향료", "Flavor,Fragrance,perfume,Parfum,Aroma", null, "향을 내는 물질이다.", null],
      ["정제수", "Water", "7732-18-5", "정제한 물이다.", null],
      ["금", "CI 77480,Gold", null, "이 원료는 금속원소이다.", null],
    ],
    parseObf(OBF),
  );
  const by = new Map(rows.map((r) => [r.name, r]));
  assertEquals(by.get("1,2-헥산다이올"), { name: "1,2-헥산다이올", en: "1,2-Hexanediol", purpose: "용제", definition: "이 원료는 유기화합물이다.", cas: null, source: "식품의약품안전처 화장품 원료성분정보 · 하는 일은 EU CosIng" });
  assertEquals(by.get("1,2-헥산디올")?.en, "1,2-Hexanediol");
  assertEquals(by.get("2,3-부탄다이올")?.en, "2,3-Butanediol");
  assertEquals(by.get("2,3-부탄다이올")?.purpose, "보습제, 용제");
  assertEquals(by.get("N,N-비스(2-히드록시에틸)-p-페닐렌디아민설페이트")?.purpose, "염모제");
  // 원자료 순서 그대로 첫 이름을 보여 주고, 하는 일은 뒤 이름(Fragrance)으로도 찾는다
  assertEquals(by.get("향료")?.en, "Flavor");
  assertEquals(by.get("향료")?.purpose, "착향제");
  assertEquals(by.get("금")?.en, "CI 77480");
  assertEquals(rows.map((r) => r.name).sort(), ["1,2-헥산다이올", "1,2-헥산디올", "2,3-부탄다이올", "N,N-비스(2-히드록시에틸)-p-페닐렌디아민설페이트", "금", "정제수", "향료", "황산N,N-비스(2-히드록시에칠)-P-페닐렌디아민"].sort());
  assertEquals(dropped, []);
});

Deno.test("buildRows: 숫자뿐인 이름·영문명 행은 빼고 센다. 글자 없는 영문명은 비운다", () => {
  const { rows, dropped } = buildRows(
    [
      ["1", "One", null, "잘린 이름", null],
      ["어떤추출물", "2", null, "영문명이 잘린 행", null],
      ["다른추출물", "Some Extract", null, "이명이 잘린 행", "4,N"],
      ["또다른추출물", "-", null, "영문명 칸이 빈 표시인 행", null],
    ],
    new Map(),
  );
  assertEquals(rows.map((r) => [r.name, r.en]), [["다른추출물", "Some Extract"], ["또다른추출물", null]]);
  assertEquals(dropped.length, 4);
});

Deno.test("buildRows: 띄어 쓴 표준명은 붙여 쓴 이름으로도 한 행을 더 넣는다", () => {
  const { rows, squashed } = buildRows(
    [
      ["클로렐라 불가리스추출물", "Chlorella Vulgaris Extract", null, "이 원료는 조류의 일종인 Chlorella vulgaris에서 추출한 것이다.", "바코파 몬니에라추출물"],
      ["라미나리아오크롤레우카추출물", "Laminaria Extract", null, "이미 붙여 쓴 이름이 있는 경우", null],
      ["라미나리아 오크롤레우카추출물", "Laminaria Ochroleuca Extract", null, "띄어 쓴 이름", null],
      ["소듐아세틸에스에이치-올리고펩타\n이드-195", "X Peptide", null, "표준명 가운데 줄바꿈", null],
    ],
    new Map(),
  );
  const by = new Map(rows.map((r) => [r.name, r]));
  assertEquals(by.get("클로렐라불가리스추출물"), { ...by.get("클로렐라 불가리스추출물")!, name: "클로렐라불가리스추출물" });
  assertEquals(by.has("바코파몬니에라추출물"), true);
  assertEquals(by.get("라미나리아오크롤레우카추출물")?.definition, "이미 붙여 쓴 이름이 있는 경우");
  assertEquals(by.has("소듐아세틸에스에이치-올리고펩타이드-195"), true);
  assertEquals(squashed, 2);
});

Deno.test("cleanDefinition: 태그와 구조식 그림을 가리키는 말을 지운다", () => {
  const cases: [string, string | null][] = [
    ["이 원료는 다음의 구조를 갖는 유기화합물이다.", "이 원료는 유기화합물이다."],
    ["이 원료는 다음의 구조식을 갖는 유기화합물이다.", "이 원료는 유기화합물이다."],
    ["이 원료는 다음과 같은 구조식을 갖는 아미노산이다.", "이 원료는 아미노산이다."],
    ["이 원료는 다음 구조식을 갖는 알데하이드이다.", "이 원료는 알데하이드이다."],
    ["이 원료는 다음의 구조를 갖는 다이올이다.", "이 원료는 다이올이다."],
    ["이 원료는 화학적으로 다음의 구조를 갖는 잔텐계 색소이다.", "이 원료는 화학적으로 잔텐계 색소이다."],
    ["이 원료는 글리세린과 스테아릭애씨드의 다이에스터로서 주로 다음의 구조를 갖는다.", "이 원료는 글리세린과 스테아릭애씨드의 다이에스터이다."],
    ["이 원료는 페룰릭애씨드와 에틸알코올의 에스터이며, 다음의 구조를 갖는다.", "이 원료는 페룰릭애씨드와 에틸알코올의 에스터이다."],
    ["이 원료는 메틸알코올 및 니코티닉애씨드의 에스터이다. 다음의 구조를 갖는다.", "이 원료는 메틸알코올 및 니코티닉애씨드의 에스터이다."],
    ["이 원료는 실록세인 중합체이며 m+n이 평균 41이고 o+p가 평균 3인 다음의 구조를 갖는다.", "이 원료는 실록세인 중합체이며 m+n이 평균 41이고 o+p가 평균 3이다."],
    ["이 원료는 갈릭애씨드와 글루코오스를 반응하여 얻은 것으로 다음의 구조를 갖는다. n은 평균 3이다.", "이 원료는 갈릭애씨드와 글루코오스를 반응하여 얻은 것이다. n은 평균 3이다."],
    ["이 원료는 올레익애씨드의 에스터이다. 구조는 다음과 같다.", "이 원료는 올레익애씨드의 에스터이다."],
    ["이 원료는 삼의 씨를 압착하여 얻은 오일이다.\r<BR/>\r<BR/>※ 마약류는 화장품 원료에 사용할 수 없습니다.", "이 원료는 삼의 씨를 압착하여 얻은 오일이다. ※ 마약류는 화장품 원료에 사용할 수 없습니다."],
    ["", null],
    [" <BR/> ", null],
  ];
  for (const [raw, want] of cases) assertEquals(cleanDefinition(raw), want, raw);
});
