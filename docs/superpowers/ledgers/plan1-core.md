# SDD ledger — plan: /Users/chaemin/IdealProjects/seongbun-biseo/docs/superpowers/plans/2026-11-23-plan1-core.md
Spec: docs/superpowers/specs/2026-11-23-seongbun-biseo-design.md (read)
Branch: plan1-core (from main 8ba1467). Ruling: same repo branch instead of worktree — local-only repo, no remote, user asleep and asked to do everything — cost if wrong: none, branch can be merged/deleted.

## Pre-flight scan
| pair / task | produces → consumes | finding |
|---|---|---|
| T1 → T2 | FORM, GOSI, Act → fromRaw | ok |
| T1 → T3 | RULES, SAFETY, GOOD, RuleId → judge | ok |
| T1 → T4 | FORM, GOSI, RANGE → amount | ok |
| T2,T3,T4 → T5 | Product, judge, formOf/isKnown/pctFor/rangeOf/amountText → compareValue | ok |
| T1 → T6 | FORM, ACT, CONCERN.ings → normalizeIngredient | test expects "아젤라익산" as known INCI; must be in name set |
| T1 → T7 | ACT, ORD, COMBO, SOLO → routine/combos | core/combos.ts vs data/combos.ts same basename, different dirs — ok |
| T1,T4 → T8 | CONCERN, REFKW, formOf, primaryAct, pctFor, RANGE → concern/claims, mod.ts | ok |
| T1 self | tests 4, files consistent | ok |
| T2 self | tests 3 | ok |
| T3 self | tests 6 | ok |
| T4 self | tests 3 | ok |
| T5 self | tests 5, expected IDs/perMl from real data | ok (values computed by plan author from data) |
| T6 self | tests 4 | see T1→T6 |
| T7 self | tests 4 | ok |
| T8 self | tests 4, total 33 = 4+3+6+3+5+5+4+4? → 4+3+6+3+5+4+4+4=33 | ok |

Ruling: if "아젤라익산" is not in FORM/ACT/CONCERN.ings, implementer adds it as an ALIASES value (e.g. key "azelaicacid"/"아젤라산") so the INCI name set contains it — spec 5.3 wants the dictionary to map user words to INCI; test is the plan's contract — cost if wrong: one extra alias entry.
Ruling: expected values in T5 tests come from real data; if data disagrees, implementer reports DONE_WITH_CONCERNS rather than editing expectations.

## Tasks
Task 1: complete (commits 8ba1467..5eb4532, review clean). Minor parked: only 1 of 8 CONCERN.kw regex tested, REFKW untested — revisit in final review.
Task 2 concern resolved by controller: prototype v18 conversion is 'let f=null;if(p.pa)for(const i of p.inci)if(FORM[p.pa][i]){f=i;break;}p.fn=r.fnFlag&&f&&GOSI[f]?f:null' and tags from all [..] groups — implementation matches.
Task 2: complete (commits 5eb4532..84c9abd, review clean). Minor parked: no non-null fn test.
Task 3 concern (no RED captured): accepted — process only, review gates behavior.
Task 3: complete (commits 84c9abd..d88eb08, review clean). Minor parked: no out-over-cut / good tests.
Ruling T4: rangeOf GOSI branch (pct null, fn===ing) → {inRange:true,label:'근거 범위 안'} — 고시 함량 is legal functional range; brief type allows two labels only — cost if wrong: label wording in UI.
Task 4: complete (commits d88eb08..c03e44d, review clean). Minor parked: fn/in-range/isKnown branches untested.
Ruling T5: candidates = primaryAct(p)===a && formOf non-null (prototype used hand-picked TOPIC.prods) — spec says compare products where the ingredient is the main active — cost if wrong: secondary-active products missing from compare.
Task 5 fix round 1: inRangeOnly → rangeOf?.inRange===true (prototype semantics) + test. Resumed addbd08.
Task 5: complete (commits c03e44d..c614ad3, review clean after 1 fix round).
Task 6: complete (commits c614ad3..af211c1, review clean). Minor parked for final wave: NFC normalize, 비타민씨 alias, guard test that ALIASES values exist in FORM/ACT/CONCERN or known list.
Task 7: complete (commits af211c1..2ebc3ab, review clean). Minor parked: routine()/whyOf/focus/positive ret-aha cross-product tests.
Task 8: complete (commits 2ebc3ab..3ee038f, review clean). Minor parked: data/claims.ts imports core/amount.ts (layering); thin claims/concern tests.
Final review (opus): With fixes — Important 1-6 + Minor 1-5. Findings file: final-findings.md
Ruling: approve changing value_test retinol top-3 expectation when the fix adds deterministic tie-break (perMl, price, id) — determinism is a spec §2 requirement; old order was input-order artifact — cost if wrong: top-3 display order for tied products.
Ruling: if inci cleaning / 레틴알·HPR spelling fixes change other expected rankings (nia/vc/ret top-3), fixer may update expectations only with per-product evidence in its report — cleaned data is more faithful to the user's notes than dirty strings — cost if wrong: test locks a ranking the user would dispute.
Final fix wave: 3ee038f..9ec2c9a (7 commits, 73 tests).
Ruling: fixer concern 1 (7 retinol products moved to 기타 레티노이드/함량 모름 because HPR precedes 레티놀 in inci) is load-bearing (spec §2: user-picked products must not drop from comparison) → same fixer extends the wave: formOf prefers the FORM[a] ingredient whose name appears in displayName, else first in inci order; fn follows the chosen form. — cost if wrong: a product whose name mentions one retinoid but is dominated by another gets labeled by the name.
Ruling: fixer concern 3 (new 'none' claim 「근거 함량 범위를 정리하지 않았어요」 for actives without RANGE) accepted — previous text claimed no percentage, which was false — cost if wrong: wording.
Ruling: fixer concern 4 (레티날 → [레티날, 레틴알]) accepted — both spellings are the same INCI — cost: none.
Ruling: fixer concern 2 (OCR-split names like 「나이아신 아마이드」) deferred to plan 2 ingest (whitespace-insensitive cleanup at collection) — cost if wrong: a few products stay invisible until plan 2.
Final fix wave extended: ..ea79a3c (formOf prefers name form; 76 tests).
Final re-review: all findings addressed, no new Critical/Important.
Ruling: parked Minor — routine() same-category tie by input order (add id tie-break in plan 3); cleanInci 5-token whitespace split threshold re-check if English INCI arrives (plan 2 ingest); cleanInci not idempotent on 2 products — apply once only — cost if wrong: nondeterministic routine order / a split legit name.
