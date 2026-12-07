// 코어 공개 인터페이스. 브라우저와 Deno가 여기서만 가져다 쓴다
export * from "./types.ts";
export { fromRaw } from "./product.ts";
export { cleanInci } from "./inci.ts";
export { parseInciText } from "./parse.ts";
export type { ParsedInci } from "./parse.ts";
export { amountText, formOf, isKnown, pctFor, primaryAct, rangeOf } from "./amount.ts";
export { judge, judgeInci } from "./judge.ts";
export type { Judgement } from "./judge.ts";
export { compareValue } from "./value.ts";
export type { ValueOpts, ValueRow } from "./value.ts";
export { normalizeIngredient } from "./normalize.ts";
export { commonNameOf, formIndex, productsWith } from "./lookup.ts";
export { cosmeticIngsForCare, evidenceIngsFor } from "./care_cosmetics.ts";
export type { EvidenceIng } from "./care_cosmetics.ts";
export { actsOf, isSun, routine, slotOf, weekPlan, whyOf } from "./routine.ts";
export type { Slot } from "./routine.ts";
export { combosFor } from "./combos.ts";
export { concernsFromText } from "./concern.ts";
export { claimsOf } from "./claims.ts";
export type { ClaimCheck } from "./claims.ts";

export { CONCERN, REFKW } from "../data/concerns.ts";
export type { Concern, ConcernId } from "../data/concerns.ts";
export { ACT, ACTN, DAYS, FORM, GOSI, ORD, RANGE, SUN_CATS, WASH_OFF_CATS } from "../data/forms.ts";
export {
  activeRules,
  AVOID,
  customRule,
  customRuleId,
  EXTRA_RULES,
  GOOD,
  isCustomRuleId,
  isRuleId,
  PRESET_RULES,
  ruleMatches,
  RULES,
  SAFETY,
  spellingVariants,
} from "../data/rules.ts";
export type { CustomRuleId, Rule, RuleId } from "../data/rules.ts";
export { COMBO, EV, SOLO } from "../data/combos.ts";
export type { Combo, Evidence } from "../data/combos.ts";
export { ALIASES } from "../data/ingredients.ts";
export { CLAIM_RULES, CLAIM_TEXT, SALES } from "../data/claims.ts";
export type { ClaimId, ClaimResult, ClaimRule, ClaimVerdict } from "../data/claims.ts";
export { TOPIC, topicOfInci } from "../data/topics.ts";
export type { Grade, Topic } from "../data/topics.ts";
export { ING } from "../data/ings.ts";
export { ASK_OPTIONS, CARE } from "../data/care.ts";
export type { Care, CareState } from "../data/care.ts";
export { CARE_DRUG_NOTE, drugsForCare } from "./care_drugs.ts";
export type { Drug } from "./care_drugs.ts";
