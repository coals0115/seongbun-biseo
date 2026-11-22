# SDD ledger — plan: /Users/chaemin/IdealProjects/seongbun-biseo/docs/superpowers/plans/2026-11-23-plan2-supabase.md
Spec: docs/superpowers/specs/2026-11-23-seongbun-biseo-design.md. Branch plan2-supabase from main cf06aec.
## Pre-flight scan
| pair / task | produces → consumes | finding |
|---|---|---|
| T1 → T2 | products columns → ProductRow | ok, snake_case names fixed in T1 |
| T1 → T3 | documents columns, match_documents → DocRow | ok |
| plan1 → T2 | fromRaw (uses cleanInci) → toProductRow | ok |
| T1 → T4 | config.toml → [functions.chat] | ok, T4 modifies config T1 creates |
| T1 self | pgTAP plan(12) count: 12 assertions listed | ok |
| T3 self | NVIDIA key absent → --no-embed path | ok, embedding deferred |
Ruling: execution proceeds without user plan review — user asleep, asked to do everything — cost if wrong: plan rework visible in git.
## Tasks
Task 1 fix round 1: messages policy must check conversation ownership (Important, plan-mandated), + match_documents behavior test, + profiles/conversations isolation. title nullable intended.
Task 1: complete (commits cf06aec..e5ceef3, 1 fix round). Minor parked: no lives_ok positive control for A inserting into own conversation; HNSW+kinds filter may return <k on big tables (consider hnsw.iterative_scan in plan 3).
Task 2: complete (commits e5ceef3..02e8fd8, review clean). Minor parked: integration test asserts exact 283 count; test may hit remote DB if SUPABASE_URL/SERVICE_ROLE_KEY exported — clear env in test (do in final wave).
Task 3 concern: embeddings NULL (no NVIDIA key) — user must run ingest-docs with key; key path untested against DB.
Task 3: complete (commits 02e8fd8..8b7fb9b, review clean). Minor parked: embed BATCH 100→~25 when embedding, nvidiaEmbed timeout/retry, chunk long-sentence test.
Task 4 result: ai@7.0.179 + @ai-sdk/langchain + LangGraph run on local edge-runtime v1.79.1 without os.hostname error; fallback converter not built. Deviations: writer type 'progress' (lib prefixes data-), nodes must return AIMessageChunk for text-delta; persistent data parts need id. Cloud deploy unverified.
Task 4: complete (commits 8b7fb9b..c4f7e17, review clean). Minor parked: req.json() 400 handling (plan 3/5).
Final review (opus): With fixes. Findings: final-findings.md.
Ruling: do not prune products on re-ingest — shelf_items FK references products; stale products harmless — cost if wrong: discontinued products linger.
Ruling: messages role forgery deferred to plan 3 design (function must not trust client-written assistant/tool parts) — cost if wrong: a user can mislead only their own conversation.
Ruling: cloud deploy smoke of chat requires the user's Supabase project → morning handoff item; plan 3 proceeds on local evidence (edge-runtime v1.79.1) — cost if wrong: plan 3 server stream wiring may need the spec 5.7 fallback converter.
Final fix wave: c4f7e17..ab0bdef (5 commits; pgTAP 27, scripts 18, _shared 76, smoke ok). Deviation: ingest-docs upserts embedded/non-embedded rows in separate batches (supabase-js unions columns).
Final re-review: all addressed. Ruling: add prune guard (empty input / >30% stale → skip unless --force-prune) via same fixer — a truncated fetch would wipe evidence — cost if wrong: legit large re-chunk needs the flag.
Prune guard de20626: controller read the diff directly (8-line pure function + 4 tests) — no separate reviewer; logic matches ruling.
Plan 2 done.
