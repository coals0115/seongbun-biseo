// 수집한 전성분 문자열을 성분 이름 하나씩으로 정리한다. 판정은 정확히 같은 이름만 맞추므로
// 별표·함량 꼬리·머리말이 붙어 있으면 착향제를 놓친다. 수집 스크립트(계획 2)도 이걸 쓴다.

/** 공백으로 나눈 조각이 이만큼 이상이면 전성분 여러 개를 공백으로 이어 붙인 것으로 본다.
 * 띄어 쓴 성분 이름은 실데이터에서 많아야 3조각이다(「라미나리아 오크롤레우카추출물」) */
const SPACE_LIST_MIN = 5;
/** 빗금이 이만큼 이상이면 빗금으로 이어 붙인 전성분이다. 빗금 든 성분 이름은 많아야 3개다 */
const SLASH_LIST_MIN = 6;

const AMOUNT = "[\\d.,]+\\s*(?:%|ppm|ppb|IU/g)";
const AMOUNT_PAREN = new RegExp(`\\s*\\(\\s*${AMOUNT}\\s*\\)\\s*$`, "i");
const AMOUNT_TAIL = new RegExp(`\\s+(?:함량\\s*:?\\s*)?${AMOUNT}\\s*$`, "i");

function stripAmount(s: string): string {
  return s.replace(AMOUNT_PAREN, "").replace(AMOUNT_TAIL, "");
}

/** 조각 하나: 별표 설명 → 콜론 머리말 → 앞뒤 군더더기 순으로 뗀다 */
function tidy(s: string): string {
  let t = s.trim().replace(/^\*+\s*/, "");
  const star = t.indexOf("*");
  if (star >= 0) t = t.slice(0, star); // 「글리세린*」, 「펙틴*3X RETINOL COMPLEX …」
  const colon = Math.max(t.lastIndexOf(":"), t.lastIndexOf("："));
  if (colon >= 0) t = t.slice(colon + 1); // 「세럼: 정제수」, 「1) 모로칸로즈:수크로오스」
  return t.replace(/^[\s"'“”●※\[\]#.\-]+/, "").replace(/[\s"'“”\[\]\/.,+]+$/, "");
}

function split(s: string): string[] {
  const t = tidy(s);
  if (!t) return [];
  let parts = [t];
  if (t.split(/\s+/).length >= SPACE_LIST_MIN) parts = t.split(/\s+/);
  else if ((t.match(/\//g) ?? []).length >= SLASH_LIST_MIN) parts = t.split("/");
  return parts.map((x) => stripAmount(x.trim()).trim()).map((x) => x.replace(/[\/.,+]+$/, "")).filter(Boolean);
}

/** 전성분 목록 정리: @·대괄호 머리말로 나누고, 이어 붙인 긴 목록을 나누고, 별표·함량 꼬리를 떼고, 처음 나온 순서로 중복을 뺀다 */
export function cleanInci(list: string[]): string[] {
  const out: string[] = [];
  for (const raw of list) {
    for (const piece of raw.normalize("NFC").split("@")) {
      for (const seg of piece.split(/\[[^\]]*\]/)) out.push(...split(seg));
    }
  }
  return [...new Set(out)];
}
