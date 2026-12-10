// check 단계의 코드 쪽: 답을 항목으로 나누고, 코드로 알 수 있는 것을 잡고, 걸린 항목만 바꾸거나 뺀다.
// 효과·비교·허락처럼 뜻을 읽어야 하는 것은 확인 모델(prompts.ts CHECK_PROMPT)이 본다
import type { Answer, Problem } from "./answer.ts";
import type { Read } from "./read.ts";

export interface Item {
  item: string;
  text: string;
}

/** 답의 항목. 이름(answer1, product2)이 확인 모델과 다시 쓰기에서 같이 쓰는 손잡이다 */
export function itemsOf(a: Answer): Item[] {
  return [
    { item: "understood", text: a.understood },
    ...a.answers.map((x, i) => ({ item: `answer${i + 1}`, text: `${x.ask}: ${x.verdict} ${x.why}` })),
    { item: "skip", text: a.skip },
    { item: "todo", text: a.todo },
    ...a.products.map((x, i) => ({ item: `product${i + 1}`, text: x.reason })),
    { item: "outOfScopeNote", text: a.outOfScopeNote },
  ].filter((x) => x.text.trim());
}

/** 화면에 나가면 안 되는 말투. [정규식, 다시 쓰기 때 알려 줄 까닭] */
const BANNED: [RegExp, string][] = [
  [/도구\s*(결과|호출)|조회\s*결과|검색\s*결과|판정|rulesOn|goodsNo|(?<![A-Za-z])(pass|cut|applied|findProducts|findCategory|getProduct|searchEvidence|lookupBasics)(?![A-Za-z])/, "내부에서 쓰는 말"],
  [/\d+\s*명|\d+\s*건의?\s*(연구|임상|시험)|메타\s*분석|무작위|대조군|위약|이중\s*맹검/, "연구 설계 설명은 본문에 넣지 않는다"],
  [/\d{2,}\s*개\s*중/, "전체 제품 개수는 말하지 않는다"],
];
/** 켠 기준이 하나도 없을 때 쓰면 안 되는 말. 「안 사도 돼요」, 「피부를 통과하지 못해요」는 괜찮다 */
const NO_RULE_CLAIM = /내\s*기준|(기준|규칙)[은는을를에]?\s*(모두\s*|다\s*)?통과|통과(한|\s*제품|했|예요|이에요)|(?<!안\s*|의)사도\s*(돼|됩|괜찮|좋)/;
/** 연도·퍼센트·가격: 조회 결과나 사용자 글에 있는 숫자만 쓸 수 있다 */
const FIGURE = /(\d+(?:\.\d+)?)\s*(년|%|원)/g;

export interface Facts {
  /** 조회 결과와 사용자 글을 이은 것 */
  pool: string;
  /** 사용자가 켠 기준이나 이번에 뺀 조건이 있나 */
  hasRules: boolean;
}

const plain = (s: string) => s.normalize("NFC").replace(/(\d),(?=\d{3})/g, "$1");

export function codeProblems(a: Answer, facts: Facts): Problem[] {
  const pool = plain(facts.pool);
  const has = (n: string) => new RegExp(`(?<![\\d.])${n.replace(".", "\\.")}(?![\\d]|\\.\\d)`).test(pool);
  return itemsOf(a).flatMap(({ item, text }) => {
    const t = plain(text);
    const banned = BANNED.find(([re]) => re.test(t));
    if (banned) return [{ item, reason: banned[1] }];
    if (!facts.hasRules && NO_RULE_CLAIM.test(t)) return [{ item, reason: "켠 기준이 없는데 기준을 말한다" }];
    const made = [...t.matchAll(FIGURE)].find((m) => !has(m[1]));
    return made ? [{ item, reason: `자료에 없는 수치 ${made[0]}` }] : [];
  });
}

/** 다시 쓴 답에서 걸린 항목만 가져온다. 나머지는 처음 답 그대로 */
export function takeRewritten(old: Answer, next: Answer, problems: Problem[]): Answer {
  const bad = new Set(problems.map((p) => p.item));
  return {
    ...old,
    understood: bad.has("understood") ? next.understood : old.understood,
    answers: old.answers.map((x, i) => bad.has(`answer${i + 1}`) ? next.answers[i] ?? x : x),
    skip: bad.has("skip") ? next.skip : old.skip,
    todo: bad.has("todo") ? next.todo : old.todo,
    products: old.products.map((x, i) =>
      bad.has(`product${i + 1}`) ? { id: x.id, reason: next.products.find((p) => p.id === x.id)?.reason ?? x.reason } : x
    ),
    outOfScopeNote: bad.has("outOfScopeNote") ? next.outOfScopeNote : old.outOfScopeNote,
  };
}

/** 뺀 「되받기」 자리를 읽은 것으로 채운다 */
function understoodFrom(read: Read): string {
  const said = [...read.skin, ...read.concerns, read.reaction].filter(Boolean).join(", ");
  const asked = read.asks.map((x) => x.text).join(", ");
  return said ? `${said} 때문에 물어본 것으로 읽었어요.` : `이렇게 읽었어요: ${asked}`;
}

/**
 * 다시 써도 걸린 항목만 뺀다. 물은 것의 답은 칸을 남기고 모른다고 쓰고(답 전체를 버리지 않는다),
 * 제품 이유는 코드가 조회 결과로 만든 것으로 바꾼다
 */
export function dropItems(
  a: Answer,
  problems: Problem[],
  read: Read,
  unknown: string,
  reasonOf: (id: string) => string,
): { answer: Answer; dropped: string[] } {
  const dropped = itemsOf(a).filter((x) => problems.some((p) => p.item === x.item)).map((x) => x.text);
  const bad = new Set(problems.map((p) => p.item));
  const answers = a.answers.map((x, i) => bad.has(`answer${i + 1}`) ? { ask: x.ask, verdict: unknown, why: "" } : x);
  return {
    dropped,
    answer: {
      ...a,
      understood: bad.has("understood") ? understoodFrom(read) : a.understood,
      answers,
      skip: bad.has("skip") ? "" : a.skip,
      todo: bad.has("todo") ? "" : a.todo,
      products: a.products.map((x, i) => bad.has(`product${i + 1}`) ? { id: x.id, reason: reasonOf(x.id) } : x),
      outOfScopeNote: bad.has("outOfScopeNote") ? "" : a.outOfScopeNote,
    },
  };
}

/** 확인 모델이 낸 항목 이름 가운데 실제로 있는 것만 */
export const knownProblems = (found: Problem[], items: Item[]): Problem[] =>
  found.filter((p) => items.some((x) => x.item === p.item));
