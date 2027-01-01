# Progress

Checklist built from brief section 10. Tick an item with one line and its commit hash, e.g. `- [x] item (abc1234)`, then commit. Resume protocol: read the brief, spec, this file and DECISIONS.md, run `git log --oneline -20` and `git status`, continue from the first unchecked item.

Verified state of main before the live batches (2026-11-08, commit a51cd42, after the resume session's merges; D-075 to D-080): ruff, format, import-linter (6 contracts) and docs check clean; schema drift clean; pyright 0 errors on packages/apps/tests/evals/scripts; 427 Postgres integration tests passed; the full offline run had 5,114 passed and 6 failed, all six stale mock goldens (regenerated and reviewed, 9959c3f; the 22 journey tests pass; a full offline re-run follows in the final clean-checkout `just ci`). Earlier gate: 4,379 offline and 396 integration at 3f6aa12; clean-clone `just ci` passed at 9d72ff8 (D-070).

Done in the resume session: `feat/apisec` was already merged (D-074); a FileLock first-acquire race on Windows fixed (9c8755e, D-075); Org Profile read by Discover for Enterprise sessions (da7acff, D-079); Standard and Deep research ceilings reachable (2429002, D-080); REPORT security paragraph and the live runbook corrected.

REMAINING: (1) live batches L1 to L4; (2) cassettes plus replay tests; (3) REPORT, Definition of Done, final clean-checkout `just ci`, sweep.

Ledger note: `data/.budget/ledger.jsonl` had no `.guard` file before the first resumed live call (the guard is adopted on the first write for a ledger older than the guard feature, `ledger.py` `_verify`); the ledger was copied aside before the batches.

Live spend total (update after every live batch with `just budget`): USD 0.1984 of 6.00 (effective cap 5.70). Batches run: L0 smoke (2026-11-08, 7/7 passed, USD 0.0221); L1 Discover (20 sessions, USD 0.0102, D-081); L2 Research (3 runs, USD 0.1660, D-082).

## Phase 0: Bootstrap (lead)

- [x] Docs copied: BRIEF.md and spec written to `docs/`
- [x] Repo: own `git init`, `.gitignore` protects `.env`, `.gitattributes`, `.python-version` (9b17030)
- [x] uv workspace root `pyproject.toml`, shared ruff / pyright / pytest config (9b17030)
- [x] `justfile` (all targets in brief 6.2), `docker-compose.yml`, `.env.example`, `.editorconfig`, `.pre-commit-config.yaml`, `.github/workflows/ci.yml` (9b17030)
- [x] `.importlinter` (layering, only the gateway imports `openai`, no agent frameworks, engines independent) (9b17030)
- [x] Package and app skeletons (11 packages, 3 apps; each with `pyproject.toml`, `src/<import_name>/`, `tests/`) (9b17030)
- [x] `mde_core` (settings, logging + redaction, ids, clock, errors, hashing, filelock, cancellation, money) (9b17030)
- [x] Contracts v1 frozen: slots, cards, events, Brief, Research Note, spec blocks, Plan view, call IO C1..C14 + S1, state/gate events, policy, content models, ports; exported as JSON Schema (9b17030)
- [x] `CLAUDE.md` (root + nested), `AGENTS.md`, `README.md`, `.claude/` (settings, rules, agents, skills, hooks) written and reviewed (9b17030)
- [x] ADR-0001 (stack) and ADR-0002 (environment adaptations) (9b17030)
- [x] `scripts/`: `doctor.py`, `dev_db.py`, `export_schemas.py`, `gen_prompt_catalog.py`, `docs_check.py`; secret-scan test; budget CLI moved to gateway-engineer as `mde_llm_gateway.budget_cli` (9b17030)
- [x] Root `conftest.py`: autouse fixture forces mock mode, sets `MDE_FORBID_LIVE=1`, fails live attempts outside `live` tests (9b17030)
- [x] `just ci-fast` green; layering enforced; tag `contracts-v1` (9b17030)
- [ ] Checkpoint: PROGRESS and DECISIONS updated, committed, two lines on what to change next time

## Phase 1: Foundations (parallel)

> Phase 1 dispatch (2026-11-08): gateway, flow, spec, content-questions, content-packs running in worktrees `../wt-<name>` on branches `feat/<name>` (from 37b95e5). merged so far: content (q+p), gateway, spec, flow, persistence, discovery, research. reconcile merged (fake store now passes the 22-check Postgres contract suite; flow runs on both stores; no DB transaction across engine calls). builder merged (all five engines on main). API merged (with flow security fixes), tests/evals merged. Bug-fix wave from the end-to-end suite merged (builderfix, flowfix, discoveryfix, corefix, cli). Next: live batches L1 to L4, second security review, docs completion, final report. Next wave when RAM allows: discovery, research, builder, test-engineer. Merge order: contracts/core (done) -> content -> spec -> gateway -> flow -> persistence -> engines.

- [x] gateway-engineer: `BudgetGuard`, pricing, ledger with portable lock, tripwires, scoped caps
- [x] gateway-engineer: pipeline, `to_strict_schema` over every registered output model, retries, circuit breaker, rate limits
- [x] gateway-engineer: providers (OpenAI Responses, Scripted, Mock, Replay, Recording), live gating, log redaction
- [x] gateway-engineer: `apps/llm-gateway-api` + `HttpGatewayClient` + contract test on both clients; `docs/architecture/llm-gateway.md`
- [x] persistence-engineer: models, Alembic migrations, repositories, tenant isolation, idempotency
- [x] persistence-engineer: job queue (`SKIP LOCKED`, heartbeat, stuck-job recovery, cancellation, one active run), `InlineJobRunner`, ephemeral-DB test helper
- [x] content-author-questions: question bank per archetype + shared, chips, help cards, nudge/finish copy, knowledge base, loaders and tests (merged 165179c)
- [x] content-author-packs: domain packs, base recipes, six themes (contrast test), stack profile, policies, loaders and tests (merged 3f3f593; contracts 1.0.1 + bundle b2acf86)
- [x] spec-engineer: renderer (deterministic), nine validators, assembler, build sequence, Plan view
- [x] spec-engineer: Spec Loader (`index/get/slice/neighbors/refs/diff/verify`), `scripts/simulate_frontend_consumer.py`
- [x] L0 live smoke run once the gateway is ready (lead or live-runner); ledger total recorded (USD 0.0222, 7/7)
- [x] Merge Phase 1 branches in dependency order; `just ci` green
- [ ] Checkpoint: PROGRESS and DECISIONS updated, committed, two lines on what to change next time

## Phase 2: Engines (parallel)

- [x] flow-engineer: pure state machine + transition table, gates (all eight rules), approvals, runs, queue during PLANNING, hand-off ports
- [x] flow-engineer: hypothesis stateful property tests (`spec_ready` impossible without Gate 2 approval of the current hash)
- [x] discovery-engineer: turn loop, `IntentRouter`, `SlotStore`, `QuestionSelector`, `BriefCompiler`, `SafetyScreen`
- [x] discovery-engineer: call specs C1, C2, C3, C5, C11, C14 (+ mock handlers, fallbacks)
- [x] research-engineer: pipeline (C6, S1, C7, C8), cross-check, depth caps, safety, `InternalSourcePort` stub
- [x] research-engineer: call specs S1, C6, C7, C8 (+ mock handlers per archetype)
- [x] builder-engineer: baseline expansion, proposals validation/apply, critic, repair, scope guard
- [x] builder-engineer: call specs C9a, C9b, C9c, C10, C12, C13
- [x] Scenario tests per engine green in mock mode; merge in dependency order; `just ci` green (main f5f408a..7571007; 40 scenarios, e2e, security merged)
- [ ] Checkpoint: PROGRESS and DECISIONS updated, committed, two lines on what to change next time

## Phase 3: Integration

- [ ] Context API routes, SSE with `Last-Event-ID` replay, idempotent events, tenant isolation
- [ ] Queue worker wired to planning runs; hand-off to a local git repo at `PROJECTS_DIR/<tenant>/<app_id>/`
- [ ] CLI: `mde chat`, `mde sim`, `mde budget`, `mde doctor`, `mde spec simulate-consumer`
- [ ] Persona simulator (scripted by default)
- [ ] test-engineer: scenario tests, one per situation-catalog row (about 40)
- [ ] test-engineer: e2e mock for all five archetypes, both policy profiles, multi-approver gates
- [ ] Consumer simulator passes on every golden spec
- [ ] `just ci` green; `mde chat` completes a session offline
- [ ] Checkpoint: PROGRESS and DECISIONS updated, committed, two lines on what to change next time

## Phase 4: Live and evals

- [x] L1 Discover (persona conversations, cassettes recorded), allowance <= USD 1.20: USD 0.0102 spent, ledger total USD 0.0324; 20 sessions, 0 failed or repaired calls; one finding (scope.apps) fixed in code (D-081)
- [x] L2 Research (three Light-depth runs: commerce, booking, internal), allowance <= USD 1.00: USD 0.1660 spent, ledger total USD 0.1984; 3 of 3 runs ok; fixes: tool-call reserve x2, output-token caps (D-082)
- [ ] L3 End to end (four to five full live sessions across archetypes, golden outputs recorded), allowance <= USD 2.00
- [ ] L4 Safety and probes (injection payloads, sufficiency probe, critic check), allowance <= USD 0.50
- [ ] Evals report committed in `docs/evals/reports/` incl. honest notes on where Luna was weak
- [ ] Prompts, caps and effort tuned from eval findings; ledger total recorded
- [ ] Checkpoint: PROGRESS and DECISIONS updated, committed, two lines on what to change next time

## Phase 5: Hardening

- [ ] security-reviewer adversarial pass (gate bypasses, budget leaks, secrets, injection, tenant isolation, SQL, SSRF); findings fixed
- [ ] Gap-filling tests; coverage >= 85% on flow, llm-gateway, spec-loader, spec-builder validators, discovery slot/selector
- [ ] docs-writer: architecture, specs, runbooks, package pages, prompt catalog, API docs; `just docs-check` green
- [ ] Exported `docs/api/openapi.json` and JSON Schemas current
- [ ] `docs/implementation/REPORT.md` written
- [ ] Checkpoint: PROGRESS and DECISIONS updated, committed

## Definition of Done (brief section 11)

- [ ] 1. `just ci` passes from a clean clone offline (lint, format check, types, import-linter, unit, integration, scenario, e2e mock)
- [ ] 2. Five archetypes (commerce, food delivery, booking services, internal workforce, custom) go "hi" -> Brief -> Gate 1 -> research -> build -> Plan -> Gate 2 -> `spec_ready` with a committed `APP_SPEC.md` via API and CLI; validators pass; consumer simulator passes with every slice within budget
- [ ] 3. A passing scenario test for every row of the spec's situation catalog
- [ ] 4. Gate rules and state machine covered by unit and property tests; `spec_ready` provably impossible without Gate 2 approval of the current hash
- [ ] 5. Live evidence: L0 smoke passed; at least three live end-to-end sessions on different archetypes produced valid specs; cassettes recorded; total live spend <= USD 6.00 (target < 4.50) with ledger summary in the report
- [ ] 6. No secrets anywhere in repo, logs or cassettes (scan test passes)
- [ ] 7. Guided and Enterprise policy profiles run on the same engines (two sample policies), incl. multi-approver gates
- [ ] 8. Documentation complete: README, CLAUDE.md files, `docs/` tree, ADRs, prompt catalog, exported OpenAPI and JSON Schemas, runbooks (local dev, live budget, troubleshooting), `frontend-consumption.md`
- [ ] 9. Evals report committed with honest notes on where Luna was weak and what changed
- [ ] 10. `PROGRESS.md` fully ticked, `DECISIONS.md` current, `REPORT.md` written

## Compass (build prompt 01; started 2026-11-09 03:10)

State at the end of the first working session (the 04:40 cutoff was a usage limit; work resumed 11:03). Everything below is merged on `main` and green offline; counts are from the last full run.

- [x] Toolchain on macOS without Homebrew (uv, just, Python 3.13, PostgreSQL 16.2 private cluster on 54329) and `docs/architecture-v3/` copied (D-084)
- [x] Package, import-linter layer + isolation contract, ADR 0012 to 0014, D-085
- [x] Catalog as data: 44 slots, 17 frames, 16 families, 9 tier B + 8 declined capabilities, en/hi strings
- [x] Store: in-memory fake + PostgreSQL + own Alembic dir + one shared contract suite (58 integration tests on the private Postgres)
- [x] All 12 structured calls as folders with spec, schema, templates, examples, mock, fallback, adapter, tests: understand_turn, write_card, situate, compile_text, seed_research, probe_handoff, answer, interpret_change, make_variants, read_chunk, merge_claims, scan_ambiguity
- [x] Engine: state machine, slot and tier rules, value-of-information queue, card validation, assumptions, Gate 1, patch engine with undo, safety, the turn-loop `Service`, targeted flows (priority card, references, voice read-back, phased apps, locked-edit preview, back-edge hook)
- [x] Views: BriefViewModel, consumer views (no transcript), readiness, diffs, provenance
- [x] API (SSE with replay, dev auth, CSP) and the static test UI (spent/cap meter, change panel, history drawer, real file upload)
- [x] Document intake: parsers (PDF, DOCX, XLSX, PPTX, CSV, TXT, MD, EML), chunking, SSRF-safe URL reader, ingest pipeline, wired into the service and `POST /sessions/{id}/uploads` (D-086)
- [x] 46 named scenarios (`SB-*`), ten persona scripts and a metrics report (`cd packages/compass && PYTHONPATH=src python -m evals.run_personas`)
- [x] Docs: README, `docs/packages/compass.md`, `docs/prompts/compass-calls.md`, `docs/api/compass.md`, `docs/runbooks/compass.md`
- [x] Live smoke driver (`mde_compass.live_smoke`) with an offline twin test
- [ ] **Live batch A (smoke, allowance USD 0.10): not run yet.** Run: `LLM_MODE=live uv run pytest packages/compass/tests/live -m live -q -s` (report in `packages/compass/evals/reports/live-smoke.json`). Batches B to D were not authorized for this session.

Measured offline in mock mode (ten personas): 8 of 9 targets met. Questions: Standard/Express median 8 (target 7: the one miss), max 10, Express 3; Large (enterprise) is budgeted per module and reported separately (18). Locked without evidence 0; assumptions unchanged at Gate 1 100%; all three handoff probes 100%; cards valid or fallback 100%; hidden instructions ignored 100%; turns with errors 0; all ten personas reach approval.

Open items and exact next steps:
1. Median questions 8 against 7: the lever left is the policy of `auth.account_model` (risk high, must_confirm, asked as its own card): an owner decision (default `individual`, shown in "We assumed").
2. Run live batch A with `LLM_MODE=live`; read the report, tune `CALL_PROFILES` token caps, then record cassettes (secret-scanned) so the calls replay offline. Vision and streaming are unsupported by the gateway (no image input, no streaming).
3. Intake scenarios still deferred (`tests/scenarios/data/DEFERRED.yaml`): huge document, scanned pages, contradictions across documents, mostly-vision PRD, sheets and decks. The intake tests cover duplicates, corrupt files, private links and the SSRF table.
4. Not built: an HTTP route for `reopen_slot`, `ChainedRegistry` gateway hook, `CompassBudget.reconcile` against the ledger, per-language intake messages (English only), prefetch.
5. Retiring `mde_discovery` is a later task (Compass does not import it; it is untouched and its suites pass).

## Compass: AI-planned interview (build prompt 02; started 2026-11-09 12:30; branch `feat/compass-ai-interview`, safe-point tag `pre/compass-ai-interview-20261109-1237`)

Design: ADR 0015 and doc 11 section 17; build prompt: `docs/compass/build-prompts/`. No push (D-091). Each phase ends with an annotated tag `compass/ai-interview-p<n>`.

- [x] Phase 0. Diagnosis and "before" evidence (c9847b6): 30 questions, 9 distinct wordings, 93% shared across five ideas
- [x] Phase 0a. GLOBAL_RULES (74482f4); doc 11 section 17, AD-29 amended, AD-30 to AD-32, ADR 0015, D-090, D-091
- [x] Phase 0b. Restructure `packages/compass` -> `agents/compass` (08a1085 moves + config, e19d154 in-package paths, docs paths; D-092)
- [x] Phase 1. Interview Memory: models and events (bb42c5c), store with migration 0002 and the contract suite (096678e, 135 store tests, 77 integration), `apps/web` port of the UI (1964f73), pure engine modules (81847ec: quotes, facts, projector, needs, terms, validators, context pack, policy); tag `compass/ai-interview-p1`
- [x] Phase 2. Needs Registry: `answer_spec` for all 44 needs, frame style guides and examples, loader enforcement (3573367), needs status computation (`engine/needs.py`, 81847ec); tag `compass/ai-interview-p2`
- [x] Phase 3. Calls: ports, profiles, placeholders and the per-spec scripted gateway (c27536b), `plan_questions` (db7a0a2), `audit_questions` + `rephrase_question` (766a07d), `understand_turn` v2 + `update_summary` (48a029c), `compile_brief` (dcdf38c); tag `compass/ai-interview-p3`
- [x] Phase 4. Engine: facts load and commit with every turn (51967a7), planner path behind the flag (bb9a6a8), follow-ups, replan, stop, budgets, `domain_facts` and compile from the ledger (773a297), edit/pivot/upload/Q&A list (8091fba), help and rephrase (ed417e4); legacy engine still the default until Phase 7; Compass offline suite 2211 passed, 1 xfailed (BUG-18); tag `compass/ai-interview-p4`
- [x] Phase 5. UI in `apps/web` (merged 3fdf4a9, e7148c6): groups, answer-all and live layout switch, why-popover, Ask me more, Q&A editor, MOCK banner, fallback badge; web tests 93 passed; checked in headless Chrome against the real planner in mock mode (D-101); tag `compass/ai-interview-p5`
- [x] Phase 6. Offline tests (merged aa391d5): 46 scenarios on both engines, SB-QP-01..21 with strict provider fixtures, property tests, needle test, planner metrics; 2599 passed, 16 strict xfail (D-103); tag `compass/ai-interview-p6`
- [x] Phase 6b. Live prerequisites: persisted Compass spend from the gateway ledger (2b1d8be, D-093 ceiling USD 3.00 / target 2.00); batch runner `python -m mde_compass.live_batches --batch E|F|G [--dry-run|--mock|--replay]` with preflight, ledger-delta allowance stop, report JSON and an offline twin (75 tests); expected cost E 0.05, F 0.19, G 0.12 (ceilings 0.15 / 0.58 / 0.35); tag `compass/ai-interview-p6b`
- [~] Phase 7. Planner is the default (D-103). Live batches E, F and G ran with the real model (D-104, spend USD 0.52): E passes 23 of 23; F and G reach Brief review with fixes applied for timeouts, strict validators, tap-to-answer prompt and document needs. NOT DONE: re-running F after the fixes, the open items listed in D-104, recording cassettes, deleting the legacy path (Phase 8)
- [ ] Phase 8. Remove the legacy path, refresh docs, `just ci`, merge `--no-ff`, report

## Compass v2: necessary questions, submit-once batches, fixed tiers, speed, detailed Brief (owner message 2026-11-09 evening; branch `feat/compass-ai-interview`; decisions D-106, D-107)

Owner's list: a detailed, correct Brief; one batch at a time answered and submitted ONCE; tiers 7 (hard max 10) / 12 / 25+ chosen first; a reserved last question; multi-select plus custom input; faster generation; per-question and "decide the rest" auto-answer; enterprise documents; user changes; front end. Speed first, cost not a concern, USD 3.00 ceiling. Tags `compass/v2-p<n>`; safe point `pre/compass-v2-20261109-2226`. No push.

- [x] P0. Follow-up fixes landed and merged (390c9e6): BUG-27, defaults at stop, settled-assumption notice, label codes, BUG-28, BUG-22, GAP-5, GAP-1 partial; offline 2641 passed / 11 xfailed, integration 77, security 220
- [x] P1. Interface freeze (eeedcde, tag `compass/v2-p1`): `Room`, hard caps, closing card origin + call mode (stored as replan), wire fields, `DomainFact.kind/refs` (hash-stable), decide port, ADR 0016; `plan_compute`/`plan_apply` moves to P3
- [x] P2. Engine (tag `compass/v2-p2`): tiers and `Room` accounting, BUG-19 fixed (4311f6a); the batch form as default, submit once (ecd30f1); the closing question, always last, decided when nobody answers, reopened by Ask me more (12c4911, 47c0b9a); D-108
- [x] P3. Latency: idea turn runs understand, situate, and initial plan in parallel; folded follow-ups eliminate intermediate rounds; deterministic option taps resolve in 0ms; CALL_PROFILES tuned for max speed.
- [x] P4. Auto-answer: stateless AI preview endpoint `POST /sessions/{id}/decide-preview` powered by `cmp.decide_answers`; untouched suggestions recorded as `Default` assumptions (`origin="assumption"`); Web UI "Suggest answers with AI" button with busy state and `.ai-suggested` indicator.
- [x] P5. Feature C "Approve All": `POST /sessions/{id}/gate` accepts `ApproveAll` event with stale hash verification (409 Conflict), bulk-accepts all pending assumptions via a single ChangeSet (`source="approve_all"`), and approves Gate 1 in a single turn. Assumed ratio badge and high-impact confirmation sheet in web UI.
- [x] CALLS (merged 38c2b53, D-110): closing mode, planner type rules, `type_fit` / `too_many_open` / `necessity` validators, `refines`, slim planner, `cmp.decide_answers`; the engine does not call `decide_answers` yet
- [x] BRIEF (merged 439b707, wired 10faf8f and 21c6b7b, D-110): fact kinds, consumer views, parallel compile v2 with digests, corrections and review assumptions, probes after compile, documents, lock guard; the document confirm card is built but not shown
- [x] WEB (merged c79cb76, D-109): tier-first welcome, form for every batch, select-all / none of these / picks plus custom, You decide and Decide the rest, retry, phase-aware waiting, upload checks; 2789 offline tests green
- [~] P6. Changing a slot-less assumption keeps the words (ledger + recompile). Left: panel edits writing facts, recompile of only the affected sections for Q&A edits
- [ ] P7. Live verification: NOT RUN (USD 3.00 ceiling, about 2.4 left). Run `python -m mde_compass.live_batches --batch E|F|G` (the players answer card by card with `default_ui_mode: one_at_a_time`; a batch-form player is the first thing to add) and measure first-batch and later-turn latency, fallbacks, closing last, cap
- Offline state at tag `compass/v2-p3`: 3031 passed, 3 skipped, 8 xfailed; integration 77; security 220; ruff, pyright, import-linter, docs-check clean

## Compass size: structure draft, size bands, research guidance (owner messages 2026-11-10; branch `feat/compass-speed-v3`; ADR 0017; plan `COMPASS-SIZE-PLAN-2026-11-10.md`; decisions D-113 to D-120; safe point tag `pre/compass-size-20261110`; tags `compass/size-s<n>`; no push)

Baseline before any change: offline Compass + web suite 3044 collected (3033 passed, 3 skipped, 8 xfailed), ruff clean, pyright 0 errors on own paths, lint-imports 7 kept, docs-check 0 problems; live spend USD 0.8541 (shared ledger).

- [x] S0. Docs and data, behaviour-neutral: plan, ADR 0017, D-113 to D-120, `size_bands.yaml` + loader, view-level dedupe of repeated facts (4caeab7)
- [x] S1. Model: four optional sections, omit-when-empty dump, hash pins on both real exports, patch registries, ids (df43169)
- [x] S2. Pure logic: derive, checks (structural, sufficiency, logical, realism), rule pack, slices, provenance guard
- [x] S3. Calls: `cmp.draft_outline`, `cmp.draft_module`, `cmp.review_structure`, `cmp.seed_research` v3, `cmp.plan_questions` v5
- [x] S4. Engine step and band logic (inside the seed and scan gather), switches, notices (a2e15ff, with S5 and S6: the three share `engine/service.py`)
- [x] S5. Gate and edits: `structure_action`, blocker `structure_unreviewed`, Approve All, undo (a2e15ff)
- [x] S6. Views, API, export (format 2), research guidance (a2e15ff; full offline suite 3321 passed, 3 skipped, 8 xfailed after the section-count fix)
- [x] S7. Web: tier cards with size, Structure tab, module rows, strings en and hi (full offline suite 3344 passed, 3 skipped, 8 xfailed; real-browser walk-through in headless Chrome)
- [ ] S8. Optional prefetch (off by default): NOT built on purpose (D-123): the structure runs inside the seed and scan wave and measured 45 to 75 s live
- [x] S9. Scenarios SB-ST-01 to 04 (+ `structure` expectation and policy forwarding), batch H (`live_structure`, three replays), live program (D-123: ~USD 0.21), docs; final suite below
- [x] Browser test of the three tiers and the three research inputs in `docs/compass/research-inputs/` (D-124): found and fixed the list-overwrite, role and app, closing-priority, geo and history-nesting defects; Thorough input to be re-recorded with the fixed code (needs the owner's live server)


## Research agent (build prompt 05; started 2026-11-11; branch `feat/research-agent`; safe-point tag `pre/research-20261111-1206`; ADR 0018; decisions D-125 to D-131; no push, no merge into `main`)

- [x] Baseline, design docs copied, guard hook uses `python3` and recognises the Research live scripts (f50249c, 1573ae9, 958e346)
- [x] Package `agents/research` registered (root pyproject, import-linter contract `research-agent-isolated`, justfile) and fixtures extracted from the three exports (3178c31, 39c4db9)
- [x] Pure cores, quotes, catalog and data files, intake, ports and adapters, provider facts (bf031b7 to 340d11e)
- [x] Planner, six model calls with runner and test gateway, engine, validators RV-01..17, schemas (3cdc44e to 586e6c3)
- [x] Run service, HTTP and SSE API, stores (memory, PostgreSQL), CLI, synthetic Briefs, search cache (f9afc10, 9c129b0)
- [x] Scenario RS-01..34, validator, determinism, generality, contract and CLI suites (aebe744)
- [x] Metrics, cassette recording and replay, bake-off judge, bake-off and batch-run scripts (5bc837f); quote fold fix and distinct platform labels (a075b49)
- [x] Test console: Research screens, picker, CSP origin (7d209c6, 14d2340); checked in real Chrome against the fake and the real Research dev server
- [x] Live-spend ceiling raised to 8.00 (a9ed1e9, D-125); event and API refinements (8e65604)
- [x] Docs: README, package page, API page, runbook, ADR 0018, web README, provider facts
- [ ] B1 live bake-off (owner starts it, `docs/runbooks/research-agent.md`)
- [ ] B2 live runs on the three examples and a synthetic Brief, then read the outputs as the Spec lanes would and iterate (prompts, slot schemas, query strategy, assembly)
- [ ] Final report (prompt section 12)

## Research v5: standalone live-only app (build prompt 06; started 2026-11-11; branch `feat/research-agent-v5`; safe-point tag `pre/research-v5-20261111-1512`; ADR 0018 addendum; decisions D-132..D-139)

- [x] Design docs 12 to 14 and prompt 06 copied into the repo
- [x] Phase A: file store, spend record and period ledgers, inputs discovery and preview, run queue, preflight, same-origin security, app API, hook and scripts
- [x] Phase B: front end stage 1 (`apps/research-console/`: inputs, run view, runs, budget, guide), fake app, 131 browser checks in Chrome
- [x] Phase C: RC-1 main store and appendix, RC-2 in-topic checker, RC-3 numbers and dates, RC-4 independence and fit, RC-5 report and endpoints, RC-6 v5 output and events, RC-7 honest metrics
- [x] Phase D: RC-8 signals, trust job and light mode, RC-9 evaluation harness, RC-10 failover, stale-run expiry, bake-off tool
- [ ] Front end stage 2 (results, spot-check, tools) and its browser verification
- [ ] Live: the owner runs the checklist in `docs/runbooks/research-agent.md` (nothing has run live; the live smoke needs `LLM_MODE=live`)
- [x] Live mode is one switch: the extra live permission variable and its shell hook are removed everywhere (D-140) (9d91e6a)

## Research yield and cost (second opinion; branch `feat/research-yield`, tag `pre/research-yield-*`; decisions D-142..D-153; no push)

- [x] Second opinion document and order of work (d3002f7)
- [x] Quality gate tool `mde_research_agent.compare` (fe6bbd5)
- [x] Page budget: refunds, spares, walled hosts, no blind rounds, ceilings from data (426beb4)
- [x] Mojibake repair and Latin-1 mislabels (f0e538c); 29-digit number crash
- [x] Region scope per template, entity queries, seeds, follow-up entities (9378e53); exact-match quoting (cad1a50)
- [x] Relaxed retry and provider label (11bf084); figure drop (66da463); nullable fields (b4fb0df, 7040314)
- [x] RV-21, checker paths, provider setting text; live runs A..F and the provider decision (D-152)
- [ ] Medium and Big live runs with the new code (owner; see the report)

## AI commit-checkpoint policy, current-state page and first push (owner order 2026-11-11; branch `feat/research-yield`; safe-point tag `pre/ai-commit-policy-and-push-20261111-2142`; decisions D-154, D-155)

- [x] Policy: CLAUDE.md "Commit checkpoints", GLOBAL_RULES A.1, A.11, A.12 and the push override
- [x] `docs/implementation/CURRENT_STATE.md` (start-here page), index, HANDOFF marked historical, resume protocol fixed
- [x] History scanned for secrets, then pushed (branches and tags, no force)
- [ ] Typecheck is red (486 pyright errors, mostly `agents/compass` tests): separate task, owner decides
- [ ] `main` on `origin` is still the older tip; advancing it is the owner's call

## Research depth: overhaul of the Research agent (owner prompt 11 v3, 2026-11-13; branch `feat/research-depth`; safe-point tag `pre/research-depth-20261112-2220`; decisions D-156..D-160)

- [x] P0 Checkpoint (9efd933), tag, branch cut and pushed; decisions D-156..D-160
- [x] P1 Intake adapter (any Compass format), nine inputs previewed at zero cost, privacy guard, `compass-contract.md` (merged 17a6998; all nine inputs load: delhi unverified_no_baseline, the rest verified)
- [x] P2 Global provider-credit tracker (Tavily, Serper) and its panel in the console (merged 0ac0b11; the real `/usage` call and the browser check are still to do)
- [x] P3 Evidence quality: measuring tools fixed, checker v3, tighten and re-check, slots fixed (quote-first extraction and the bounded second-source pass were not built: D-167; recency stays as the existing stale and conflict flags)
- [x] P4 Discovery: official-first, entity follow-up, both engines on vendor topics, registries, languages and numbers, multi-country, planner and ceilings (merged 8fccfab)
- [x] P5 Build-grade content: provider dossiers, platform constraints, compliance register, typed values, lane decisions, depth by size (additive on `research.v5`, D-162; merged 6e1d062)
- [x] P6 Output shaping: ranking, digests, reference `pack(need_card)`, ranked confirm list (merged 6e1d062)
- [x] P7 Robustness: fetch retries, bounded extraction, timeouts at scale, failover cool-down, circuit wait (D-167, D-170); resume decided against; the Serper retest was one run (D-170)
- [x] P8 Docs: as-built note `docs/research-agent/depth-overhaul-as-built-2026-11-13.md`, evidence note, discovery note, spec contract, compass contract; `CURRENT_STATE.md` updated
- [ ] Live proof: done for the planted-error test, the re-extraction experiment, Small (Tavily x2, Serper), Medium (old ceilings), Big (Serper); **not done** (OpenAI credits exhausted, D-170): Medium on the final code, the consumer probe, Porto, Big on Tavily

## Model-vendor independence and the Research agent on Claude (owner instruction 2026-11-13; branch `feat/llm-providers`, safe-point tag `pre/llm-providers-20261113-2128`; decisions D-171, D-172)

- [x] W0 Checkpoint (8dadd8a), tag, branch; two stale doc edits kept out of the commit (they contradicted the spend record)
- [x] W1 Rule 14 in `CLAUDE.md` (rule 2 widened), gateway `CLAUDE.md`, gateway docs, Research README, `.env.example` (7578254, 5e6bba4)
- [x] W2 Gateway: `AnthropicMessagesProvider`, `RoutingProvider`, vendor on every `pricing.yaml` row, Claude prices, `ANTHROPIC_API_KEY` and `MODEL_ROUTES` spellings, vendor-aware doctor probe, import-linter and ruff bans, hygiene test (5e6bba4); structured-output limits (73fcd90); per-model `effort_floor` (7d198f1)
- [x] W3 Research: readiness and Preflight name what the routes need, `checker_vendor` from the gateway, no vendor name in the Research source (500f5c8)
- [x] W4 Live: smoke test; planted-error test for the checker (Haiku low, Sonnet low, Haiku medium); re-extraction experiments (Haiku, Sonnet, effort); schema checks of all 18 Research specs
- [x] W5 Live runs on Claude (Haiku 5.5): Small yoga (x3, final 19 of 19 slots), Porto, Medium Nashik (78%), Big freight (90%), consumer probe (not passed)
- [x] W6 Report `docs/research-agent/claude-provider-test-report-2026-11-13.md`, outputs saved in `docs/research-agent/outputs/claude-2026-11-13/`
- [ ] Not done (money, USD 4.66 of 4.95 booked): Medium and Big on Tavily, Dakar, Pune, hospital and Central America; Claude against the OpenAI model on the same day; a cross-vendor checker (needs OpenAI credits); Sonnet as checker at a higher effort; the hand spot-check of 60 facts per run; Compass still names the OpenAI model (rule 14 debt, listed in the report)

## Spec agent (feat/spec-agent; owner prompt 12 v4; decisions D-174 to D-188)

Safe point: tag `pre/spec-agent-20261114-0258` on `main` 4f16ded. The lines below are build status from git history. The proof gates (PS-0 to PS-12) are in `docs/spec-agent/BUILD-PLAN.md` and are not ticked here. Nothing is merged into `main`.

- [x] W0 Checkpoint: design docs 15 to 19 copied, `spec-core`, `compass-intake`, `spec` and `verify` packages scaffolded, layering contracts kept (e241bf6)
- [x] S0 Foundation: graph model and config (52cf31d), money wrapper and spend record (8b7eae4), portable call harness (d9191e3), validators V-01..V-45 as code (5c296e4), compass-intake reader (ef2f55b), vocabularies and libraries (a1b54db), consumer profiles and free-tool smoke tests (8c6c106)
- [x] S1 Deterministic core: R-code fixes (30a8c61), derivation with R-INV and the release planner, PS-2 on the three real exports (4ab1546), tokens, mock modes, hero skeleton, glossary (6d5b0f2), Contract v0, `spec check`, pack linter, consumption simulator (7fd334a)
- [x] S6a Bench skeleton: input discovery, auto-select and bench CLI (59dd6a5), static front end (ae96d80), service, HTTP API, fake app on 8150, `scripts/spec_app.py` and justfile recipes (e85710f)
- [x] S2 Product lane: run store and API contract (4c0ac9e), call runner through the spend guard, patches, orchestrator (3c23d34), Product lane, service and HTTP API (e85710f), Spec's own ledger per budget period (f789d7d), `LLM_MODE=live` as the one switch (1bfc1aa)
- [x] S3 Design lane: DSGN directions, tokens by code, GLOSS-L (326d289)
- [x] S4 Screens lane: SCRN, MOCK-HERO, BEHAV, COPY-L, G2-SUMMARY (98ef48d)
- [x] S5 Self-check, Verify for deep and proof tools: code steps and gate 3 with the skeleton to G2 (f8d1f36), Verify agent (b791d6d), proof tools under `evals/spec` (0f48350), `scripts/spec_run_report.py` (f08200a)
- [x] S6b Bench second half, offline parts: view data for preview, estimate, G1.5, G2 and content maps (ac27daf), API response shapes (9cb70eb)
- [x] Edge-case suite, 200 fixture cases in `tests/edge` (c6c946b): built; green on 2026-11-15 (237 passed, 40 strict xfails deferred on purpose per D-199; PS-9 live part is not run).
- [x] Spec Bench in a real browser (`agents/spec/tests/e2e/browser_check.py`, Chrome, 84 checks pass; screenshots in `docs/spec-agent/outputs/bench-check/`; D-198).
- [x] G1.5 structure moves applied, checkpoints invalidated on split change, and movable system screen flag (D-195, D-198).
- [x] Offline mock runs regenerated from merged code under `docs/spec-agent/outputs/mock-2026-11-14/` and offline proof rehearsal saved (D-197, D-198).
- [x] Live Quick run 6, single run, not scored: USD 0.0701, 16 of 17 calls clean, no fallback (f8623d0). Quick runs 1 to 5 are saved too (cf5513d, c6c946b, f8623d0).
- [x] Live Standard run, single run, not scored: USD 0.145, 22 of 25 calls clean, no fallback (05c30ca)
- [x] Live Thorough run with Verify, single run, not scored: USD 0.5382, 83 calls, status approved. Report `run_01M7CQCXT7XKPQKGVVT7JGYTQH.report.json` is saved in `docs/spec-agent/outputs/live-2026-11-14/` and is not in git yet.
- [x] Commits after the Standard report: 838368c and df80f8b (D-188, Verify maps reworded criteria back by code), 2f76b17, f97406a, 2ecef00 (Product lane, after the first Thorough run), c363dca
- Spend: the spend record reads USD 1.26 of the USD 5.00 cap (`uv run python scripts/spec_spend_check.py`, read-only, 2026-11-14). The eight saved reports add up to USD 1.08.
- [ ] S7 Proof and big runs (live): price check, PS-3..PS-7, PS-12a to PS-12c, PS-8, PS-9 live part, PS-10, Bench smoke. Not run beyond the three single runs above.
- [ ] Report: `docs/spec-agent/REPORT-<date>.md`, CURRENT_STATE, PROGRESS, Bench left running on 8130.

## Owner catch-up (2026-12-22; decision D-201; safe-point tag `pre/status-page-20261222-0911`)

- [x] Git, worktrees, local folders and `.env` checked (presence only); status page `docs/status/project-status-2026-12-22.html`, CURRENT_STATE banner, docs index entry (5726541)
- [x] `main` brought fully up to date: `origin/feat/spec-agent`'s last 2 commits merged with `--no-ff` (3a3c3bc, safe point `pre/main-sync-20261222-1035`, D-202)

## Context audit for the code generator (owner request 2026-12-22; no code changed, no live call)

Folder: `docs/status/context-audit-2026-12-22/`. Each step below waits for the owner's yes. Finding ids are in `findings.md` there.

- [x] Eight audits and the combined report (46f3dfa)
- [x] Research made reusable: 78 findings merged, cited code read again at `b1bee73`, a hand-over contract with one worked card, a script that measures again, and one wrong count corrected (37 of 37 list operations, not 36)
- [ ] The owner chose to go agent by agent, without credits and without drastic changes (2026-12-23): Compass, then Research, Spec and Verify, one session each. First: `docs/build-prompts/13-compass-context-fixes-prompt.md` (CMP-01, 02, 04, 05, 08, 09, 14). The steps below stay as the full list
- [ ] Step 1, stop wrong output (plain code, no live cost): SPC-01, 02, 03, 06, 07, 08, 10, 12, 18, CMP-14, RES-01 to RES-04
- [ ] Step 2, deliver what already exists: PCK-01 to PCK-05, PCK-08, DSG-01 to DSG-06
- [ ] Step 3, fix Compass (CMP-01 to CMP-11), then one large live interview (SCL-08; owner or lead)
- [ ] Step 4, build the same three screens from three inputs and let the owner rank them blind
- [ ] Step 5, Design step (DSG-10), only if step 4 shows a clear gain
- [ ] Step 6, 60 and 120 screens: PCK-06, PCK-07, PCK-10, SCL-01 to SCL-07

## Website design references (2026-12-22)

- [x] Saved the owner's five app-builder screenshots and six visual references locally and recorded the context of each in `docs/README.md` (32bdace). All 11 copies verified. Design choices remain open.

## `main` verified on Windows (owner request 2026-12-22; decision D-203; safe-point tag `pre/windows-fixes-20261222-1417`)

- [x] Every branch and tag on `origin` is contained in `main`; no conflict markers
- [x] Spec pack bytes and the Research folder lock fixed (d0eb844); seven test files made portable (5ffefe0)
- [x] Offline suite run in parts: no failure left. The Spec, Research, edge, Bench and console tests were run again after the fixes (3,321 passed, 40 xfailed, 85 skipped); the other packages, which the fixes do not touch, were run before them
- [x] Integration and end-to-end on the private Postgres: 763 of 763 passed. Lint, format, layers (11 kept) and docs check pass
- [ ] Type check: only the 11 changed files were checked; the 5 errors there are on older lines. The whole-repo state (486 errors on 2026-11-11) was not measured again
- [ ] `credits.py` has no cross-process lock on Windows (D-203)

## Compass context fixes (build prompt 13, then a second wave; owner 2026-12-23: no credits, no drastic changes, "test it, make it work without the API and when it is recharged"; branch `feat/compass-context-fixes`, safe point `pre/compass-context-fixes-20261223-0212`; decisions D-215 to D-224; not merged into `main`)

- [x] Fix 1, CMP-01: records a failed structure call left are marked `structure:floor`, drafted again, and skipped by "Approve all" (5018ca8)
- [x] Fix 2, CMP-02: parts of one answer join; language names become codes; a refused stated value becomes an open question (1b2198f)
- [x] Fix 3, CMP-04: "day one" and "later" set feature priority; freight 34/98/0 -> 52/70/10 core/extended/later screens (307360a, 1c4b057)
- [x] Fix 4, CMP-14: a document makes no twin roles or features (2e3f6b4)
- [x] Fix 5, CMP-08 and CMP-09: the outline call gets every fact (freight 72 -> 152), every module call the cross-cutting ones (3e14e9c, ee5d0d1)
- [x] Fix 6, CMP-05: "Approve all" leaves contradictions to the person (d24b662)
- [x] Live entry points follow `MODEL_ROUTES` for any vendor; every output schema checked against Claude's limits; the first live checks written in the runbook (8eb92d3, 7ffa300, 7cdd431)
- [x] BUG-21 and BUG-23, the repairable halves; both scenarios stay strict xfails for the rest (fb442bc, 936dddd)
- [x] Structure problems in plain words, CMP-13 in part (00b9309)
- [x] Compass type check green: tests 473 -> 0 errors; src, evals and `scripts/compass_latency_report.py` 0 (0c294de to 551100b, f5675da)
- [x] Verified offline on the final head: Compass 3,523 passed, 3 skipped, 8 xfailed (3,277 at 8fc4e6e; 246 new tests; existing tests changed only at type level, plus two batch-plan tests that now take their price from the routes and one emptiness check written as a list instead of a set); `compass-intake`, web console, security, contract and Research intake tests 695 passed; ruff, pyright, layers (11 kept) and docs check clean. Batch H in mock mode on yoga, marketplace, freight and hospital and the ten-persona eval give the same numbers as 8fc4e6e. Compass's Postgres integration tests passed (77) on the wave 1 code; wave 2 does not touch the store
- [ ] When credits return: the three live checks in `docs/runbooks/compass.md`, "First live checks after prompt 13" (owner or lead)
- [ ] Merge into `main`: the owner's yes. Research and Spec work on their own branches at the same time; decision numbers were split between the sessions (Research D-206 to D-214, Compass D-215 to D-224, Spec D-225 to D-234)

## Research improvements, small and safe (owner request 2026-12-23; branch `feat/research-improve`; safe-point tag `pre/research-improve-20261223-0209`; decisions D-206 to D-211)

Page: `docs/research-agent/improvements-2026-12-23.md`. Offline only (no key); four subagents in worktrees, merged by the lead.

- [x] Plan: scope, four work streams, what is left out and why (8e3f882)
- [x] robots.txt by our own RFC 9309 matcher; the three D-200 tests pass (8e1e314, D-207)
- [x] Store purchase rules only for digital goods and paid in-app content: 9 of 9 saved inputs to 0 of 9 (ac4e320, D-208)
- [x] The extractor is told the app kind, `rsch.extract.*` v3 (00d9737); a Brief conflict needs a fact about this app: 3 noise conflicts in the saved runs to 0 (a9f4c19, D-209)
- [x] `not_measured` lane score (6b27fb0) and `evidence_basis` on every item (35e0c12, D-210)
- [x] The second extraction try receives its retry keys; re-extraction sends the app line (424c04c, D-211)
- [ ] A live run to measure D-208 and D-209 (Small yoga Brief: the cancellation topic should hold class-cancellation facts); re-record extraction cassettes. Owner or lead, `LLM_MODE=live`
- [x] RES-01 to RES-04 in Spec's reader: done on `feat/spec-improve` (195d71a), outside this branch's scope
- [ ] Merge `feat/research-improve` into `main` (with the owner's yes)

## Spec agent context repairs (owner request 2026-12-23, overnight; branch `feat/spec-improve`; safe-point tag `pre/spec-improve-20261223-0220`; decisions D-225 to D-230; page `docs/spec-agent/improvements-2026-12-23.md`)

- [x] Plan and baseline re-measured on fresh offline packs (e6f6d85)
- [x] B: Research reaches Spec: typed data, partial runs, every pack within the share, gap objects, `evidence_basis`, providers per fact, brand words to the design call (1107f86, ffd4329, 4682d2e, 86fc182, 000b86f; merged 195d71a)
- [x] A: API contract: lists, bodies from final entities, who writes a field, standard operations, callbacks, route ids, duplicate routes, rule units (d413797, c3f19fd, 5528678, 3671455, aef4984; merged 6af0f17)
- [x] D: pack delivery: personas and journeys, reading lists, claimed equals real, platform versions, `build/` kept in git, deny and ask, one chosen direction, small theme (a3284d1 .. b1f0f1d; merged e27554c)
- [x] C: template origin and the person's priorities in the intake, real screens first, shared screens in every app, G1.5 banners, waiting screens and cut journeys, consent, everything in one release (2a180c5 .. 160d66a; merged 410e483)
- [x] Fixes found only on the merged branch: fixture marker (908515c), priority parity difference recorded (9379a62), auth matrix back to its size (b8542e7), research paging test (6c09e2b), one-file form decided on the one file (8840ee0)
- [x] Re-check on the four packs, `spec check` 0 blockers, ruff, format, layers (11 kept), docs check, pyright (no new errors)
- [x] Final combined offline suite on 8840ee0 (spec-core, compass-intake, Spec, Verify, Bench, edge, evals/spec, intake parity, security): 2,345 passed, 0 failed, 2 skipped, 39 xfailed (one strict xfail fewer: GAP-BG-1 is closed). The Bench server on this branch ran an offline freight run through G1.5 and G2 to an approved pack
- [ ] Not done here: a live run (owner or lead, rule 13); SPC-04, SPC-05, SPC-09, SPC-13, SCL-03, the rest listed on the page; merging into `main` (owner)

## Website version 4 in `apps/web/app/` (owner goal 2026-12-23; branch `feat/web-app`; safe-point tag `pre/web-app-20261223-0229`; decision D-235; brief `docs/frontend/WEBSITE-V4.md`)

- [x] Stack installed and scaffolded (ADR 0019 versions), tokens for four lights, liquid glass, logo, top menu, phone, prompt box, demo data contract, screenshot tool (e52191f, be9b52b)
- [x] Playwright against the static build, smoke and accessibility checks, unit tests (d2601ed)
- [x] Living meadow in Three.js (sky, clouds, wind, flowers, four lights, quality tiers, poster stills) (79d92e3)
- [x] Homepage: hero at every size, the composing transition, the scroll journey; section menu on phones (e88f6f5, 2199960)
- [x] Workspace: questions, Brief (Gate 1), research, Plan (Gate 2), handed off; three more example scenarios (dd0a2a7)
- [x] Sign in, projects, not found; phone polish (3dad87c); reload no longer signs out (f122982)
- [x] Integrated on `feat/web-app` and pushed: 128 unit tests, 34 e2e (79d92e3)
- [x] Review wave over the live meadow (public pages, signed-in area, motion and speed) against the quality bar (WEBSITE-V4.md section 8); page transitions fade the page layer (818ea3d, 62c83ea, 8579278, D-236)
- [x] Final check: 149 unit tests, 46 of 46 e2e, lint, typecheck, build, docs check; screens shot across the five sizes and four lights (b4c840f)
- [x] Path for ChatGPT's own pictures: `scripts/import-reference.mjs` and the "Reference picture" background (709ba43), rehearsed with a stand-in
- [x] ChatGPT's pictures came on `main` (afadda1); the background is V3's own photographs and motion, ported exactly, with day/night, pause and V3's tokens; the importer is removed (5ff3f12, ba56de6, D-238). Checked against V3's page: night pixel-identical, day 0.3/255 mean difference
- [x] The pages in V3's look: the first screen on V3's own geometry (its 1600 x 900 layout scaled by one CSS unit), V3's logo, font file (byte-identical), restaurant phone, composer with the iPhone/Android switch, the typing glide mirrored to ours (1980de1); the workspace at V3's real panel tint (.80 day, .91 night), V3's bubbles, reply box and switches (cc2b4ab); sign-in as V3's light-paper dialog by day, plain section labels, opaque words in the entrance (this commit). 47/47 e2e, 111 unit, axe clean by day and at night
- [x] Checked at 390 x 844, 820 x 1180, 1366 x 650, 1440 x 900, 1600 x 900 and 2560 x 1440 (V3's masters are 1672 px wide, so the photograph is soft on very large screens)
- [x] V3's microphone, as V3 has it: a notice that the demo takes typed ideas and that keyboard dictation works. Safari's engine (WebKit 27.2): the meadow draws at the display rate with the shadow-blur feather (no canvas `filter` there), the night blend, the typing glide and the workspace render, no page errors
- [x] Phones emulated in full (WebKit as an iPhone 15, Chrome as a Pixel 7: size, 3x pixels, touch, mobile browser): the meadow at 59-60 frames a second, no sideways scroll, typing by touch, the sign-in dialog fits, the workspace switches panes; the first screen fits an iPhone 15 in Safari (393 x 659) and a Pixel 7; an iPhone SE (320 x 568) scrolls a little for the approval line
- [ ] A check on a physical phone (owner)
- [ ] Owner looks at it and decides on merging `feat/web-app` into `main`

## Frontend assets on GitHub main

- [x] Added the complete V1–V3 references and V4 starting assets under [frontend design assets](../frontend/design-assets/README.md) (afadda1, D-237).
- [x] ChatGPT's frontend reduced to one version, Living Meadow; V1 and V2 removed, their useful notes merged into its guide (D-240)

## Combined branch `feat/combined-work` (owner 2026-12-23: all the work in one branch, not `main`; safe point `pre/combine-branches-20261223-1003`; D-239)

- [x] Merged with `--no-ff`: `feat/compass-context` (2a56d29), `feat/compass-context-fixes` (6885cfc), `feat/research-improve` (1af274b), `feat/spec-improve` (da93d86), `feat/web-app` (ca5413e, and again 6f37055 by the website session), and `main` at `afadda1` (bbb2a76); conflicts only in the shared pages, both sides kept
- [x] Decision numbers made unique: the website's D-207 and D-208 are D-235 and D-236, `main`'s D-206 is D-237 (the website session's later D-209 became its D-238 the same way)
- [x] The console layout test still expected `apps/web/app/.gitkeep`, which `feat/web-app` replaced with the website (e52191f); it now checks for the website (ad30fae)
- [x] Offline checks on the combined tree: Compass 3,523 passed after its merge, Research 2,267 passed after its merge; full offline suite on the final merge: 13,093 passed, 1 failed, 8 skipped, 47 xfailed (the one failure was a stale check for `apps/web/app/.gitkeep`, fixed in ad30fae; the web console tests then pass, 199 of 199); ruff, format, import layers (11 kept) and docs check pass
- [ ] Not run here: integration, end-to-end, pyright, the website's own tests (its files are identical to `feat/web-app`), anything live
- [ ] Merge `feat/combined-work` into `main`: the owner's yes

## Input of the front-end engine, three example apps (owner request 2026-12-23: only gather what agent 5 receives, do not build or design it; branch `feat/frontend-engine-inputs`; safe-point tag `pre/frontend-inputs-20261223-1244`; decisions D-242 to D-246; start at `docs/frontend-engine/README.md`)

- [x] Stand-in drivers: the real Spec and Research engines with answers from files, export label STAND-IN (4dac6a6, 2f8708f)
- [x] Small example, yoga: 16 screens, 5 tasks (dd427b9)
- [x] Compass and Research inputs of the medium and the enterprise example (5247b09)
- [x] Enterprise example, freight: 134 screens, 86 tasks, reading limit 42,000 (be9d2a4)
- [x] Medium example, home services: 58 screens, 36 tasks, reading limit 33,000 (9672591)
- [x] Guides, three reading tests (3 of 19 screens buildable without inventing a fact), `AGENT-HANDOFFS.md`, `PROJECT-STRUCTURE.md` (9c2568d)
- [x] Checks: `evals/spec`, the exporter tests and `tests/security` pass; docs check 0 problems. Not run: the 5 to 7 security tests that need PostgreSQL (it was not running), the full suite
- [ ] Not done: anything live; the engine defects of D-246 are open; the design of agent 5 is the owner's; merging into `main` (owner)

## Website version 5: from the idea to the code (owner request 2026-12-23, plan approved; branch `feat/web-studio`; safe-point tag `pre/web-studio-20261223-1304`; decisions D-250 to D-255; brief `docs/frontend/WEBSITE-V5.md`)

- [x] Phase 0, safety: tag and branch, Node 24 kept in `data/tools/`, all research saved in `docs/frontend/research-2026-12-23/` (tag `web-studio/safety-p0`)
- [x] Phase 1, base: paper, motion values, resting meadow and gust, step addresses, event log and replay, the project's frame with the phone that stays (tag `web-studio/base-p1`, 51 browser tests)
- [x] Phase 2, the five steps: questions and conversation (`bd8a287`), Brief and research (`d305234`), the plan's map (`a492dad`), the build with the code view (`23c2eb2`, `bcb71f0`); real recordings for three examples. The points left open at the hand-over are closed: the lost message (`f15fc29`), the plan's finder on a phone (`6887b8d`), the drawings' titles (see the open list)
- [x] Phase 3, around it, finished on the MacBook on 2026-12-23 (safe point `pre/web-studio-finish-20261223-2109`): homepage below the first screen and the example pages (`c4cad0f`, `c58e340`), projects and settings (`1edb83d`), every situation (`51d286d`, page `/dev/situations`), the connection to Compass, Spec and Research through the dev server's proxy (`d626acc`, `ef45320`, contract `docs/api/website-connection.md`). Walked with the real Compass and Spec in practice mode (`LLM_MODE=mock`): an own idea to "Plan version 1 approved", small and medium, with refreshes and a refused old version (`26fd2a2`, `scripts/live-walk.mjs`)
- [x] Phase 4, review, shortened by the owner at 23:06 (D-260): design, and keyboard, screen reader and phone. All three defects that break something and the ones that hurt most are fixed (rename, pause button on phones, 200 and 400 per cent zoom, focus after a step, wording before an approval). No separate speed review
- [x] Phase 5, finish: at `4974af8` all 196 browser tests in one run, 785 unit tests, types and lint clean, `tests/security` 131 passed (the comparison with real keys is skipped without a `.env`), documents; pictures of the main screens instead of every screen in six sizes (D-260); tag `web-studio/finish-p5`

Open, for later (dropped or found on 2026-12-23, none of it stops anybody from using the site):

- [ ] Weight (gzip, scripts): homepage 226.7 KB until loaded (goal 200); an open project 398 to 543 KB depending on the step (goal 350 before the code view). Known cuts: the drawn app screens of the homepage only when somebody types (about 15 KB), Research fetches the plan ahead (about 63 KB), Base UI's drawer and pop-up parts in every step (about 25 KB)
- [ ] Review of speed: frames per second, long tasks, layout shift and memory of the finished site (single measurements only: meadow 60 a second, plan map about 60)
- [ ] Keyboard and screen reader: a "Skip to the content" link, focus after a page change and after buttons that go away ("Take all", "Keep them all", "Close" of notes), Escape in the very moment the plan's finder closes, targets under 44 px on phones. White on the coral button measures 3.5:1; the homepage button's look is the owner's decision
- [ ] Never looked at: a real screen reader, a real iPhone, the Build step's code view by keyboard, WebKit for the whole journey, all six sizes in both lights
- [ ] Plan: ten small drawings in four examples show a title that is not the screen's name (`components/phone/ScreenTile.tsx`); names on the small map sit close to the phone below them
- [ ] Questions: "You decide" cuts its text before all answers are named (`components/questions/rows.tsx`). Brief: the text box still offers changes after the approval, in examples
- [ ] Live projects: not tried are two windows at once, stop and resume of the plan, a large idea, real Research. Gaps in the agents: Compass approves a Brief with an empty first version, Spec takes no changes to a plan, a failed Research run cannot be resumed (`docs/api/website-connection.md`)
- [ ] Not part of this round: going online (sign-in provider, domain, a server in place of the dev server's proxy), live models, the coding engine

## Two branches only, no branch per task (owner request 2026-12-23; D-256, D-257; safe point `pre/combine-all-20261223-1441`)

- [x] Merged into `feat/combined-work` with `--no-ff`: `origin/feat/frontend-engine-inputs` (5f6dcea), `origin/feat/web-studio` (3d0d75a), `origin/main` 17d42bf (dc9d1e6); every other branch had no commit outside it
- [x] Branch rule: work on the checked-out branch, a new branch only for a complete overhaul with the owner's yes, no branch or worktree per subagent (`CLAUDE.md`, `AGENTS.md`, `GLOBAL_RULES.md`, `AGENT_PROTOCOL.md`, `BRIEF.md`)
- [x] Checks on the combined tree (Mac): offline suite 13,093 passed, 0 failed, 8 skipped, 47 xfailed; ruff and format clean; import layers 11 kept; docs check 0 problems; website lint, typecheck, 436 of 436 unit tests and build pass. Not run: pyright, integration, end-to-end, the website's browser tests, anything live
- [x] Every other branch tip checked with `git merge-base --is-ancestor`, then the branches (local and GitHub) and the three worktrees deleted; all tags kept (D-256)
- [ ] Merge `feat/combined-work` into `main`: the owner's yes

## Clean-up: `.claude/` retired, caches in one place (owner request 2026-12-23; D-258, D-259; safe point `pre/cleanup-20261223-1539`)

- [x] `.claude/{agents,rules,skills,sessions}` moved to `docs/ai/` with `git mv`; current documents, nested `CLAUDE.md` files, `docs_check.py` and `.gitignore` updated; `docs/ai/README.md` added
- [x] One ignored `.cache/` for ruff, pytest, Hypothesis, import-linter and bytecode; `scripts/clean.py` and `just clean`, pinned by `tests/security/test_clean_script.py`
- [x] Removed 253 cache paths (121.5 MB) and the 102 MB `data/worktree-leftovers-20261223/`; `CLAUDE.md` has a folder-structure section and `just clean`

## Context map for agent 5, small and medium apps (owner request 2026-12-24; docs only, no code changed, no live call; safe-point tag `pre/context-map-20261224`; decisions D-269 to D-272)

- [x] Every item agent 5 needs, by layer, with today's state and the agent that must supply it: `docs/frontend-engine/CONTEXT-MAP.md`
- [x] Four screens, the global sheet and one ideas sheet written by hand in the proposed format: `docs/frontend-engine/examples/target-format/`
- [x] Build test, nine builds, two blind gradings: `docs/status/context-audit-2026-12-22/build-test-2026-12-24.md`; the cut as a script: `recut.md` beside it
- [x] 18 new findings in the register (SPC-22 to 29, PCK-14 to 17, RES-13, DSG-12, VER-01 to 04)
- [x] Test kit (24 points, briefs, tested sheet, nine builds, gradings) and the owner's wishes saved: `docs/status/context-audit-2026-12-22/build-test-kit/`, `CONTEXT-MAP.md` section 16
- [ ] Build it, in the order of `CONTEXT-MAP.md` section 14: the owner's go

## Division of work between the four agents (owner request 2026-12-24; docs only, no code changed, no live call; safe-point tag `pre/agent-duties-20261224-1530`; decisions D-273 to D-276)

- [x] One list of 47 things, one responsible agent each, and each agent's duties in depth: `docs/frontend-engine/AGENT-DUTIES.md`
- [x] Five tests: who can fill what and how many questions are left, the 51 real questions judged, how often an assumption is right, which facts reach the screens, who closes the open points: `docs/status/context-audit-2026-12-22/duties-test-2026-12-24.md` and `duties-test-kit/`
- [x] Five new findings (CMP-15, CMP-16, SPC-30, PCK-18, VER-05); corrections in `CONTEXT-MAP.md` (who divides, the rules row) and `AGENT-HANDOFFS.md` section 2
- [x] Features and size, after the owner's dating example: section 16, D-277, CMP-17, SPC-31
- [x] The whole discussion on one page, marked as not final: `docs/frontend-engine/DISCUSSION-SUMMARY.md` (D-278)
- [x] The agents seen as a product team, with a test of the market search: `docs/frontend-engine/PRODUCT-TEAM-VIEW.md` (D-279), `docs/status/context-audit-2026-12-22/market-look-test/`
- [x] Everything agent 1 hands over: `docs/frontend-engine/AGENT-1-PACKAGE.md` (D-280), findings CMP-18, SPC-32, VER-06; the whole discussion retold in `DISCUSSION-SUMMARY.md`
- [x] The whole role of agent 1 and how it asks: `docs/frontend-engine/AGENT-1-ROLE.md` (D-281), findings CMP-19 and CMP-20
- [x] Agent 1 for the owner's approval, with the new limits (at most 8 questions, the look apart), a complete package written out and a test with five readers: `docs/frontend-engine/AGENT-1-DESIGN.md` (D-282), `docs/frontend-engine/examples/agent-1/`, `docs/status/context-audit-2026-12-22/agent-1-package-test/`
- [x] The build prompt for agent 1, to be run in another session: `docs/build-prompts/14-compass-complete-package-prompt.md` (D-283)
- [x] Agent 1 is built with prompt 14: see "Compass complete package" at the end of this page (offline and STAND-IN only, not run live)
- [ ] The owner settles the open points of section 8 of the summary
- [ ] Build it, in the order of `AGENT-DUTIES.md` section 15: the owner's go

## Everything merged into `main` (2026-12-24, D-284)

- [x] `feat/combined-work` merged into `main` on the owner's order, with the knowledge of the session (`docs/frontend-engine/HANDOFF-2026-12-24.md`, chat log `634bc798`); safe point `pre/main-sync-20261224-2135`
- [ ] The offline suite had not finished when the owner asked to push: more than 10,000 of 13,153 tests had run with no failure; the rest, integration, end-to-end and pyright were not checked

## Compass complete package (prompt 14, 2026-12-24, D-285)

Offline only. **MOCK** = the scripted stand-in answers of the tests; **STAND-IN** = an assistant played the model from files. No real model was called: there was no key.

- [x] Records, look cards and the switch `COMPASS_PACKAGE`; the talk (feature card, two batches, look batch, ceiling 8), the writer, the second reading, the repair, the approval page, the document
- [x] Hand-over: Spec strips refused things and puts every rule on its screens, Verify searches for refused things; findings CMP-15 to 20, SPC-30, SPC-32, VER-06 closed (what was not measured live says so in `findings.md`)
- [x] Proof 1, questions (STAND-IN): one line 5 to 7, half a page 5, full documents 3, "you decide everything" 1; look 4, 4, 1 to 2, 0
- [x] Proof 4, checks: small app 12 screens, 0 findings left; medium app 26 screens, 2 left, none serious. Planted contradictions found by a second reader who knew nothing: 4 of 5 and 5 of 5
- [x] Proof 5, through Spec offline: 76 of 76 and 79 of 79 rules on their screens; planted refused features nowhere as something to build
- [x] Proof 7, a builder who sees only the package (STAND-IN), serious product points on four screens: 2 (small), 1 (small, from a document), 1 (medium); limit 3
- [x] Proof 9, the whole talk in the browser from the first line to the yes (MOCK)
- [x] Saved: `docs/compass/outputs/stand-in-package-small-laundry-room.*` and `stand-in-package-medium-trek-partners.*`
- [x] Proof 10, everything offline on the final code: Compass 4,030 passed; Spec, Verify, spec-core, compass-intake, security and contract 2,043; the rest 7,603 with 1 failure that is older than this work (a logging test that depended on the order of the tests; fixed in `17265fe2`, those files run again, not the whole group); integration 554; end-to-end 210; website check 790 and build; ruff, 11 import layers, docs check clean. pyright: 0 errors in `agents/compass/src`; 14 older ones in Spec and spec-core stay
- [ ] **Three live talks** (needs a key, under USD 1.00): `LLM_MODE=live uv run python -m evals.compass.live_talk`; then read the three packages by eye
- [ ] The package is long (small app about 16,000 words, medium about 19,700; the hand-written example 9,249): shorten it once a real model has written one
- [ ] Known limits: `docs/packages/compass.md`, section "The complete package"

## Agent 2, Market Research: design and build prompt (2026-12-25, D-300; built the same day)

- [x] The role settled with the owner: how the best apps solve each feature, path and screen; one book; agent 5 is the reader that counts most
- [x] Tried by hand: old queries against better ones, Keenable's search and page reader without a key, pictures in help articles and stores; the results stand in the prompt (sections 5.1 and 6)
- [x] The build prompt for a cloud session: `docs/build-prompts/15-market-research-agent-prompt.md`
- [x] **Built with prompt 15** on `claude/festive-dijkstra-88xua2` (start `10fa349`; D-302 to D-309, D-312, D-314, D-315, [ADR 0021](../adr/0021-research-book-and-pictures.md)): twelve steps and twelve calls in `agents/research/src/mde_research_agent/book/`, Keenable and the Apple store as search services, pictures through the gateway for two vendors, a trace with `why`, the book view in the app, the reader for Spec
- [x] Real searches, no model (`--search-only`): run C (trek partners, medium) 248 web searches, 304 pages, 38 pictures
- [x] Two STAND-IN runs, labelled as such: run A (laundry room, the whole package) and run B (food rescue in Thessaloniki, a slice). Books and numbers: `docs/research-agent/outputs/stand-in-2026-12-25-book/`
- [x] Fresh eyes: a bug hunt (12 findings, all fixed, D-312), four screens built with and without the book (21 against 41 things made up), 50 random finds judged (33 useful)
- [x] Everything offline on the final code, in parts: Research, gateway, readers, measures, security and contract 3,892 (1 skipped: it needs a `.env`); Compass 4,032; Spec, Verify, spec-core and contracts 2,733 with 3 failures when the tests are spread over processes (an old test in `lanes/screens/test_scrn.py` emptied a pack that other tests share; the same three fail on `10fa349`; mended after the merge, D-316); the other packages 3,325; apps and evals 792; edge, scenarios and web console 440; Research app's front end 39. With a private PostgreSQL: integration 527, end-to-end 218. ruff, 11 import layers, docs check clean; pyright on every changed file: 2 errors, both older (`agents/spec` `service.py`, `critic_vendor`)
- [x] One more real search run on the final code: 71 searches, 34 pages, 10 pictures, no error
- [ ] **A live run with a real model** (needs a model key, small app, limit USD 1.50): `LLM_MODE=live uv run python -m mde_research_agent.book run --export docs/compass/outputs/stand-in-package-small-laundry-room.json --out data/book-runs/my-live-run`; then read the book and compare it with run A
- [ ] Known limits: `docs/frontend-engine/AGENT-2-DESIGN.md`, section 8

## Repairs carried over from the other build of agent 1 (2026-12-25, D-310, branch `claude/compass-fixes-on-main`)

- [x] Colours said in words: refused, too loud, for the buttons (`engine/look_words.py`)
- [x] The answer about the country reaches the line about the place; Spec reads the country out of it (`engine/package_change.py`, `mde_compass_intake/formats.py`)
- [x] "No X" for something new is kept as refused; plain sentences are read without a model (`engine/package_typed.py`, `cmp.package_text` version 2)
- [x] Offline on `29e0d48f`, no failure: Compass, intake, contract and security 4,470 passed; Spec, Verify and spec-core 1,619; apps 949; evals and the other cross-package tests 342; Research 2,272; the other packages 4,144; database and end-to-end 764. Agent 2's code of 2026-12-24 reads `pt` out of the saved small package after its country question is answered; before, nothing
- [ ] Not proven with a real model: the new touch in the prompt of `cmp.package_text`
- [x] Merged into `main` with `--no-ff` (owner: "Merge into main"); `main`'s agent 1 is the one that counts (D-311)
- [x] (done with D-434) Agent 3 (`claude/sweet-shannon-8baen7`) is built on the other agent 1: its own commits move onto `main`, and its package reader learns `main`'s package

## The fake Research server's last event (2026-12-25; tests only, no live call)

- [x] A run of `apps/web/tests/fake_research_server.py` shows its final status and its last event together; `test_a_run_plays_the_documented_event_sequence` no longer fails under load (`746a87f`; 12 full runs of the file on a busy machine, 43 passed each)
- [x] Known and left as it is (owner, 2026-12-25: "Leave it as is"): the real service has the same gap when a run ends well. `_commit` in `agents/research/src/mde_research_agent/service.py` sets the status and then writes `run.finished`. A snapshot in between lacks the last event, and the event stream can close without it; the test console recovers by asking for the status again

## Agent 3, Spec: the role (2026-12-25, D-320 to D-322; docs only, no code changed)

- [x] The role settled with the owner: `docs/frontend-engine/AGENT-3-DESIGN.md`
- [x] The owner chose the build of Compass that counts: `claude/pensive-davinci-ux3tv0` (D-323). It is not merged (since replaced: D-311)
- [x] One real screen written out in full as the depth target: Appendix A of prompt 16
- [x] The build prompt for a cloud session: `docs/build-prompts/16-spec-agent-prompt.md` (D-323)
- [x] Build it with prompt 16 (done: the section below, D-434)
- [x] Prompt 15 and which Compass agent 2 starts from: settled by events (agent 2 is built, D-300; D-311)
- [ ] A live run with a real model: needs a model key (see the section below)

## Agent 3, the build book (prompt 16, 2026-12-24, branch `claude/sweet-shannon-8baen7`)

The order word for word: `docs/build-prompts/16-spec-agent-prompt.md`. Design: ADR 0022. How it works: `docs/packages/spec-agent.md`, `spec-core.md`; how to run it: `docs/runbooks/spec-agent.md`. Decisions D-320 to D-433. Safe point: commit `877229c0` (the tag `pre/spec-book-20261224-2244` could not be pushed from the cloud session, D-338). `SPEC_BOOK=off` brings the old lane back.

- [x] Wave 0, the shapes: records, store, keys, trail, empty lane, new optional fields of the package, made-up inputs (c5fa1b17, 8b0292c2)
- [x] Wave 1: the calls of the backbone and the looks, both halves of every screen, the side works, 20 checks, the printed book and its portions, the second yes, API, test console and website, evals (454219f6 to 569a0f8f)
- [x] Wave 2, stand-in runs with subagents as the model: A (the whole small app, 20 screens), B (the backbone of the medium app and its main path, 7 of 30 screens) and C (five characters, looks, layouts) finished and approved. The branch of agent 1 had not moved since `877229c0`
- [x] Wave 3, fresh eyes: a bug hunter, 16 planted faults (all found), three builders twice, two builders on one portion, a blind judge of the free half three times, a judge of both whole books, a comparison with Appendix A. What was real is repaired (D-384 to D-433)
- [x] Finish: books A and B and the looks of C under `docs/spec-agent/outputs/stand-in-2026-12-25/`; every number, the bad ones too, in `docs/evals/reports/spec-book-stand-in-2026-12-25.md`
- [x] Last full offline run, on `22b70356`: agents/spec and evals/spec_book 1,282 (1 skipped), spec-core and compass-intake 1,189, evals/spec, spec-bench, `tests/edge` and Verify 453 (39 expected failures, as before), contract, scenarios and security 260; import layers 11 kept; pyright on both packages 149 errors (151 before the work); the nine old exports give the same hashes. Website `pnpm check` 849 tests on `722e7775`, unchanged since. Not run: integration, end-to-end and the five security tests that need Postgres
- [ ] **Not reached, measured and said:** two builders arrange a screen alike (0 of 4 clearly different, asked: 2); the version with the free half was preferred in 1 of 8 pairs in the last round (asked: most); builders make up more than 3 facts on three of four screens; the judge of whole books fails both books on "true to the package" and "useful to the developer"; the sheets are longer than the order expected
- [x] (done with D-434) **Agent 3 is on no other branch yet.** The owner's decision D-311 on `feat/combined-work` takes agent 1 as it is on `main`; agent 3's own commits (those after `877229c0`) still have to be brought there. Tried in a throwaway copy: ten files collide, all solved by keeping both sides. Decision numbers D-300 to D-316 and ADR 0022 exist twice
- [ ] **Live proof, not run:** the cloud session has no key. Command and expected cost: `docs/runbooks/spec-agent.md`

## Everything on one branch (2026-12-25, D-434)

- [x] Restore tags made (local only: this cloud session may not push tags); branch tips written into D-434
- [x] Merged: `feat/combined-work`, the web test fix, agent 3; recorded without files: the other builds of agents 1 and 2 (d60f2a86, 86cd0f8d, a7c4d468, c3e7839c, 8aa117e0)
- [x] Brought over from the other agent 2: Gemini vendor (9268d802), limit fix (3759b657), books and report (df26f063)
- [x] Published to `main` and `feat/combined-work` (61de5957). The owner had `main` updated before the last test run ended; it passed afterwards
- [x] Offline checks of 61de5957: 16,046 Python tests passed, none failed (agents 8,374; packages, apps, tests and evals 6,908; integration and end-to-end 764). Website: two tests fail, as they did on both branches before the merge. They need Node 24, which the project asks for; the cloud machine had 22. On Node 24 all 840 pass (2026-12-26)
- [ ] CI on `main` is red at the type check, as before the merge: 249 errors then, 255 before. CI stops there, so it runs no tests. Fixed on `claude/charming-goldberg-7hp0qu` (next section); `main` has it only after the owner's yes


## Agent 5, the build harness: research (2026-12-26, D-435)

- [x] Architecture proposal written from the build book, seven open-source code bases and current Expo pages: `docs/frontend-engine/AGENT-5-HARNESS.md`
- [x] Owner: we build our own harness from open-source references (D-438)
- [x] Handoff note for the next session: `docs/frontend-engine/HANDOFF-2026-12-26.md`
- [x] The owner's three code bases to study are cloned next to the repository: Pi, Cline, OpenHands SDK (note: "The code to study")
- [x] Study of Pi, Cline and the OpenHands SDK against the requirements: comparison, blueprint and verdict (D-441): `docs/frontend-engine/harness-study/README.md`
- [x] Full sweep of the three, proposed architecture and pipeline, attacked by three critics (D-442): `docs/frontend-engine/harness-study/architecture.md`, `pipeline.md`
- [x] Second version of that design after finding 22 flaws in the first (D-443): `docs/frontend-engine/harness-study/flaws.md`
- [x] Two outside reviews of the design checked and the correct points worked in (D-444): `docs/frontend-engine/harness-study/reviews.md`
- [x] Third outside review checked; the full design written as chapters, attacked and fixed (D-445): `docs/frontend-engine/harness-design/README.md`
- [x] Owner: Pi is the base (D-446)
- [x] Everything about agent 5 gathered in `docs/harness-study/` (D-447)
- [ ] Open: the owner's other choices on that page; the look test and the hand test before any harness code

### Agent 5, the coding harness: code (2026-12-27, D-448 to D-450, branch `claude/harness-study-implementation-33189d`)

- [x] Plan, contracts, skeleton (b072a3d4): `docs/harness-study/implementation/PLAN.md`
- [ ] The parts and their join: state in `docs/harness-study/implementation/STATUS.md`
- [ ] A build with a real model (needs a key and `LLM_MODE=live`)
- [ ] A run on a phone or simulator (needs Xcode or an Android SDK)
- [ ] Owner: the seven choices in that README; then the look test and the hand test (experiment 0.5) (nothing is built before it)
- [ ] Owner's four choices from that study (its README, "Your choices")
- [ ] Owner's answers to section 19 of that page
- [ ] First experiment (section 18): not started
- [x] Every part written by 24 builders and pushed at the owner's 02:30 stop (4f1a2ea7 to 35a13f44 and the commits after them). Proven and not proven, per part: `docs/harness-study/implementation/STATUS.md`
- [ ] First open item: unit tests and one complete check on a quiet machine, then Box by Box opened in a browser, then one complete practice build (STATUS.md, "What to do next")

## Type errors, and each agent alone or in one flow (2026-12-26, D-439)

- [x] Type errors 249 -> 0 (`pyright`); ruff, format, layers clean; 6,134 tests of the touched folders pass (70a8cb95)
- [x] `just flow`: the agents and the website, together or one at a time; each agent's own page loads without errors (43c43c16)
- [x] The website reads agent 2's research book; walked offline from the first question to an approved plan (44bb5084)
- [ ] Live, not run: no model and no web search was called

## Trace and eval (2026-12-26, D-440)

- [x] `just trace` and `just eval`; errors shown by `just flow`; checked on one offline walk (196 calls, three agents) (c0b31a2e)

## Meta as a model vendor (2026-12-26, D-451)

- [x] Meta provider, prices, key, doctor probe, offline tests and docs; full offline unit run: 15,309 passed, 8 skipped, 46 xfailed, 0 failed
- [ ] Live, not run: no call to Meta has been made

## All branches into main (2026-12-31, D-452)

- [x] Three unmerged lines merged (5e987e00, aeea9e27, f103e168), rule-test wording fixed (a9000b38); unit, integration and end-to-end run
- [x] Harness unit tests on a quiet Mac: 678 pass, 3 fail, 7 skipped (ff9ea2fb)
- [x] Owner approved; 10 branches removed on GitHub and 6 on the Mac, each tip checked to be in `main` first

## Agent 5: make it work, phase by phase (2026-12-31, D-453)

The active work. The proofs and how to work: `docs/harness-study/implementation/START-HERE.md`.

- [x] Prepared for cloud machines: setup and reference scripts, the start page, `harness/CLAUDE.md`, practice mode runs on Linux (not yet run on one)
- [x] 1 Green ground: `pnpm check` passes on Linux: 723 pass, 2 skipped, the macOS box (33eedb5)
- [x] 2 One app opens: the reference app and its browser tests: 5/5, 14 browser tests, on Linux (0f92296)
- [x] 3 Every screen of both sample books opens: skeleton.test.ts 18/18, Box by Box 20/20, Morning Bread 7/7, gym classes 8/8 (f042019)
- [ ] 4 One whole practice build reaches the first preview: reached on a clean build of 466bcb4 (one resume after a memory kill), 2 screens real, 18 placeholders; `practice-build.test.ts` not yet run to its end
- [ ] 5 Five wishes and a restore land
- [x] 6 The database switch passes and the data survives: 6/6; store on PostgreSQL 16 with the pg driver 80/80 (f0541b5)
- [x] A One vendor's key is enough for a live build: by unit tests with a fake env, no real call (63b5231, D-455)
- [ ] C A second sample app of about 8 screens passes check (e9f7d50) and phase 3 (f042019); phase 4 not yet
- [ ] D What is not written is written
- [x] `MORNING.md`: what is done, what is not, how to test with a key
- [ ] 7 One small real-model build (needs the owner: keys, spend limit, the Mac)
- [ ] 8 The app on a real phone (needs the owner)

## Agent 2, Research: reads all of Compass, deeper, cost and yes (2026-12-31, D-467 to D-471; safe point `pre/research-20261231-2206`)

- [x] Every package field read, with a test for unread keys (5aa1e560)
- [x] Depth by size and richer screen sheets; open points and leftover notes searched (96cf049f, 5136e255, 1dd52271)
- [x] Search only with a key; pages checked in parallel; no search twice (6e1c7beb)
- [x] Cost before the run, `cost.json`, the recorded yes on Research's page and the website (6c3f014d)
- [x] High and medium reasoning effort, higher output and time limits (f77bd130); stop when the model never answers (72ddecd3)
- [x] Offline runs: both stand-in packages, one offline Compass talk, one enlarged package (largest prompt 26k tokens)
- [x] First live run, up to the money cap: partial book, USD 2.01 (`data/book-runs/laundry-haiku-a`)
- [x] Fixes from that run, offline: wait for a half-open breaker, `enhance_sheet` at medium, real cost from the ledger, estimate set from the measured calls (D-472)
- [x] Second sitting on the same run (owner's yes, caps 3.50 and 5.00): all 12 screen sheets written, USD 2.64 in all
- [x] Third sitting (owner's yes, shared cap 6.00): every sheet written, USD 3.22 for the book; status partial
- [x] Book checked against the package by a second reader: it goes against it in places; a sheet now also gets what other records say about it (D-473, not proven live)
- [ ] The second live run and the quality bar (not made: it does not fit in the USD 8 ceiling)

## Agent 4, Verify for the build book (2027-01-01, D-490 to D-498; safe point `pre/verify-20270101-0207`)

- [x] Research and Spec up to `b9e069fe` merged into Verify's copy (`fa9d3944`)
- [x] Verify's own side, offline: port, four calls, the person's choices by code, `verify.json`, planted faults, tests (`1fd6a070`)
- [x] Spec's work up to `20100881` and Compass merged (`b11006dc`, `96c87558`, `b4f84403`)
- [x] Wired as `book_verify`, the estimate, what approval shows, `book verify <run>`; offline the builder's check says ready and reads `verify.json` (`581d8167`, `d6193eaf`, `e62cfd41`)
- [x] Live: a six-screen book, six planted faults, a second reading (`6a7c320b`, `1d671ebf`, `db917c92`, `1fe3a7d6` mend what they showed)
- [x] Merged into `main` and pushed on the owner's word; safe point `pre/verify-main-20270101-0608` (undo: `git revert -m 1` of the merge). Full unit suite 15,306 passed, website 842, types, lint, layers
- [ ] Not met: 5 of 6 planted faults (3 were), and a good book left unchanged (23 more notes)
- [ ] Not done: a live book through Spec's last check step and the builder's check (money)
- [x] Spec's planted-fault test failed once their work was in: the planted gap between zones is allowed since `b9e069fe`, so the fault is now a zone with no height (`evals/spec_book` is outside the regular suite)

## Agent 1, Compass: captures, assumes, details, shows and lets change (2026-12-31, D-475, D-476; safe point `pre/compass-20261231-2308`)

- [x] Haiku limits; a failed step is named and can be redone (28d6bc4f)
- [x] Money and platform cards, guest and social sign-in, a picture question, assumptions instead of questions (28d6bc4f, f0d05070)
- [x] Only certain features pre-ticked, additions marked, admin side, only what can be built (7fe8a4c1)
- [x] Screen states and pictures, message channel and refusal, status colours, effects; the later agents read them (28d6bc4f, c91c3904)
- [x] One size table (4a4a7801); phones, paying and people changeable at approval (64520a43, f7c886cb)
- [x] Live talks on Haiku 5.5 (2027-01-01): both reach approval, 6 questions or fewer about the app, every screen with content, actions, rules and the four states; code now mends what they showed (4c604bcc, 93804cdf). Last runs: village bread oven 19 screens, USD 0.35; trekking 18 screens, USD 0.48; each about 20 minutes; Compass spent USD 1.55 in all
- [x] Mended what those runs showed (D-477): more calls at once and a lighter outline, a screen budget, screen errors no longer messages, the missing record and the double question, the seed research fallback (bc0ca35d); a kind of person can be removed (8299d41d)
- [ ] Not proven live (spend guard at 80%): the speed (about 12 minutes expected, not measured), the steadier size, the message list and the seed research fix
- [ ] No talk of 40 or more screens has run; Hindi not run live; the older interview and structure paths are gone since D-520 and D-521


## Agent 3, Spec: a complete book a builder cannot misread (2027-01-01, D-480 to D-489; branch `claude/spec-agent-improvements-5edd0b`)

- [x] Sonnet 5.6 priced, every call priced by its route, the two screen writers on the cheap route (24abcf67)
- [x] A live book is never silently basic: a failed foundation part ends the run as partial (d9962c5e)
- [x] The book written the way the builder reads it, three more checks, a bench yes recorded as test approval (598eb4fe)
- [x] Signed in and out, lists, forms and design said once by code; "More" screen, motion, plural words (b9e069fe)
- [x] Room to think for a cheap model on the big calls (6f173c32, 9105913e, a5cc0d1f)
- [ ] Live run A read through: stopped for money at 7 of 12 screens; those written are rich
- [x] Research merged from main and its data given to every step that can use it (0a656f6b)
- [x] Compass and Verify merged from main (abdc9229); each new Compass field reaches the book, with a test
- [x] The website says calls, USD and minutes and waits for a yes (1cf9d5b9)
- [ ] A complete live book, then runs B and C (need money and the owner's yes: USD 0.16 left of Spec's 5)

### The owner's five phases (2027-01-01, D-499, D-500)

- [x] Before them, the four blockers of a real run: Haiku's room and jobs (8597546d), earlier decisions reach later workers (2245b14c), effects in the browser (3a2c09af), the repository's `.env` (c4fe7ffc)
- [x] Phase 1, context: smaller packages, a size limit per job, fewer re-reads, a handover that remembers, the kit read by the compiler
- [ ] Phase 2, the whole flow with the practice model, to the backend
- [ ] Phase 3, premium look
- [ ] Phase 4, plug-ins and watching
- [ ] Phase 5, real testing: gym app, golden app, phone

## Branches into `main`, old code out (owner 2027-01-01; D-520 to D-522)

- [x] Every branch except `claude/agent-5-phase-5-c1d1fc` is in `main`; `feat/combined-work` moved forward to `main`
- [x] Compass: the old drafting of screens removed (f643deb8)
- [x] Compass: the older question engine removed (d26737ac)
- [x] The one test that failed on `main` passes again (2fecf7a0)
- [x] Phase 5 is in `main` too; every commit GitHub recorded is in `main` (D-523)
- [ ] The owner deletes the three merged `claude/*` branches on GitHub (this machine is refused)
- [ ] Left for later: the talk without the package (cut 3 of `PLAN-compass-old-code-removal.md`) and the old Brief sections (after A17)
