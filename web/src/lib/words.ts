// 화면 글 다듬기: 조사 맞추기, 어려운 낱말에 쉬운 말 붙이기

/** 받침에 맞춰 「이/가」를 붙인다 */
export function withIGa(word: string): string {
  const code = word.charCodeAt(word.length - 1) - 0xac00;
  if (code < 0 || code > 11171) return word + "이(가)";
  return word + (code % 28 === 0 ? "가" : "이");
}

/** 근거 글에 나오는 어려운 낱말 → 괄호로 붙일 쉬운 말. 긴 낱말을 먼저 본다(「위약 대조」의 「위약」) */
const HARD: [RegExp, string][] = [
  [/코크란 고찰/, "여러 연구를 모아 평가한 국제 검토"],
  [/위약/, "성분 없는 가짜 약"],
  [/대조군/, "비교하려고 그 성분을 안 쓴 사람들"],
  [/병변/, "피부에 이상이 생긴 자리"],
];

/**
 * 한 화면에서 처음 나오는 어려운 낱말 뒤에 쉬운 말을 괄호로 붙인다. 문장의 사실 내용은 그대로다.
 * 화면을 그릴 때마다 `glosser()` 를 새로 만들어, 글이 나오는 순서대로 부른다
 */
export function glosser(): (text: string) => string {
  const seen = new Set<number>();
  return (text) => {
    let out = text;
    HARD.forEach(([re, easy], i) => {
      if (seen.has(i)) return;
      const m = re.exec(out);
      if (!m) return;
      seen.add(i);
      const at = m.index + m[0].length;
      out = `${out.slice(0, at)}(${easy})${out.slice(at)}`;
    });
    return out;
  };
}
