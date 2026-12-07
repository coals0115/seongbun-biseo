// 화면 글 다듬기: 조사 맞추기, 어려운 낱말에 쉬운 말 붙이기

/** 받침에 맞춰 「이/가」를 붙인다 */
export function withIGa(word: string): string {
  const code = word.charCodeAt(word.length - 1) - 0xac00;
  if (code < 0 || code > 11171) return word + "이(가)";
  return word + (code % 28 === 0 ? "가" : "이");
}

/**
 * 근거 글에 나오는 어려운 낱말 → 괄호로 붙일 쉬운 말. 긴 낱말을 먼저 본다(「위약 대조」의 「위약」).
 * 데이터 원문(근거 표)은 그대로 두고 화면에서만 붙인다. 한 낱말이 다른 낱말 안에 들어가지 않게 고른다
 * (두 풀이가 같은 자리에 겹쳐 붙는다). 「초록」은 색 이름과 헷갈리지 않게 「초록에」만 잡는다
 */
const HARD: [RegExp, string][] = [
  [/코크란 고찰/, "여러 연구를 모아 평가한 국제 검토"],
  [/체계적 고찰/, "정해진 방법으로 연구를 빠짐없이 모아 본 검토"],
  [/문헌고찰/, "나온 논문을 모아 본 검토"],
  [/메타분석/, "여러 시험을 묶은 분석"],
  [/이중맹검/, "누가 무엇을 바르는지 모르게 한"],
  [/무작위/, "사람을 제비뽑기로 나눈"],
  [/반얼굴/, "얼굴 반쪽씩 다르게 바른"],
  [/공개 시험/, "비교 없이 다 알고 쓴 시험"],
  [/3상 시험/, "허가 전에 많은 사람에게 하는 마지막 시험"],
  [/위약/, "성분 없는 가짜 약"],
  [/대조군/, "비교하려고 그 성분을 안 쓴 사람들"],
  [/기제 크림|기제/, "그 성분만 뺀 같은 제품"],
  [/병변/, "피부에 이상이 생긴 자리"],
  [/홍반/, "붉어짐"],
  [/호전율/, "나아진 사람의 비율"],
  [/유의하지 않았어요/, "우연과 구별되지 않았어요"],
  [/유의한/, "우연이라고 보기 어려운"],
  [/표본 수/, "시험에 참여한 사람 수"],
  [/초록(?=에)/, "논문 요약"],
];

/**
 * 성분 이름을 화면에 적는 꼴: 사람이 부르는 이름을 앞에, 전성분 표기는 괄호로. 「살리실산(살리실릭애씨드)」.
 * 흔한 이름이 따로 없으면 전성분 표기 그대로다. `common` 은 코어의 commonNameOf 결과를 넘긴다
 */
export function ingLabel(inci: string, common: string | null | undefined): string {
  return common ? `${common}(${inci})` : inci;
}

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
