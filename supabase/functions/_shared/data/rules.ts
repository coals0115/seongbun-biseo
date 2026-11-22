import data from "./prototype.json" with { type: "json" };

export type RuleId = "frag" | "come" | "alc" | "talc" | "ster";

export interface Rule {
  id: RuleId;
  label: string;
  sub: string;
  kind: "out" | "cut";
  hits: string[];
  locked: boolean;
}

type RawRule = Omit<Rule, "locked"> & { on?: boolean };

function toRules(raw: RawRule[], locked: boolean): Rule[] {
  return raw.map(({ id, label, sub, kind, hits }) => ({ id, label, sub, kind, hits, locked }));
}

export const RULES: Rule[] = toRules(data.RULES as RawRule[], false);
export const SAFETY: Rule[] = toRules(data.SAFETY as RawRule[], true);
export const AVOID: { rule: RuleId; text: string }[] = (data.AVOID as [RuleId, string][])
  .map(([rule, text]) => ({ rule, text }));
export const GOOD: string[] = data.GOOD;
