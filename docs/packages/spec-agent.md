# spec-agent

Package `mde_spec_agent` (`agents/spec/`). The third engine: it turns an approved Compass Brief (and Research) into one static Spec Pack for the front-end engine, and carries the standalone Spec Bench. Imports only `mde_core`, `mde_contracts`, `mde_llm_gateway`, `mde_spec_core` and `mde_compass_intake`; never another agent, `mde_flow`, `context-api` or `web` (contract `spec-agent-isolated`). Verify is loaded through the entry point `mde.spec.verify`, never imported.

- **Run** (`run/`): file store with single-flight per program, dense resumable events (`spec.event.v1`), checkpoint keys that carry versions and the route fingerprint, patches (a killed run resumes to identical bytes), the orchestrator (stages, gates G1.5 and G2, partial reasons), adaptive concurrency computed from the profile, the code steps and the pipeline.
- **Money** (`spend/`): the hard cap USD 5.00 (`SPEC_LIVE_BUDGET_USD`, tripwire `SPEC_TRIPWIRE_USD` 4.50, launch environment only), integer micro-USD, a file lock, reserve-before-call, fail-closed accounting, `POST /api/stop`, `scripts/spec_spend_check.py`. Every Spec and Verify call passes one wrapper.
- **Calls** (`calls/`, `lanes/`): the call runner (one re-ask per node, deterministic fallback, budget stops propagate) and the Product, Design and Screens lanes.
- **Derive** (`derive/`): facts, detail profile, R-INV inventory, release planner (pull-in rule, consent), seed graph.
- **Bench** (`bench/`, `views/`, `service.py`, `api/`): input discovery and auto-select, view data, the HTTP API ([api/spec-agent](../api/spec-agent.md)), `scripts/spec_app.py`. Front end: `apps/spec-bench/`.

## The build book (2026-12-25, prompt 16, [ADR 0022](../adr/0022-build-book-fixed-and-free-half.md))

A Brief with a complete package (`Brief.package`) becomes a **build book**: a fixed half ("works": what must hold) and a free half ("looks": three complete looks, two or three layouts for each screen, from which the builder chooses). A Brief without a package takes the way above, unchanged. `SPEC_BOOK=off` sends every Brief the old way.

- **Lane** (`lanes/book/`): one folder for each call (prompt, answer schema, mock handler, validators), `backbone_*.py` (the brief loosened line by line, decisions, things, ways, server calls), `screen_*.py` (sheets, layouts, second writing), `side_*.py` (paths, messages, words, test data, the page for the person), `judging.py`, `step_*.py` (the order of the run). Every step is code; a call is one question with one checked answer.
- **What it reads**: the package in either shape of agent 1 (`mde_compass_intake.book_package`, D-411) and the research book of agent 2 (`research_in.py`), whose short numbers are written the long way, quotes and links excepted.
- **Engine** (`lanes/book/engine.py`): asks, checks, keeps. An answer is kept under a key made of the prompt, the answer schema and what it was given (`book_key`). A run that starts from an older one (`from_run`) asks only what changed; what nobody touched stays byte for byte.
- **What writers know of each other**: names come from one name book, and a second writing also reads what the finished sheets of other screens say about its screen (`blocks.arrives_text`): who opens it, what is handed over, which sentence it has to show. This does not count for the key of an answer.
- **Checks and repair**: 20 checks of `mde_spec_core.book` name the order that can close a hole; that order is asked once more with the exact hole. What stays open is flagged and said, never hidden.
- **Server calls without overlap** (`backbone_operations.py`, `backbone_once.py`, `backbone_join.py`): several orders write at the same time, so code says who writes what. A change of state belongs to the order that has the screen with its button; the ready-made calls for accounts and files are written once and named to the others; "load again whatever brings this thing" is filled in by code when all calls are there (D-348, D-350).
- **The judge** (`judging.py`, `judge/`) never wrote what it judges, sees no names, and puts every idea, look and layout to four tests: does it fit any app, is it like another one, does it feel at home on a phone, does it fit this app. What fails goes back once with a reason; what stays may carry small faults (`mend`), which also go back once and are then printed for the builder (D-346, D-354).
- **Second yes** (`views/book_looks.py`, `service_book.py`): the person sees the plan in plain words, three looks and the layouts of the most important screens. The yes binds the hash of the whole book and the chosen look; an approved book does not change.
- **Reading a run**: `uv run python -m mde_spec_agent book show|why|trace <run>`; the same over HTTP in [api/spec-agent](../api/spec-agent.md).
- **Quality without a model**: `evals/spec_book` holds 16 planted faults, the measures, the blind judge's sheet, five small apps for the looks, and `stand_in.py`: runs in which people or assistants write the answers to files. Such books say STAND-IN.

## Changes of 2026-12-23 (Spec context repairs, [improvements page](../spec-agent/improvements-2026-12-23.md))

- **Research in the product calls** (`lanes/product/kit/research.py`): every pack is read, not only the first, inside the existing share of 25% of a call's input cap; lines go in whole, most relevant first, and a `LEFT OUT n` line counts the rest. A partial run feeds its verified items and names its gaps. Typed data is shown in one short clause per item.
- **Providers** (`derive/providers.py`): judged per fact (a provider is citable once one of its facts is official or corroborated, and only those facts are cited); the Brief's own and in-country providers come first. Rule R21 is unchanged.
- **Design input**: the design call's existing brief field carries the brand colour words, the logo, the users, where the app is used and the liked apps.
- **Release** (`derive/release.py`, `derive/inventory.py`): a template screen whose features have real screens waits (reason `template`) unless it is a step of a role's core journey; a feature that enters through a template screen brings its real screens (`real_first`); borrowed features never count as cover. "Everything in one release" includes every screen that is not a template placeholder or a user deferral.
- **Seed** (`derive/seed.py`): standard operations (sign-in, session, account, device token, upload) are added from data, system screens call them, routes get record ids and a stable suffix on a clash, screens shared by several apps list them in `app_ids`, an app with recorded consent carries `consent_id`.
- **Gates**: G1.5 stamps recorded consents on the graph and its view lists `banners`, `waiting` and `journeys_cut`; the honesty note `structure_template` says how much of the Brief is template; a run resumed after G1.5 keeps its intake banners and flags (it lost them before).
- **Code steps** (`run/steps_code.py`): CRUD bodies are rebuilt from the final entities at join and assemble (`sync_contract`), and the chosen design direction is marked.

Run: `just spec-dev` (or `scripts/spec_app.py start`), `uv run python -m mde_spec_agent bench auto|run`. Test: `just spec-test`.
