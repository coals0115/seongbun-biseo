# SDD ledger — plan: /Users/chaemin/IdealProjects/seongbun-biseo/docs/superpowers/plans/2026-11-23-plan3-agent.md
Spec: docs/superpowers/specs/2026-11-23-seongbun-biseo-design.md. Branch plan3-agent from main 4dce330.
## Pre-flight scan
| pair | produces → consumes | finding |
|---|---|---|
| T1 → T2 | TOPIC, CARE, CareState → careFor, getProduct.topic | ok |
| T1 → T3 | ASK_OPTIONS, CARE → readAskAnswer | 「깊고 아픔」 label must exist in CARE/ASK_OPTIONS; if CARE has no deep state, T1 adds ASK_OPTIONS entry mapping to derm — ruling below |
| T2 → T4 | makeTools, careFor, ToolCtx → graph | ok |
| T3 → T4 | classify signature (messages {role,text}[]) → GraphDeps.route | ok |
| T2,T3,T4 → T5 | supabaseStore, nvidiaEmbedder, makeLlmRoute, buildGraph → index.ts | ok |
| plan2 → T2 | match_documents returns doc_id | ok |
Ruling: if CARE has no state for 「깊고 아픔」, ASK_OPTIONS gets an extra option {state:"deep", label:"깊고 아픔"} typed as CareState|"deep" and readAskAnswer maps it to "derm" — spec 5.7 lists 깊고 아픔 as a 되묻기 option routed to 피부과 — cost if wrong: one extra type.
Ruling: no NVIDIA key tonight — real-LLM paths tested with scripted models only; smoke (d) skipped — cost if wrong: prompt/structured-output issues surface only when the key arrives.
## Tasks
T1 finding: CARE already has state 'deep' (깊고 단단하고 아픔) → ASK_OPTIONS 5 entries. Ruling: readAskAnswer maps CARE.deep label → 'derm' (supersedes earlier 깊고 아픔 ruling) — cost: none.
Task 1: complete (commits 4dce330..b3afff6, review clean).
Ruling T2: findProducts known rows stably sorted by judge level (pass→cut→out), price order kept within a level, out rows kept at the end — brief's passOnly:false put a fragranced (user-excluded) product first — cost if wrong: a cheaper excluded product shows lower than pricier passing ones (intended).
T3 note: chat tests need -A (langsmith reads homedir) — tests run with -A.
Task 2 fix round 1: embed timeout, checkRoutine [] → shelf, test cleanup, fmt. Minor parked: matchByName picks smallest id among multiple matches (consider substring-first / ask in plan 4); PAGE=1000 tied to max_rows.
Task 2: complete (commits 83122aa..70f6b73 incl. fix, review clean).
Task 3 fix round 1: DERM_PATTERNS recall gaps + false positives (Important), empty-user guard.
Ruling: layer 1 checks only the last user message (plan-mandated) — scanning history would derm every later question in a chat — cost if wrong: a follow-up after a danger sign gets a normal answer; mitigated because the derm answer was already given.
Note for Task 5: build nvidiaEmbedder once at module level (example-embedding cache keyed per instance); catch embedder errors in classify node.
Task 3 fix round 1 (3c91229) verified by controller probe on 42 phrasings: FP 0; missed 3 risky (딱딱+아파, 임신+레티노이드, 전체 빨개/따가) → round 2. Ruling: '고름이 잡혔어요' stays trouble (CARE.pus), '가려워서 미치겠어요' not derm — cost if wrong: itch-only emergencies routed to care.
Task 4 fix round 1. Ruling: draft-before-ground → option (b): keep token streaming, ground events carry draftId/pass/replaces, UI (plan 4) shows 「근거 확인 중」 until ground and swaps on fail — class requires streaming; (a) would drop token streaming — cost if wrong: if plan 4 UI ignores the contract, an unchecked draft is visible briefly.
Ruling: 2nd ground failure → deterministic scrub node (remove unsupported sentences, fallback text) — closes spec §2 hole without a 2nd rewrite — cost if wrong: awkward sentence removal.
Note for Task 5: catch GraphRecursionError → fallback text; measure tool-output SSE size (findCategory).
Task 3: complete (commits 70f6b73..2664d47 interleaved with T4 5d42fac; 2 fix rounds). Re-review = controller probe on 42 phrasings: missed only the 2 intended, FP 0.
T4 fix round 1 bd444d0. UI contract: data-ground part.data.data.{draftId,pass,replaces,text}; scrub replaces text via ground event text (same id).
Task 4 fix round 2: scrub sentence-level + fallback when nothing matched; classify error progress layer 0.
Task 5 done 0e2651a: smoke ok (401, derm, ask), (d) skipped no key. Added keywordRoute for no-key trouble routing. findCategory SSE 34.6KB. pgTAP 2/27 fail: tests assume empty products (plan-2 test defect exposed by real data) → fix in final wave.
Task 4 fix round 2 b496abd: scrub sentence-level (contains ≥4 chars or Dice≥0.6), fallback when none dropped. Re-review deferred to plan-3 final whole-branch review (same reviewer seat). Task 4: complete pending final review. Parked: Dice 0.6 uncalibrated with real checker.
Task 5 fix round 1: sanitizeHistory (Important), 413 limits, preamble ground pass=false, pgTAP count independence. Ruling: cross-turn evidence dropped (history has no ToolMessages); follow-ups re-call tools — spec: client history untrusted — cost if wrong: follow-up answers slower/more tool calls; plan 5 may persist tool results server-side.
Key-arrival checklist: structured output method on NIM (jsonSchema default) → fallback functionCalling/jsonMode; multiple non-leading system messages accepted by NIM template; route threshold/margin calibration; Dice 0.6 scrub; smoke (d); ingest-docs embeddings.
Task 5: complete pending final review (fixes 86a21d7, 608e2d3; chat 90, _shared 81, scripts 22, db 27, smoke ok).
Final review (opus): fix before merge — C1 scrub leaves unsupported sentences with pass=true (reproduced); I1 UI contract unimplementable (TextUIPart has no id) → providerMetadata on text-start; I2 mark route asks trouble states.
Ruling I2: mark → agent route (concernIngredients/searchEvidence, concern tone); no ask — CARE has no mark states, asking ends in acne care — cost if wrong: mark questions get no structured triage.
Ruling: fix Minor 1 (empty answers → fixed text with ground), 2 (llmRoute uses wrapData), 3 (last message must be user → 400), 4 (tool errors shown to user as generic text; details only in server log) in the same wave.
Key-arrival checklist += embed truncate:"END"; ChatOpenAI maxRetries/timeout; streamUsage false if NIM rejects stream_options; <think> in content; per-chunk id stability; latency of 3-tool+rewrite path vs 150 s.
Final re-review: C1, I1, I2, M1-M4 addressed. New Important: classifier JSON streamed as fixed text → fix (nostream on llmRoute, allow-list fixed nodes). Ruling: fix in same wave by same fixer, controller verifies with probe — breaker allows final adjudication; leak is load-bearing for §2 — cost if wrong: none.
Plan 4 notes: client must keep text parts with providerMetadata + data-ground when trimming; 413 limit with tool JSON.
Final fix 6a42faa verified by controller: classify_leak_probe prints only agent; scrub_probe as expected; chat 107, _shared 81.
Plan 3 done.
