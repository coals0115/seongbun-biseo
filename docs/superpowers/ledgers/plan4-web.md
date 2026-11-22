# SDD ledger — plan: /Users/chaemin/IdealProjects/seongbun-biseo-web/docs/superpowers/plans/2026-11-23-plan4-web.md
Spec: docs/superpowers/specs/2026-11-23-seongbun-biseo-design.md. Worktree /Users/chaemin/IdealProjects/seongbun-biseo-web, branch plan4-web from plan3-agent 608e2d3 (plan 3 final review running in parallel in the main checkout; its fixes touch only supabase/functions/chat — merge before Task 5).
Ruling: run plan 4 Tasks 1-4 in a separate worktree while plan 3's final review runs — files disjoint (web/ vs chat/) — cost if wrong: a rebase before Task 5.
## Pre-flight
| pair | finding |
|---|---|
| T1 → T2..T6 | supabase client, session, @core alias — ok |
| T2 → T3,T4 | hooks — ok |
| plan3 → T5 | UI stream contract in graph.ts top comment; preamble ground pass:false; fixed-text nodes have no ground event → T5 may add fixed:true ground events in graph.ts (plan says allowed) |
| T6 | needs local stack + functions serve + vite dev |
## Tasks
Task 1: complete (608e2d3..5695dbd, review clean). Minor parked: concurrent ensureSession test; useSession swallows errors (Task 5 error UI); env missing warn.
Task 2 note: moved rowToProduct to core/row.ts and chat/lib/supabase_store.ts imports it — touches chat/ (merge with plan-3 fix wave may conflict).
Task 2 fix round 1: localhost guard, profile save queue + partial rollback, await initial read.
Task 3 done 2abc062 (18 tests). Ruling: fresh user (all rules off) ranks 달바 first in nia — correct by design (rules off); e2e flow (3) must turn on 향료 first — cost: none.
Ruling: 「좋은 성분」→「눈여겨볼 성분」 copy change accepted (constraint bans 좋은/나쁜).
Task 2: complete (fix 760b6b4 re-reviewed). Task 3: complete (2abc062, review clean; Minor parked: perMl! null guard, href https check, provider-wiring test).
Ruling T4: merged AVOID sentence + rule label into one switch list; acne concern ↔ come rule linked as prototype; REFKW answers/skin kept in memory only (DB has fields — follow-up in final wave) — cost: answers lost on reload.
Task 4: complete (760b6b4..bf7b89c, review clean). Minor parked for final wave: acne↔come auto-off clears user's separate come; shelf read error shows onboarding; AddSheet double ARIA; real-provider wiring test; persist skin/refs to profiles.skin/answers.
Merged main (plan 3 final, a072b7f) into plan4-web → 27e92a6; chat 107, _shared 81, web 40 pass.
Task 5 fix round 1: hide ungrounded drafts after finish (+fixed sentence), tool output guards + error boundary, outOfRange note everywhere, CHAT_URL default from SUPABASE_URL, session/413 messages, contextOf module.
Task 6 done d6d038b: 5 flows pass in 6.8 s (headless Chrome). Ruling: Task 6 (test-only) reviewed as part of the plan-4 final whole-branch review instead of a separate task review — test code with a live pass, no product code — cost if wrong: weak selectors survive (reported: flows 1-2 assertions loose).
Task 5 fix 777841f: web 71, build ok, e2e 5/5. Re-review folded into final review.
Final review (opus): with fixes — Important 1-6. Findings: final-findings.md.
Ruling I3: 자국 search/chip → open the ask sheet with the query (router has mark→agent); suggestion 「여드름 자국」 routes to 자국 not trouble; TONE care screen deferred to plan 5 with drugs — cost if wrong: 자국 users get chat answers instead of a structured screen until plan 5.
Ruling: vercel.json rewrite done here (moved from plan 5 Task 3).
Final fix wave 777841f..dfd7350 (7 commits): web 101, build split (no warning), e2e 6/6 9.5 s, _shared 81.
Re-review: all addressed; new Important = no error boundary on lazy AskSheet → last round by same fixer; controller verifies by test run.
Last round 1eb25f6 verified by controller: web 105, build no chunk >500 kB, _shared 81. Plan 4 done.
