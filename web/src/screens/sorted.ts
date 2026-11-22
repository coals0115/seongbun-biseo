import { judge, type Judgement, type Product, type RuleId } from "@core/mod.ts";

/** 프로토타입 sorted: 제외는 맨 뒤, 감점은 그 앞, 같은 판정 안에서는 가격순 */
export function sortedByVerdict(
  ps: Product[],
  on: ReadonlySet<RuleId>,
): { p: Product; j: Judgement }[] {
  return ps.map((p) => ({ p, j: judge(p, on) })).sort((a, b) =>
    Number(a.j.level === "out") - Number(b.j.level === "out") ||
    Number(a.j.level === "cut") - Number(b.j.level === "cut") ||
    a.p.price - b.p.price
  );
}
