# spec-agent

Package `mde_spec_agent` (`agents/spec/`). The third engine: it turns an approved Compass Brief (and Research) into one static Spec Pack for the front-end engine, and carries the standalone Spec Bench. Imports only `mde_core`, `mde_contracts`, `mde_llm_gateway`, `mde_spec_core` and `mde_compass_intake`; never another agent or an app (contract `spec-agent-isolated`). Verify is loaded through the entry point `mde.spec.verify`, never imported.

- **Run** (`run/`): file store with single-flight per program, dense resumable events (`spec.event.v1`), checkpoint keys that carry versions and the route fingerprint, patches (a killed run resumes to identical bytes), the orchestrator (stages, gates G1.5 and G2, partial reasons), adaptive concurrency computed from the profile, the code steps and the pipeline.
- **Money** (`spend/`): the hard cap USD 5.00 (`SPEC_LIVE_BUDGET_USD`, tripwire `SPEC_TRIPWIRE_USD` 4.50, launch environment only), integer micro-USD, a file lock, reserve-before-call, fail-closed accounting, `POST /api/stop`, `scripts/spec_spend_check.py`. Every Spec and Verify call passes one wrapper.
- **Calls** (`calls/`, `lanes/`): the call runner (one re-ask per node, deterministic fallback, budget stops propagate) and the Product, Design and Screens lanes.
- **Derive** (`derive/`): facts, detail profile, R-INV inventory, release planner (pull-in rule, consent), seed graph.
- **Bench** (`bench/`, `views/`, `service.py`, `api/`): input discovery and auto-select, view data, the HTTP API ([api/spec-agent](../api/spec-agent.md)), `scripts/spec_app.py`. Front end: `apps/spec-bench/`.

## The complete package (D-285, SPC-30, SPC-32)

This is the older way. With `SPEC_BOOK=on` (the default) a Brief with a package takes the build book below instead.

- **Screens get their rules.** The screen step gets the decided rules of each screen with their marks (`lanes/screens/rules.py`): from the screen's sheet and the "please check" answers, or for an older export the rule facts linked to its features. Code checks that each rule's figures arrive; one repair, and if one is still missing code adds the line and lists it. A rule without a figure ("everything is free") is looked for by its words, and code writes it on its screen when no text there says it. A standard screen (the code, the settings) gets its rules when the package has a sheet for it.
- **Refused things are not built** (`derive/refused.py`): they are stripped from the input, named in the prompts, asked again when they come back, and swept from the finished graph (the sentence that brings them, not the whole feature). A thing the person chose stays, whatever refused word is inside its name; such a name is listed as `needs_decision`. An option nobody picked is only not a feature: it is not looked for. "Later" is named as not built now.

## The build book (2026-12-25, prompt 16, [ADR 0022](../adr/0022-build-book-fixed-and-free-half.md))

A Brief with a complete package (`Brief.package`) becomes a **build book**: a fixed half ("works": what must hold) and a free half ("looks": three complete looks, two or three layouts for each screen, from which the builder chooses). A Brief without a package takes the way above, unchanged. `SPEC_BOOK=off` sends every Brief the old way.

- **Lane** (`lanes/book/`): one folder for each call (prompt, answer schema, mock handler, validators), `backbone_*.py` (the brief loosened line by line, decisions, things, ways, server calls), `screen_*.py` (sheets, layouts, second writing), `side_*.py` (paths, messages, words, test data, the page for the person), `judging.py`, `step_*.py` (the order of the run). Every step is code; a call is one question with one checked answer.
- **What it reads**: the package in either shape of agent 1 (`mde_compass_intake.book_package`, D-411) and the research book of agent 2 (`research_in.py`), whose short numbers are written the long way, quotes and links excepted. Every step that can use it gets its part: screen writers and `settle` whole sheets, things and server calls the data, rules and limits, ways and paths the journeys, character how good apps do it and the look directions (D-487).
- **Engine** (`lanes/book/engine.py`): asks, checks, keeps. An answer is kept under a key made of the prompt, the answer schema and what it was given (`book_key`). A run that starts from an older one (`from_run`) asks only what changed; what nobody touched stays byte for byte. Within one run (a change at the second yes, a stopped run that goes on) an answer to the very same material counts also when a prompt has changed since (D-432).
- **What writers know of each other**: names come from one name book, and a second writing also reads what the finished sheets of other screens say about its screen (`blocks.arrives_text`): who opens it, what is handed over, which sentence it has to show. This does not count for the key of an answer.
- **Checks and repair**: 23 checks of `mde_spec_core.book` name the order that can close a hole; that order is asked once more with the exact hole. What stays open is flagged and said, never hidden.
- **Written for the builder**: before the checks, code puts every fact where the builder reads it and in its form (`book/builder.py`; what the builder can run is `data/platform/builder_runtime.yaml`). Checks 21 to 23 cover those forms, signing in and out, the platform, list and form states, whole journeys and sentences of the person set aside. A bench run is recorded as "test approval".
- **What agent 1 writes** is used as written: the phones, how paying works, what it added itself (marked added), each message's channel and refusal line, the four status colours of the chosen palette, each screen's states and picture, the allowed effects and motion.
- **Said once, filled by code** (D-483): what every app does (entry, pretend sign-in and paying, bars, lists, forms, search, spacing, motion, phone sizes, icon) is added from `data/platform/app_standards.yaml` to "what holds everywhere", marked added; what the person said otherwise holds. Code also gives every layout a movement, names the values of a choice input, writes the `.one` and `.other` forms of counted texts, puts a "More" screen behind a sixth main place, and offers only typefaces the builder ships (when at least six write the app's languages).
- **Room to think** (D-484, D-485): deep and screen calls run at "medium" effort, the judge and the look ideas at "high"; ways and server calls may write 40,000 tokens, things, patterns and looks 32,000. A feature line `settle` leaves out is asked for once more and does not fail the part: the check that every line is used finds it.
- **Server calls without overlap** (`backbone_operations.py`, `backbone_once.py`, `backbone_join.py`): several orders write at the same time, so code says who writes what. A change of state belongs to the order that has the screen with its button; the ready-made calls for accounts and files are written once and named to the others; "load again whatever brings this thing" is filled in by code when all calls are there (D-348, D-350).
- **The judge** (`judging.py`, `judge/`) never wrote what it judges, sees no names, and puts every idea, look and layout to four tests: does it fit any app, is it like another one, does it feel at home on a phone, does it fit this app. What fails goes back once with a reason; what stays may carry small faults (`mend`), which also go back once and are then printed for the builder (D-346, D-354).
- **What the builder refuses** (check 24, `book/builder_refs.py` in spec-core): every rule, call, value, jump and element a record names must exist, as in the harness's own `check`. The writer is asked once, `mend_names` settles the rest by code and flags it, and what is left is a blocker: the second yes answers 409 until it is gone or acknowledged, and `bench run` does not approve. A new blocking check in the harness needs its twin here. `book mend <run>` does the same to a copy of a finished book.
- **Second reader** (agent 4, D-494, D-495): the step `book_verify` asks `mde_verify_agent` through `mde_spec_core.verify_port`, has the screen writers answer what it found (`step_verify.py`) and writes `verify.json` beside the book. `book verify <run>` runs it alone on a copy.
- **Second yes** (`views/book_looks.py`, `service_book.py`): the person sees the plan in plain words, three looks and the layouts of the most important screens. The yes binds the hash of the whole book and the chosen look; an approved book does not change.
- **Reading a run**: `uv run python -m mde_spec_agent book show|why|trace <run>`; the same over HTTP in [api/spec-agent](../api/spec-agent.md).
- **Quality without a model**: `evals/spec_book` holds 16 planted faults, the measures, the blind judge's sheet, five small apps for the looks, and `stand_in.py`: runs in which people or assistants write the answers to files. Such books say STAND-IN.

### What the built app can be checked against

Verify (agent 4) reads the book itself before the second yes (`book_verify`, above). Nothing yet reads the app that was built from it; that check would compare the two: the app holds the fixed half, and did not simply ignore the free half. Everything it needs is a record in `records.json`; the printed files say the same.

| What | Where it stands | How |
| --- | --- | --- |
| The approved book is the one that was built from | `book_hash` in the run, bound to the second yes | compare the hash; a change goes back to agent 3 and through the second yes again |
| Names, addresses, fields | `works/global/names.md`, `contract.yaml`, `routes.json` | exact comparison with the code: nothing renamed, nothing invented |
| Every button | `works/screens/SCR-###.md`, "Buttons" | conditions in their order, what is sent and what never is, second press, lock, answer lost, every failure with its sentence |
| Special cases and tests | the same sheet, "States and special cases" and "Done when"; `tests.md` for whole paths | each test is given, when, then, with numbers: play it with `works/global/pretend-data.json` |
| Words | `words/<language>.json` | the text on the glass is the text under this key; nothing else is spoken or shown |
| Rules | `works/global/rules.md` | each has an example code can calculate again |
| Who may see what | `works/global/data.md`, `app.md` | ask the server as every kind of person, also for the records of somebody else |
| What was refused | `works/global/app.md` | appears nowhere in the app |
| The free half, only as far as it binds | `looks/look-N.tokens.json`, “What holds in every call and on every screen” in `START.md`, `build/chosen.json` of the builder | contrast by day and night, sizes that grow, touch areas, one look kept on all screens; **never** mark an arrangement as wrong because it differs from ours |
| What the book itself knows to be open | "Still open" on the sheets, `flags` in the records | these are questions for the person or agent 3, not faults of the builder |

A place where two builders decided differently because the book was silent belongs back to agent 3 as a finding with the number of the record. That list is the best measure of the book ([how it was counted](../evals/reports/spec-book-stand-in-2026-12-25.md)).

## Changes of 2026-12-23 (Spec context repairs, [improvements page](../spec-agent/improvements-2026-12-23.md))

- **Research in the product calls** (`lanes/product/kit/research.py`): every pack is read, not only the first, inside the existing share of 25% of a call's input cap; lines go in whole, most relevant first, and a `LEFT OUT n` line counts the rest. A partial run feeds its verified items and names its gaps. Typed data is shown in one short clause per item.
- **Providers** (`derive/providers.py`): judged per fact (a provider is citable once one of its facts is official or corroborated, and only those facts are cited); the Brief's own and in-country providers come first. Rule R21 is unchanged.
- **Design input**: the design call's existing brief field carries the brand colour words, the logo, the users, where the app is used and the liked apps.
- **Release** (`derive/release.py`, `derive/inventory.py`): a template screen whose features have real screens waits (reason `template`) unless it is a step of a role's core journey; a feature that enters through a template screen brings its real screens (`real_first`); borrowed features never count as cover. "Everything in one release" includes every screen that is not a template placeholder or a user deferral.
- **Seed** (`derive/seed.py`): standard operations (sign-in, session, account, device token, upload) are added from data, system screens call them, routes get record ids and a stable suffix on a clash, screens shared by several apps list them in `app_ids`, an app with recorded consent carries `consent_id`.
- **Gates**: G1.5 stamps recorded consents on the graph and its view lists `banners`, `waiting` and `journeys_cut`; the honesty note `structure_template` says how much of the Brief is template; a run resumed after G1.5 keeps its intake banners and flags (it lost them before).
- **Code steps** (`run/steps_code.py`): CRUD bodies are rebuilt from the final entities at join and assemble (`sync_contract`), and the chosen design direction is marked.

Run: `just spec-dev` (or `scripts/spec_app.py start`), `uv run python -m mde_spec_agent bench auto|run`. Test: `just spec-test`.
