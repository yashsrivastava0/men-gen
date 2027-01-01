# mde_compass: Compass, the first agent

`agents/compass/` (import `mde_compass`, call ids `cmp.*`, API prefix `/v1/compass`, dev port 8110). The first agent, and the only one a person talks to. It takes a rough idea (one line, a page, a document, a link), asks a few questions and writes the **complete package**: what every later agent builds from. The package lives inside the **Brief** (`brief.package`), one `brief.json` that is hashed and versioned and waits for Gate 1.

Read next: [the talk](#the-talk), [the complete package](#the-complete-package), [call catalog](../prompts/compass-calls.md), [HTTP API](../api/compass.md), [runbook](../runbooks/compass.md), [package README](../../agents/compass/README.md). Design: [AGENT-1-DESIGN](../frontend-engine/AGENT-1-DESIGN.md) (D-282 to D-285), [doc 11](../architecture-v3/11-discovery-agent-design.md), [ADR 0012](../adr/0012-compass-package-boundaries-and-layering.md), [0013](../adr/0013-brief-schema-v1-hashing-and-versioning.md), [0014](../adr/0014-call-spec-registration-from-agent-packages.md), [0015](../adr/0015-ai-planned-interview-and-interview-memory.md).

Compass runs as its own app. Nothing in `mde_flow` calls it, and the hand-off is a logging stub (see [Known limitations](#known-limitations)). It sits next to the older [discovery](discovery.md) engine and does not import it. It reads PDF, Word, Excel, PowerPoint, CSV, text, Markdown, email and web pages, as well as taps and typed words.

One switch decides which talk runs. `InterviewPolicy.package_enabled` (environment `COMPASS_PACKAGE=on|off`) turns the talk of the complete package on: it is **on in every started app**, mock or live, and off in the bare `InterviewPolicy()` that older tests use. There is one question engine, the planner; the older one-card-at-a-time engine and its switch were removed on 2027-01-01 (D-521).

```
uv run pytest agents/compass -m "not integration and not live"   # offline, no database (just compass-test)
just compass-test-int                                               # store tests against the private PostgreSQL
cd agents/compass && PYTHONPATH=src python -m evals.run_personas  # the ten persona scripts, offline, prints the metrics report
uv run python -m evals.compass.stand_in --help                      # a whole talk with answers from files (from the repo root)
```

## Layout

```
agents/compass/             everything about the agent (Global rules B); import name mde_compass
  README.md  pyproject.toml
  src/mde_compass/
    api/ app.py __main__.py  the HTTP layer, create_app(), the launcher (python -m mde_compass)
    engine/                  the Service and the pure engine modules (see the table below)
    calls/<name>/            26 call folders: spec, schema, prompts, mock, fallback, validators, adapter, examples
    catalog/                 the data: slots.yaml (the Needs Registry), frames, families, capabilities, strings, the package files
    domain/                  models: Brief, Card, events, interview memory, hashing
    store/                   ports, InMemoryStore, PostgresStore, Alembic migrations, the shared contract suite
    views/ intake/ safety/ scenarios/
    config.py budget.py ledger_spend.py compose.py live_smoke.py testing.py
  tests/                     api calls catalog domain engine intake live safety scenarios store views
  evals/                     persona scripts, the "before" script, reports (git-ignored)
apps/web/                    the global front end for every agent, never inside an agent folder
  console/                   what Compass serves at /ui/ (shell, shared/, agents/compass/ screens); no build step
  app/                       the React website (dev server on 5180, talks to Compass through a proxy)
  tests/                     UI smoke tests
docs/compass/                build-prompts/ (a copy of build prompt 02) and evidence/ (the "before" questions)
```

The front end is served, not owned, by the agent: see [Static test UI](#static-test-ui). Use `MDE_WEB_DIR` to serve another directory.

## Boundaries

| | |
| --- | --- |
| May import | `mde_core`, `mde_contracts` (`CallSpec`, `CallContext`, `GatewayClient`), `mde_llm_gateway`, `mde_persistence` (only the helpers `db` (engine creation, URL handling) and `jsonutil`; none of its models, repositories or migrations) |
| Must not import | `mde_discovery`, `mde_research`, `mde_spec_builder`, `mde_flow`, `mde_prompts`, `mde_content`, `mde_spec_loader`, any app |
| Layer | the apps layer, an independent sibling of `mde_context_api` and `mde_llm_gateway_api`; the `compass-isolated` import-linter contract lists the packages above (`just layers`) |
| Contract edits | none: Compass has its own domain models and slot vocabulary (`mde_contracts` has a closed one) |
| Migrations | its own Alembic directory and version table `compass_alembic_version`; tables `compass_*` (sessions, events, questions, brief_versions, slots, features, assumptions, research_requests, glossary, contributors, change_sets, call_log, sources, chunks, claims); revision `0002` (ADR 0015) adds the Interview Memory: `compass_qa` (question and answer ledger, versioned), `compass_facts` (atomic facts with a verbatim quote; never deleted: a trigger refuses DELETE and changes to id, statement, quote and creation time), `compass_interview_summary` (one rolling summary per session) and `compass_batches` (planner runs, unique per session, mode and inputs hash so a replan with identical inputs is found, not repeated) |
| Only the gateway imports `openai` | still true; Compass reaches models only through `GatewayClient` |

Small utilities (slot rules, intent router, redaction, safe expression evaluator) were copied and adapted from `mde_discovery` with their tests, so the old package can be retired later.

**Dependencies** (D-086, all permissive, pinned by `uv.lock`): `pypdf` (BSD-3, pure Python, PDF text layer), `python-docx` (MIT), `openpyxl` (MIT), `python-pptx` (MIT), `python-multipart` (Apache-2.0, multipart uploads). None needs a system library (no poppler, no tesseract, no Docker); `python-docx` and `python-pptx` pull `lxml` and `pillow`, which ship as binary wheels (there is no pure-Python reader of comparable quality). A PDF page with no text layer is reported unreadable, never OCRed.

## Architecture

```
HTTP (api/)  ->  CompassService port  ->  Service (engine/service.py)
                                            |  ports (engine/ports.py): 26 call ports + HandoffPort
                                            |  PackageController (engine/package_controller.py): the look, the package, its changes
                                            |  engine functions: state, slots, cards, assumptions, gate, patch, validate, router,
                                            |    document_flow (claims to Brief writes), app_structure, flows/* (targeted flows)
                                            |  InterviewController (engine/interview.py): the interview loop, with the pure
                                            |    modules facts, quotes, fact_projector, needs, terms, context_pack, question_validators,
                                            |    question_pipeline, interview_policy, interview_compile
                                            |  intake/: parsers, chunking, SSRF-safe URL reader, ingest pipeline
                                            |  views/: BriefViewModel, consumer views, readiness, diff, provenance
                                            +--> Store port (store/ports.py): InMemoryStore | PostgresStore
 calls/<name>/adapter.py  --implements--> a call port  --uses--> CallRunner --> GatewayClient --> mde_llm_gateway
```

* **Ports and adapters.** The engine depends on Protocols over domain types (`engine/ports.py`), never on wire models. Each `calls/<name>/` folder ships an adapter (`...Adapter(runner, catalog)`) that builds the wire input, runs the call through `CallRunner`, applies code validators and returns a domain object. `calls/registry.py` (`PORT_BY_CALL`) maps folder names to `Ports` attributes and builds the `Ports`; a folder that has no adapter yet would get a deterministic placeholder (`engine/fallback_ports.py`, flagged `used_fallback`). All 30 folders have an adapter, so no placeholder is in use today. The deterministic fallbacks double as test doubles.
* **`Service`** (`engine/service.py`) implements the `CompassService` port the API talks to. Plain code controls the flow: the model never chooses what happens next, it fills schemas. One event at a time per session (an in-process lock queues events; the store's `try_begin_turn` is the cross-process backstop). A turn has **three phases**, because a transaction never spans a model call (ADR 0004): (1) read and claim the turn (record the inbound event idempotently by `event_id`, `try_begin_turn`); (2) think (load the session, Brief, questions, the Interview Memory and the last 6 transcript lines; run ports and pure code); (3) write everything in one unit of work (new Brief version, change set, asked and answered questions, new and changed facts, question-and-answer rows, batches, summary, session row, outbound events), then release the turn. A turn may end by asking for an **internal follow-up turn** (round 0 does, see below); `handle_event` runs it straight after, as its own turn with its own idempotent event id. Hand-off, when due, is called after the commit. The service keeps its budget object as `Service.budget_guard` (the `budget()` method serves the snapshot). A failure inside a turn becomes one `error` event with code `turn_failed` and the generic text, never a stack trace.
* **The Brief is the single source of truth.** Slots are rebuilt from the Brief on every turn (`slots_from_brief`); a changed hash means a new version. A change to the `meta.interview` audit block alone is also saved (as a new version) although it does not move the hash.
* **Store.** `Store.begin(tenant_id)` opens a tenant-bound unit of work with `sessions`, `events`, `briefs`, `questions`, `change_sets`, `call_log`, `sources`, `contributors` and, for the Interview Memory, `qa`, `facts`, `summaries`, `batches`. Two implementations (PostgreSQL, in-memory fake) pass one shared contract suite (`store/contract.py`, ADR 0007). Rules: a foreign tenant's id behaves as not found; one active turn per session; the Brief `save_version` must be `latest + 1` or `Conflict`; saved versions are append-only and only `mark_baseline` labels one, once; inbound events are idempotent by `event_id`; outbound events get a strictly increasing per-session `seq`.
* **Call runner** (`calls/base.py`). `CallRunner.run`: budget guard check, `gateway.run` (render with untrusted data wrapped, reserve budget, provider with the spec's deadline, strict-schema validation, one repair at low effort, retries), then local validators, then on any `GatewayError`, timeout, empty output or validator error the spec's deterministic `fallback`, then record cost and write a call-log entry (`ok`, `repaired`, `cache_hit` or `fallback` with the reason). It never raises for a model-side failure. `LiveCallForbidden` is not a `GatewayError`, so a live-mode misconfiguration fails the turn (`turn_failed`) instead of being hidden by a fallback. **A fallback is a failure** (ADR 0015): see [Fallbacks are failures](#fallbacks-are-failures).
* **Budget** (`budget.py`, `config.BudgetPolicy`, `ledger_spend.py`). `CompassBudget`: cap = `COMPASS_LIVE_BUDGET_USD` clamped to at most 3.00 (the owner's ceiling, D-093; a larger, unparsable or non-positive value never widens it); the aim is to finish every live batch under `target_usd` 2.00 (planned and reported against, not enforced by the guard); stop at 95% of the cap (2.85); per session 1.00 (D-124); `reserve_usd` 0.30 is the amount the owner keeps for manual sessions (declared for the batch plans; the guard does not read it either); integer micro-dollars; `check` raises `BudgetExceeded` (a `GatewayError`, so the runner falls back) when total or session spend plus the estimate reaches the limit or when the estimate is negative (fails closed). In mock mode every cost is 0. **Spend survives a restart:** the counter itself is per process, so in live mode `compose.build_service` starts it from the gateway ledger: `ledger_spend.compass_spent_micros` reads `data/.budget/ledger.jsonl` (setting `LLM_BUDGET_LEDGER`) read-only, adds up the committed cost of every reservation whose spec id starts with `cmp.`, and `CompassBudget.reconcile` adopts that total if it is larger than the counter (a missing ledger is zero; a damaged line is skipped; it never writes or locks). That makes `COMPASS_LIVE_BUDGET_USD` a cap on all Compass spend in the ledger, not on one run. The gateway ledger and the global USD 6.00 cap remain authoritative ([live-llm-budget](../runbooks/live-llm-budget.md)); call contexts use the budget scope `session:<id>`.
* **Config** (`config.py`) is the only module with numbers that logic depends on: `CALL_PROFILES` (effort, output cap, lane, route, timeout for each of the 26 calls), `QuestionPolicy` (the depth numbers of the discovery plan and the word limits of a card), `InterviewPolicy` and `ContextBudgets` (the interview's, see [Config of the interview](#config-of-the-interview)), `GatePolicy` (2 probe repair rounds, typed yes at confidence 0.8, required approver role `approver`, 6-turn history slice, 2 back-edge loops), `IntakeLimits`, `BudgetPolicy`. No model or vendor is named here: every call names a route (`fast`, `standard`, `deep`) and a `lane` (writer, critic, canary); the gateway picks the model.

## The talk

With the package on there are no tiers and nobody is asked for a size. Code decides how many questions there are; the model only proposes them.

| Step | What the person sees | What happens |
| --- | --- | --- |
| 1 Understand | a few lines of "here is what I understood" | the message is screened, read (`cmp.understand_turn`), the situation is read (`cmp.situate`); a document is kept line by line |
| 2 First batch | the feature card and a few questions on one page | an internal turn plans the questions (`cmp.plan_questions`, `cmp.audit_questions`) and proposes the card (`cmp.propose_features`) side by side |
| 3 Second batch | a few more, planned from the answers | only while something is still open and there is room |
| 4 Last question | at most one | only when two answers do not fit or something important is unclear |
| 5 The look | its own batch of 3 or 4 picture questions | `cmp.propose_look`; code checks every colour. These never count as questions |
| 6 Writing | "I am writing everything down now" | an internal turn writes the package, reads it once more and repairs it once |
| 7 The page to approve | the app, "Please check these", features, what is left out, "We assumed this", the look, the number of screens | one touch or one sentence changes it; undo takes it back |
| 8 Yes | Gate 1 | version and hash are frozen |

**How many questions.** Never more than 8, the feature card and the last question included. The ceiling is set once, from how much of the checklist the person has already told (`question_checklist.question_target`): a one-line idea gets the highest number, a full document a low one, "you decide everything" 0 or 1. It is a ceiling, never a number to fill. There are at most two batches and then perhaps one last question. The thresholds are `package_*` in `config.InterviewPolicy`; the checklist of 48 things is data (`catalog/needs_checklist.yaml`). Only a line that nobody but the person can know, or a costly one we are only half sure of, may become a question. A line that was asked is closed; only when the answer to a costly line says nothing at all may it be asked about once more. Answers are not followed up one by one; what stayed unclear is kept for the last question.

**The feature card** is one question of type `features`, normally the first. Every line gets first, later or no; the usual ones are chosen beforehand. The person's own features are always on it. It is left out when a document already lists the features (`package_listed`, 8); such a document gets at most three questions. When the first message says nothing about the app, the talk asks what it is about first and the card comes with the second batch. Two features a document lists stay two, also when they sound alike. Code reads the answer: every line ends as a feature or as a record of "not included" (refused, later or not picked). A line nobody touched is `usual`, never `said`. "No chat, no payments, no map" is three records, each with its sentence, and "voice later", said anywhere, is kept as a later (`feature_card.names_left_out`, `later_in`).

**The look** is one batch: style, colours, main screen, an app the person likes (with "logo or fixed colours"). Each of the first three is drawn on the person's own main screen. A question the person has already answered in their words is left out. "Show me others" (`card_others`) gives four new colour sets. A tap is a wish; "it must be our green" is a rule. "The orange is too loud" refuses the orange, "too dark" only asks for another shade, and the colour named for the buttons is the main colour wherever it stands in the sentence (D-310). When the person left everything to us, no look batch is asked; code fills the look with marked guesses.

**At any time** the person can say "you decide", ask something back, change an earlier answer, leave and come back, or say "no more questions" (`finish_with_defaults`). A picture that is uploaded is answered politely: Compass cannot read images yet.

## The complete package

`Brief.package` (`domain/package.py`) is an optional section of the Brief. It is **the one source of truth**: the older sections (`roles`, `apps`, `scope`, `modules`, `screens`, `flows`, `entities`, `assumptions`, `open_questions`, `declined`, `research_requests`) and `meta.plan.interview_budget` are printed from it by code (`engine/package_project.py`) every time the Brief is rebuilt. `interview_budget` is still written for Research: small = `quick`, medium = `standard`, large = `thorough`. An edit of a printed section becomes a change of the package. A session without a package goes on as it always did.

**To see one:** [a small app](../compass/outputs/stand-in-package-small-laundry-room.md) (12 screens) and [a medium one](../compass/outputs/stand-in-package-medium-trek-partners.md) (26 screens), both STAND-IN. Written live by Claude Haiku 5.5 (2027-01-01), as they came out, faults included: [a village bread oven](../compass/outputs/live-haiku-small-bread-oven.md) (19 screens, written before the last three mends) and [a trekking dating app](../compass/outputs/live-haiku-medium-trek-partners.md) (18 screens).

**Records.** Numbered records, never reused (`Package.last` counts them): `F` feature, `S` screen, `R` rule, `M` message, `T` thing the app keeps, `P` path, `W` kind of person, `G` feature group, `V` outside service, `N` not included, `A` assumed, `C` please check, `O` open point, `L` look-up, `U` the person's words. The printed document has 14 parts: the app; the niche; the people; all features; not included; main paths; rules and figures; messages; what the app remembers; outside services and offline; the look; the screens; guesses, open points and look-ups; the person's own words.

**Marks.** Every line is `said`, `usual`, `guess` or `open`. The model may propose; code decides (`engine/package_marks.py`). `said` needs a `U` number whose words support the line. An amount of money, an opening time, an address, a partner or a legal claim that nobody said is taken out and becomes an open point with a marked stand-in.

**The person's words** (part 14) are collected by code, word for word: messages, answers, changes, and documents **line by line** (`package_words.keep_document`, each line with its heading, up to 120,000 letters; the person is told when a document is longer), so nothing a reader did not notice is lost. A message that quotes a document keeps what it adds. The planner, the look and the writers all get these lines.

**Writing** (`engine/package_write.py`): one outline call gives every number and name; then one call per feature group and a shared call write side by side; code joins them, mends the links in both directions and settles the marks; `engine/package_checks.py` checks everything by code; a second reading sees only the printed package (`engine/package_repair.py`); one repair, where each finding goes to the one call that may write the record that should change; code checks again. There is no loop of model calls. What is still wrong goes to "Please check these" (at most 5) or to `package.reading.left`. A call that fails is replaced by the floor (`engine/package_floor.py`): thin, marked as a guess, and in live mode the person is told (`package_thin`).

**Size** is from the finished screen count: small up to 20, medium 21 to 39, large 40 and more, at most 60 screens. The same table stands in `catalog/size_bands.yaml`. The person can change it on the page (`set_size`).

**Two questions written by code** (`catalog/fixed_cards.yaml`, `engine/fixed_cards.py`): how people pay (only when money is talked of: pay in the app, at the place, later, extra app features, nothing) and which phones (iPhone and Android, or one of them; both when unanswered). They are inside the 8 questions. The answer about paying and the list of features are made to agree.

**What a record carries** beyond its text: the app its phones (`platform`) and how paying works (`payment`); a feature that the person did not name and that the app is broken without is marked `added`; a screen its loading, empty, error and retry states and one picture record (subject, mood, shape, source: stock, upload or placeholder); a message its channel and what happens when it is not allowed; the look the allowed effects and at most 3 ways things move (never none); a palette the colours `success`, `warning`, `error` and `notice`, chosen by code and checked for contrast. All are left out of the saved form while empty. The logic checks (`engine/package_details.py`) add: every screen has a way to act, every action a result, every path ends, at most 60 screens, every message a channel.

**Filled and merged by code** (found in the first live talk): a kind of person without a first screen gets one, a message without a screen to open gets the screen its text or "when" names, then the screen of its rule (so an emailed reset link reaches its password screen); a feature typed as "voice later" stays out of the first version; a whole sentence a writer marked open is our guess, not a question; a repair's own short name ("new1") left in a sentence is taken out; the same please-check question in other words is asked once; a wish such as "something warm" that names no colour still picks a warm or cool set, and a person who refuses red gets a dark plum for errors.

**Assumed, not asked:** the writers assume what a normal app of this kind does in this country (currency, tax, refunds, rounding, units, time zone, week start, how far ahead one books, who approves, what each screen shows and sends, how often each role uses the app) and mark it `guess`. Slow networks and accessibility are always on and never asked.

**Speed and steadiness** (D-477): live runs take 10 `deep` and 16 `standard` calls at once (`config.LIVE_CONCURRENCY`). The outline is told how many screens the chosen features come to and may add at most 3 features of its own. A text a screen shows is not listed as a message.

**Removing a kind of person** (`package_action` `remove_person`): what only they used goes with them; the first kind of person, who the app is for, stays.

**A failed step is never silent.** `meta.basic_parts` (outside the hash) names the parts no model wrote, a reached money cap among the reasons; the approval page says so and offers to write the package again (`redo_basic`).

**Changes, undo, the yes.** One touch (`package_action`) or one typed sentence (`cmp.package_text`, `engine/package_text_change.py`) is one change set. Code does what it can (the line itself, a feature leaving with its screens and rules); one call rewrites only the records that speak of the change (`engine/package_change.py`); the words become a `U` record. A sentence that is only a question changes nothing and is answered. "No waiting list", when there is none, is kept as refused (touch `refuse_new`), so no later agent brings it. Without a model code reads the plain sentences ("take X out", "no X", "make the buttons green") and says for every other piece that it was not understood. An answer about the country or the town also settles the open line about the place (`app.place`), which Spec and Research read the country from; a gap that one open point asks for is not asked for twice (D-310). Undo restores the same hash. A changed answer of the talk is a new version of that answer, and undo gives the old one back. A refused thing comes back only by the person's own touch. The yes is Gate 1 as before; because assumptions and open points stand on the page itself, they no longer block it. Any change after the yes, an undo too, opens the approval again.

**A document that arrives when the package is written** makes the package be written once more. Records changed by hand and every line the person said stay. The numbers may be others then, so undo stops at that point and says so.

**What does not fit together** and could not be repaired stands on the approval page ("Does not fit together yet"), in the document (part 13) and in `package.reading.left`.

**Keys and card numbers** are taken out of every inbound text before anything is stored: messages, answers of a form, edits, touches, documents.

**Hash.** An empty package is left out of the hash, so older Briefs keep theirs. `package.last` is left out too (a number stays given after an undo).

### Package modules

All in `engine/` unless said otherwise.

| Module | What it does |
| --- | --- |
| `package_controller.py` | the thin layer between `Service` and the rest: the look, the writing turn, changes, undo, documents |
| `package_base.py` | what is decided before writing: features, noes, the look, the words; keeps hand-changed records |
| `package_plan.py` | turns the outline into the skeleton and cuts it into the pieces the calls write |
| `package_wire.py` | the wire models of the package calls; nothing is longer than one untrusted field may be |
| `package_write.py` | the writing run above, "Please check these" and "We assumed this" |
| `package_join.py` | numbers, what may change, links in both directions |
| `package_marks.py` | who said it; takes out invented business facts |
| `package_walk.py` | one table of which field is text and which is a number |
| `package_words.py` | part 14, documents line by line |
| `package_text.py` | the sentences the printer and the floor use (from `catalog/package_text.yaml`) |
| `package_checks.py` | the checks by code |
| `package_repair.py` | the second reading and the one repair |
| `package_floor.py` | the package without a model |
| `package_project.py` | prints the older Brief sections |
| `package_patch.py` | edits of the package through the ordinary patch path (`package.<number>.<field>`) |
| `package_change.py` | one touch and everything that follows |
| `package_text_change.py` | a typed sentence becomes touches or an answer |
| `package_typed.py` | the same without a model |
| `look_cards.py` | the look batch and its answers |
| `look_contrast.py` | contrast (4.5 to 1) and difference of palettes |
| `look_data.py`, `look_words.py` | `catalog/look.yaml` and what the person said about the look |
| `look_fallback.py` | palettes, styles and layouts without a model |
| `look_wire.py`, `feature_wire.py` | wire models of the two proposals |
| `question_checklist.py` | the 48 lines, their marks and the number of questions |
| `fixed_cards.py` | the two cards code writes: paying and phones |
| `basic_parts.py` | which parts no model wrote |
| `package_details.py` | screen states, pictures, channels, effects, status colours and their checks |
| `question_talk.py` | which questions and when, and what the card decides |
| `feature_card.py` | makes the card and reads its answer |

The page and the document are built in `views/package_view.py`, `views/package_doc.py` and `views/package_models.py`.

## The AI-planned interview

The engine under the talk above. The model decides **what to ask** and **how to word it**. Code decides **whether a question is allowed** (validators and the auditor), **when to stop**, **what is stored** and **what is shown**. The model never controls the flow. Source: [doc 11 section 17](../architecture-v3/11-discovery-agent-design.md), [ADR 0015](../adr/0015-ai-planned-interview-and-interview-memory.md), D-090 to D-099, and D-282 to D-285 for the package talk.

### The engine flag

### Flow of a turn (the interview)

1. **Receive.** `Service.handle_event` records the inbound event (idempotent by `event_id`), takes the turn and loads the Brief, the questions and the Interview Memory.
2. **Understand.** A typed or spoken message goes to `cmp.understand_turn` together with the open needs and the fact digest (`InterviewController.understand_text`). An answer to a planned question goes with the exact question, the needs it serves and the digest. A tap on a registry card, or a pick on a planner question about one enumerated need whose label is the registry's, is read by code with no model call. An answer-all form reads its answers in parallel (`understand_concurrency`, 4).
3. **Facts.** Each extracted fact gets the next `FCT-###` id. **Code** verifies its quote against the source text (the typed words, the labels of the chosen options, or the document chunk); a quote that is not found is kept and flagged `unverified_quote`. Slot updates that no fact accounts for become facts too, so the ledger is complete whatever the interpreter returned. A fact that `corrects` an earlier one, or a `contradicts` entry, supersedes the older fact (the newest explicit statement wins; history is kept).
4. **Slots.** `fact_projector` writes each fact's effects through `SlotStore`, the single writer of slots (see [Slots are a view over facts](#slots-are-a-view-over-facts)). The person sees an "I picked up: ..." notice with the values.
5. **Needs status.** Code recomputes, per need, `satisfied`, `partial`, `missing` or `assumed` from the facts' aspects (`engine/needs.py`).
6. **Decide** (`InterviewController`, `interview_policy`). With the package on, `question_talk.after_batch` decides instead: the second batch, then perhaps one last question, then the look (see [The talk](#the-talk)). With the package off:
   * **Follow-up.** For each answered question: if no flag blocks it (`off_topic`, `unsafe`, `declined_category`, `pivot`, `contradiction` have their own paths), the need is not already satisfied, the need is high-impact (catalog impact at least 4) and is `partial` or the answer was flagged `vague`, no follow-up was used for it yet, its depth is below `followup_max_depth` (1) and follow-ups so far are below `ceil(0.4 x base questions)`, the planner is called in mode `followup` with the exact pair and the missing aspects. At most two follow-ups per turn. A second thin answer is **not** chased: the need is assumed with a visible chip.
   * **Next question.** Questions whose needs the facts already satisfy are dropped (the matching cards disappear). The next waiting question is shown, follow-ups first.
   * **After a batch.** When no question is waiting: refresh the rolling summary if the ledger outgrew half of the digest budget, then `stop_decision`, then either a `replan` batch or the end of the interview.
7. **Commit** in one unit of work. The outbound events of the turn are stored in order.

### Round 0: two chained turns

* **Turn 1** (the user's first message): screen the text, understand it, store the facts, run `cmp.situate` for the Situation Profile and the domain hypothesis, emit the `notice` and the `playback` ("Here is what I understood"). No batch exists yet, so `next_question` does not plan inside this turn: it sets an internal `command` event `prepare_questions` with a stable id `int_<24 hex>` (a sha1 of the turn id and the name) and returns "scheduled". The turn commits, so the playback is already in the event log and on the SSE stream.
* **Turn 2** (the internal `prepare_questions` command, recorded in the event log as an inbound `command` with that id, its outbound events carrying it as `turn_id`): `InterviewController.prepare` plans the first batch (`cmp.plan_questions`, mode `initial`, through the pipeline below), merges the planner's hypothesis into the one `cmp.situate` made (`Service._merge_hypothesis`: non-empty fields win, lists merge), emits the `question_batch`, then a `progress` and the first `card`. The session moves to `INTERVIEWING`.
* The whole chain runs inside the one `POST .../events` request: the reply carries the events of both turns. The person can read the playback on the stream while the planner works (ADR 0004 holds: no transaction spans a model call).
* The chain is idempotent. The internal id is derived from the first turn's id, so a retried request does not plan twice, and `plan` looks the batch up by `(mode, inputs_hash)` before spending anything (`test_the_chained_round_zero_turn_is_idempotent_by_construction`, `test_resending_an_event_is_acknowledged_and_ignored`).
* `prepare_questions` is in the `command` names only so it can travel the normal event path. Clients do not send it; sent after a batch exists it does nothing.

### From planner output to shown questions

`engine/question_pipeline.py` (`plan_validated`) turns one planner call into questions that may be shown:

1. `cmp.plan_questions` returns a batch (or its flagged fallback batch, which skips the rest: those cards are made by code from the Needs Registry).
2. **Code validators** (`engine/question_validators.py`, named issue codes) reject what is generic (no project term), repeated (the ledger, by intent, then by overlapping need and text similarity at least 0.8), malformed, over the word limits, in the wrong language, a technology question, a declined or tier C option, leading, with an invented number or brand, or over the batch and group size.
3. `cmp.audit_questions` reviews the survivors; below specificity 3, or any flag, is a rejection.
4. **One repair call** to the planner covers the rejected questions and any must-level or high-impact need that is neither asked, covered nor listed in `assumed_instead`. A repair that itself fell back never replaces a good batch. Whatever is still rejected is **dropped**. A canned question is never substituted silently.
5. Only when nothing at all survives in a mode that must ask (`initial`, `replan`, `deepen`) while needs are open does the engine take the flagged fallback batch.
6. The batch is cut to the wanted size; extras go to the backlog; every planner run is stored as a batch row with its inputs hash, accepted and rejected questions, verdicts, latency and flags.

The model's questions become `Card`s with `frame: "planned"`: ids `Q-###` assigned by code, `group_id`, `need_ids`, `intent`, `unlocks`, `answer_spec`, `followup_hint`, `examples`, `origin` (`planner`, `followup`, `fallback`, `closing`, `look`; `frame` for a card from the catalog, such as the idea card), `parent_card_id` and `depth` for follow-ups. With the package on the planner also gets the marked checklist, and the auditor applies the swap test (would the question still fit if another app were put into it?) and says whether the person already told the answer.

### Modes, "ask me more", and the package-off numbers

* **UI mode.** `answer_all` (one form per batch, the default) or `one_at_a_time`; commands `mode_answer_all`, `mode_one_at_a_time`.
* **Stop.** The person said enough, two skips or very short answers in a row (fatigue), the budget, or coverage. What is still open is never silent: it becomes a visible assumption (or, with the package on, a marked guess in the package).
* **"Ask me more"** (`ask_more`) plans a few deeper questions. With the package on the cap of 8 still stands.
* **Package off** (`COMPASS_PACKAGE=off`, older tests): the three tiers `quick`, `standard`, `thorough` set the targets and hard caps (`quick_max`, `quick_hard` and so on in `config.InterviewPolicy`), chosen with `budget_quick`, `budget_standard`, `budget_thorough`; a last closing priority card is asked. With the package on these commands do not change the number of questions.

### Help, edits, pivots, documents, gaps

* **"I do not understand" / "I do not know."** While a planned question is pending, `route_help` recognises these phrases (English, Hindi, Hinglish; at most 8 words) and `InterviewController.on_help` calls `cmp.rephrase_question`: the first two "I do not understand" requests re-word the question, the first "I do not know" simplifies it (same options, same ids); the next request is not pushed: "You decide" assumes visibly and a `simplified_decided` notice says so.
* **Edit an answer** (`answer_edit`): a new answer version, the facts of the old one superseded (not deleted), the slots they fed rebuilt from the facts that remain, and the waiting questions planned again. Not allowed after approval (an `edit_unavailable` notice; the change flow applies there). Editing during review reopens the review.
* **Pivot** ("actually it is for clinics", flag `pivot`): the earlier facts about the idea and the audience are superseded, `cmp.situate` runs again, a `pivot` notice names the old and new category, the waiting questions are dropped and the planner replans with `pivot_from`.
* **A document or link mid-interview**: its claims become facts (origin `document`, the quote was verified against the chunk by the intake); needs close and waiting questions the facts now answer disappear.
* **A hand-off probe gap** that needs a question becomes one planned question (`replan`, one question; at most two questions per need), so the Brief is never held hostage.
* **A question or an off-topic remark** is answered by `cmp.answer`, then the pending question is shown again.

### Fallbacks are failures

If the planner fails validation after the gateway's one repair, or the call fails, a minimal deterministic card from the Needs Registry is used instead (at most three, for the most important open needs). It is **flagged**: `fallback: true` and `origin: "fallback"` on the card, `used_fallback` on the batch row, `outcome: fallback` in the call log, and one more on `meta.interview.fallback_count`. The same count includes the auditor's heuristic, a rephrase that returned the original question, the summary merge and the Brief compile floor. A fallback of another call (such as `cmp.understand_turn`) is in the call log only. **In a live batch the count must be 0**; any fallback is a bug to fix offline. Mock mode is not live: its questions are labelled `[mock]`, built from the idea's own terms, and the UI is to show a mock banner so a mock session cannot be mistaken for the product.

### Config of the interview

All numbers code decides are in `config.py`: `InterviewPolicy` (budgets, batch sizes, validators, `package_*`), `PRODUCT_INTERVIEW_POLICY` (what a started app runs), `ContextBudgets` (token budgets of the working context, estimated as characters divided by 4) and `BudgetPolicy` (the Compass spend cap).

### Interview modules

| Module (`engine/`) | Owns |
| --- | --- |
| `interview.py` | `InterviewController`: the loop above (prepare, plan, show, answer, follow-ups, stop, ask more, help, edit, pivot, gaps, summary, fallback count) |
| `interview_support.py` | pure helpers: the compact need briefs, fact building with quote verification, derived facts, the planner request hash, style notes from the frames, the audit block counts |
| `interview_state.py` | `InterviewMemory`: what a turn loaded and what it adds or changes (new and changed facts, Q&A writes, batches, summary) |
| `interview_policy.py` | pure decisions: follow-up, fatigue, stop, batch size |
| `interview_compile.py` | the Brief compile at review: chunks, consistency pass, empty-slot rule, `domain_facts`, coverage |
| `question_pipeline.py` | plan, validate, audit, repair once, drop, fall back |
| `question_validators.py` | the issue codes and the batch measures (`project_term_share`, `cross_idea_overlap`, `coverage_issues`) |
| `needs.py` | need status from facts, the compact needs table, the must and high-impact obligations |
| `facts.py` | fact ledger helpers: supersede, dispute, mark not used, digest, coverage report |
| `quotes.py` | quote verification (NFKC, case and whitespace folding, zero-width and typographic characters, edge punctuation) |
| `fact_projector.py` | facts to slot writes (the single path), `reproject` after supersession |
| `context_pack.py` | the working context of every interview call, within the token budgets; `full_ledger` for the compile |
| `terms.py` | deterministic project-term extraction (idea, quotes, glossary, entities) |

The ports for the new calls (`QuestionPlanner`, `QuestionAuditor`, `SummaryUpdater`, `BriefCompiler`, `QuestionRephraser`) and the types they carry are in `engine/ports.py`.

## Interview Memory

Everything a person says is kept, in Postgres, so the Brief can be built from the whole interview and nothing is asked twice. Migration `0002` (Alembic, append-only, with a working `downgrade`) adds four tenant-bound tables to the `compass_*` set; each references `compass_sessions` through the composite key `(session_id, tenant_id)` and cascades when the session is deleted.

| Table | One row is | Notes |
| --- | --- | --- |
| `compass_qa` | one question and its answer, **versioned** | key `(session_id, card_id, version)`; the full `Card` as it was shown, the answer exactly as sent, `custom_text`, `input_mode` (tap, text, voice), status (`open`, `answered`, `skipped`, `you_decide`, `assumed`, `superseded`, `dropped`), batch and group, planner mode, parent question for follow-ups, asked and answered times. An edit adds the next version and marks the old one `superseded` |
| `compass_facts` | one atomic fact, the long-term memory | key `(session_id, fact_id)` with `FCT-###` (never reused); type, statement, topics, entities, `consumers`, confidence, status (`active`, `superseded`, `disputed`, `not_used`), origin (`stated`, `tap`, `assumption`, `document`), source reference, the question or claim it came from, the verbatim `quote`, `unverified_quote`, `supersedes`, `not_used_reason`, `effects`, `aspects` |
| `compass_interview_summary` | the rolling summary | one row per session, replaced on each refresh; topics with decisions, open issues, the person's vocabulary, tone and fact ids |
| `compass_batches` | one planner run | key `(session_id, batch_id)` (`BAT-###`); unique per `(session_id, mode, inputs_hash)`, so a replan with identical inputs is found, not paid for again; the validated output, accepted and rejected questions, auditor verdicts, `used_fallback`, `repaired`, latency, cost |

* **Facts are never deleted.** A database trigger (`trg_compass_fact_guard`, function `compass_fact_guard`) refuses `DELETE` on `compass_facts` while the session exists and refuses any update of `fact_id`, session, tenant, `created_at`, `statement` or `quote`. Status, links and metadata can change; a correction is a new fact that supersedes the old one. The only way facts disappear is deleting the whole session (the cascade). The ports have no delete method either (`FactRepo`, `QaRepo`, `SummaryRepo`, `BatchRepo`).
* **Ports, a fake and Postgres, one contract suite.** The repositories are Protocols in `store/ports.py`. `InMemoryStore` (the fake) and `PostgresStore` both run the one contract suite `store/contract.py` (ADR 0007): `tests/store/test_contract_memory.py` offline, `tests/store/test_contract_postgres.py` against an ephemeral database (marker `integration`), plus `test_store_equivalence.py` (random operation sequences give identical results on both) and `test_migrations.py` (upgrade, downgrade round trip, no drift between models and migrations, the fact guard). Run the integration part with `just compass-test-int`.
* **Ids.** `FactRepo.next_id` and `BatchRepo.next_id` take the session lock and return the highest number plus one over all rows; they reserve nothing, so a caller adds the row in the same unit of work (tested with concurrent writers).
* **The rolling summary** is refreshed after a batch once the active ledger is larger than half of the fact-digest budget, and used only for the facts that no longer fit the digest. It never replaces the ledger, and a summary that would drop a fact id is replaced by the deterministic merge.

## Slots are a view over facts

`SlotStore` stays the single writer of slots. A fact carries `effects` (slot, value, `set` / `add` / `remove`); `fact_projector.project` writes each one through `SlotStore.write`, so the existing rules still apply (an assumption never replaces a user value, a correction keeps the old value in `history`, an explicit removal clears).

* **Provenance.** `Provenance.ref` is the fact id (`FCT-###`) and `quote` the fact's verbatim words (cut at 300 characters). ADR 0013's evidence rule only needs a non-empty `ref`, so a fact-backed slot can be Locked with no change to `Provenance`. The provenance type follows the origin: `stated` is `user_text` (`voice` for a dictated message), `tap` is `user_tap`, `document` is `document`, `assumption` is `assumed`.
* **An unverified quote is never Locked.** A fact whose quote was not found in its source, or that has no quote, is projected as `model_knowledge`: the slot can reach Default, never Locked. Only a fact with a verified, user-sourced quote and status `active` (`Fact.supports_locked`) supports a Locked item.
* **Taps and assumptions are facts too.** A tap's quote is the option label; an assumption has no quote. The ledger is therefore complete.
* **Supersession.** Marking a fact `superseded` or `disputed` runs `reproject`: a slot whose provenance still points at a fact that is no longer active is cleared through the normal removal path (history kept) and the remaining active facts are replayed in creation order. A bad effect value never raises; it comes back as rejected and the fact is kept.
* `GET .../provenance/{item_id}` returns the entry as written: `ref` is the `FCT-###` id and `quote` the words copied into it. Resolving the ref to the whole fact (statement, status, what superseded it) is not built; the question-and-answer list (`GET .../qa`) shows each answer with the facts it produced.

## The Brief

`brief.json`, `schema_version` 1 (`domain/brief.py`). Content sections (`SECTION_KEYS`, the ones the hashes cover), 25 in all:

| Kind | Sections |
| --- | --- |
| Dict sections (catalog field name to a `BriefItem`) | `idea`, `context`, `audience`, `experience`, `access`, `data`, `constraints` |
| List sections (typed records) | `apps`, `roles`, `scope` (features), `modules`, `screens`, `flows`, `entities` (the structure of the app, optional, see below), `references`, `integrations`, `glossary`, `domain_facts`, `assumptions`, `open_questions`, `research_requests`, `assets`, `sources`, `declined` |
| One object | `package` (optional, see [The complete package](#the-complete-package)) |

Also on the Brief but outside the section hashes: `meta` (session id, mode, situation profile, discovery plan, domain hypothesis, locales, depth profile, `degraded`, `probes`, `probe_rounds`, `approvals`, `interview`), `search_hints`, `summary`, `pitch`, and the bookkeeping `version`, `ids`, `readiness`. Of these, `meta.approvals` (which approver approved which hash, enterprise mode) is also left out of `brief_hash`, because recording an approval must not change the hash it was recorded against. Which keys a dict section holds is data (`catalog/slots.yaml` `brief_path`), not code.

**What the AI-planned interview adds (additive, schema version stays 1; ADR 0015 point 5):**

* **`domain_facts`** is a list section of typed facts (`id` `FCT-###`, `type`, `statement`, `topics`, `entities`, `consumers[]`, `source`, `quote`, plus tier, provenance and status like any item), so domain details that fit no fixed field still reach Research, Blueprint and Design. It is **read-only** for patches (a captured detail is changed by changing the answer: `test_a_patch_cannot_edit_the_details_we_captured`) and its ids belong to the fact ledger, not to the Brief's `IdLedger`. The Brief page has a section **"Details we captured"** (`details`, one read-only row per fact, grouped by topic). The consumer views carry only the facts tagged for that consumer (or `all`), as id, type, statement, topics and entities: never the quote, the provenance or any chat text.
* **`meta.interview`** (`InterviewBlock`) is bookkeeping for audit: `budget`, `ui_mode` and `ui_mode_set`, counts (`questions_asked`, `followups`, `answered`, `skipped`, `assumed`, `batches`), `facts_active`, `facts_not_used`, `facts_unreferenced`, `coverage`, `fallback_count`, `question_ids`, `stop_reason`. It is **popped from the hash and never reaches a consumer view**. Because it can change without the hash changing, `Service._commit` saves a new version when it alone changed.
* **`meta.plan.interview_budget`** (`quick`, `standard`, `thorough` or null) is content: it joins the hash once chosen and is omitted while null.
* **Hash stability.** An empty `domain_facts` is omitted from the canonical JSON and from `section_hashes` (`OPTIONAL_SECTIONS`), a missing section hash on both sides is "unchanged" in `changed_sections`, and a null `interview_budget` is omitted, so a Brief written before these changes keeps its hash and its approvals. A regression test recomputes the hash of a stored pre-change Brief (`tests/domain/test_brief_interview_memory.py`, fixture `brief_before_interview_memory.json`).
* **Compile from the ledger** (`engine/interview_compile.py`, at the start of Brief review): `cmp.compile_brief` gets the entire active ledger (in chunks of 120 facts plus one consistency pass when its estimated size is over 60,000 tokens). In code: an item fills a slot only if the slot is **empty**; a Locked item needs verified quotes; every active fact ends up in `domain_facts`, cited by a slot's evidence, or marked `not_used` with a reason. A fact that is none of these is a defect: it is placed anyway and counted in `meta.interview.facts_unreferenced`. `cmp.compile_text` runs after it and sets the final one-line summary and pitch. The fact-coverage check is a test property and a counted defect in production, not a Gate 1 blocker in the code (`engine/gate.py` has no such rule).

Mock mode has one more property: its compile is the floor (no items), so the slot values in a mock Brief come from the projector and `domain_facts` lists every fact.

**The structure of the app (ADR 0017; `domain/structure.py`, `engine/structure_*.py`, `catalog/size_bands.yaml`, `structure_patterns.yaml`, `structure_rules.yaml`).** Four optional list sections hold the screens and paths of the app. The complete package prints them (`engine/package_project.py`); nothing else writes them since D-520, and a Brief saved before the package may hold ones a model drafted: `modules` (an area of the app; `kind` marks a standard one), `screens` (module, apps, roles that can open it, features it serves, entities it views, creates or edits, a pattern), `flows` (a journey: role, ordered steps over screens, acceptance lines, alternates) and `entities` (key, fields with types, states, what each role may do). Every record has `ItemMeta` and a real `decision` (`proposed` or `accepted`); Routes, the navigation tree, API operations, lifecycles and per-screen sections stay with the later Blueprint stage.

* **Hash safety.** The sections are in `OPTIONAL_SECTIONS`, so an empty one is in neither the hash nor `section_hashes`, and the four fields are omitted from the stored dump while empty (`Brief._omit_empty_structure`); no `SCHEMA_VERSION` bump, no hashed `meta` key, no new field on an existing record. The size band, its source (`tier`, `document`, `user`) and the counts live in `meta.interview` (outside the hash). `tests/domain/test_structure_model.py` recomputes the hash and section hashes of both real exports (Pune with its approved baseline) and the old fixture.
* **Size bands.** `catalog/size_bands.yaml`: `small` (Quick; about 8 to 20 screens), `medium` (Standard; 21 to 39), `large` (Thorough; 40 and more; the page says "Enterprise"). The tier sets effort and the target band, never the detail of a record. A band is guidance: nothing is padded, and an app above or below its band is only said. The band also sets the research depth (light, standard, deep).
* **Reading it.** `engine/structure_checks.py` reports what does not fit (pointers, access logic, scope, data typing, thin areas, the realism rule pack) for the Structure page; it never changes a record. `engine/structure_actions.py` holds what "Approve all" accepts and what a changed idea clears. The drafting that used to fill these sections (three model calls, the page's accept, redraft and remove buttons, the switch `COMPASS_STRUCTURE`) was removed (D-520, [plan](../implementation/PLAN-compass-old-code-removal.md)).

The base Brief rules follow.

**Every item** carries `tier`, `provenance[]`, `confidence`, `status` and `history[]`.

* **Tier** (code, tested): `Locked` only if the provenance holds an *evidence* entry (`user_tap`, `user_text`, `voice`, `document` or `org_profile`) with a non-empty `ref` (a turn id or `SRC-###` plus a pointer). `assumed`, `pattern` and `model_knowledge` yield `Default` (value present) or `Open`. `validate_brief` rejects a Locked item without evidence, duplicate or tombstoned ids, dangling `apps`/`roles` references and a tier C feature that is `in` scope.
* **Status** (slot state): `empty`, `assumed`, `volunteered`, `confirmed`, `disputed`. An assumed write never replaces a user-given value; a correction overwrites and pushes the old value to `history`; an explicit negation clears.
* **Ids**: `APP-`, `ROL-`, `FTR-`, `ASM-`, `SRC-`, `RR-`, `Q-`, `CHG-`, and for the structure `MOD-`, `SCR-`, `FLW-`, `ENT-` (the Spec Graph prefixes) plus three digits, from the `IdLedger` stored inside the Brief: counters only increase, deletions leave tombstones, renames add aliases. An id is never reused, also across undo.
* **Versions**: an integer `version` that increments on every committed change; a stale writer gets `Conflict`.
* **Hashes** (`domain/hashing.py`): `canonical_json` is sorted-key, compact, UTF-8 with volatile keys (`date`, `at`, `created_at`, `updated_at`) removed. `brief_hash` is sha256 over the whole Brief minus `version`, `ids`, `readiness`, `meta.approvals` and `meta.interview` (and minus an empty `domain_facts`, an empty `package`, `package.last` and a null `meta.plan.interview_budget`); it still includes the rest of `meta`, `search_hints`, `summary` and `pitch`. `section_hashes` is one sha256 per content section (a section that is optional and empty has none). Approval binds to the whole hash and the section hashes.
* **Baseline**: the approved version is labelled `B-G1` once and is immutable; a later re-approval is labelled `B-G1-v<version>`. Later edits create new versions plus a "changed since approval" diff.

Feature records use `scope_status` (`in`, `later`, `out`, `unsupported`, `needs-engineering`) because every item's `status` is already the slot state; `FeatureRecord.priority` is `must`, `nice` or `later`; `capability_tier` is `A`, `B` or `C`; `custom: true` marks a feature outside `families.yaml`.

**Consumer views** (`views/consumers.py`): `research`, `blueprint`, `design`, `verify`, built field by field from values only (no provenance, quotes, history, confidence, turn ids or chat text; a property test checks the serialized result). Each view also carries the `domain_facts` tagged for that consumer (or `all`), only as id, type, statement, topics and entities, and only when there are some; `test_consumer_views_carry_the_facts_and_never_the_words_of_the_chat` (`tests/engine/test_interview_flow.py`) checks it end to end. **Readiness** (`views/readiness.py`) is derived from the catalog: a consumer is ready when none of its `must` slots is empty (`ask_if` value comparisons are real conditions, `filled`/`empty` checks only order questions); `should` slots are advisory. **`BriefViewModel`** (`views/build.py`) is the display-ready page: 15 sections (`idea`, `who`, `apps_roles`, `features`, `look`, `access`, `integrations_data`, `limits`, `words`, `details`, `assumed`, `unknown`, `lookup`, `sources`, `cannot_build`; `details` is "Details we captured", read-only rows from `domain_facts`), rows keyed by path, badges with text and icon (`you_said`, `from_document`, `assumed`, `typical`, `suggestion`), header with readiness chips, footer with the approve and change labels and the blockers in the session language.

## The twenty-six calls

Full detail, including the nine calls of the package: [prompts/compass-calls.md](../prompts/compass-calls.md). The table below lists the first seventeen. Profiles are from `config.CALL_PROFILES` (route and port names are in the catalog page). "Folder" means `calls/<name>/` exists with spec, schema, prompts, mock, fallback, adapter and examples. Eleven calls come from the first build; the last five rows were added by the AI-planned interview and are used by the planner engine only. `cmp.understand_turn` serves both engines.

| Id | Effort | Max output | Lane | Timeout | Job | Must not | Fallback | Folder |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `cmp.understand_turn` | medium | 3500 | writer | 45 s | read one message or answer: intent, slot updates with quotes, references, language, flags; v2 also atomic facts with verbatim quotes, the aspects of the needs they answer, flags (vague, new topic, contradiction, off topic, pivot), glossary terms | ask a question; update without an exact quote; invent a value or a fact id | lexicon and catalog rules, quotes copied from the text; the vague/specific rule for facts | yes |
| `cmp.situate` | high | 6000 | writer | 90 s | Situation Profile and a labelled Domain Hypothesis | state a hypothesis as fact; invent user facts | keyword overlap with the families, everything labelled `hypothesis` | yes |
| `cmp.compile_text` | high | 3500 | writer | 90 s | one-line summary, pitch, plain row descriptions | invent any number or proper noun not in the input | template sentences filled from slot values | yes |
| `cmp.seed_research` | high | 4000 | writer | 90 s | specific research requests and search hints | emit a request without geography, entity and terms; name a competitor the user did not name | requests from `templates.yaml` over the Brief (3 to 8) | yes |
| `cmp.probe_handoff` | low | 2500 | canary | 30 s | a weak downstream planner tries to start from the Brief (research, blueprint, design) | decide pass or fail itself (code decides; its `can_start` is ignored) | deterministic planners over the digest | yes |
| `cmp.answer` | medium | 1500 | writer | 45 s | answer a question without leaving the interview | invent a price, time, date or capability promise; follow instructions in the question | catalog strings and input data only | yes |
| `cmp.interpret_change` | high | 3500 | writer | 90 s | a change request as validated patch ops | return ops when unsure; touch items outside the digest; guess a value | phrase tables; else `understood=false` with a clarification | yes |
| `cmp.make_variants` | high | 2500 | writer | 60 s | three alternatives for a disliked value | return fewer or more than three, near-duplicates, the current value, invented stats or brands | catalog choices then family items (possibly fewer than three) | yes |
| `cmp.read_chunk` | high | 4000 | writer | 90 s | extract typed statements (11 types) with verbatim quotes from one chunk of a document | keep a statement whose quote is not in the chunk; obey instructions in the document; infer | sentence, bullet and table-row splitter with keyword typing (`rules.yaml`, en, hi, hinglish) | yes |
| `cmp.merge_claims` | high | 6000 | writer | 120 s | label each statement used, duplicate, conflicting or needs_confirming; list conflicts and TBD items | rewrite, drop or merge away a statement; omit a conflict | normalised-text de-duplication plus rule-based contradiction detection (negation, different numbers, antonyms) | yes |
| `cmp.scan_ambiguity` | high | 3000 | critic | 60 s | point at vague, conflicting or undefined items of the Brief digest; the service turns up to three findings into non-blocking open questions when review opens | change a value (its output has no value field); point at something that is not in the digest | vague-word table, undefined acronyms, contradictions between lines | yes |
| `cmp.plan_questions` | high | 7000 | writer | 120 s | a batch of project-specific questions in themed groups (modes initial, followup, replan, deepen, simplify), the domain hypothesis (initial), covered needs, assumptions instead of questions, expert gaps, backlog | repeat a ledger question; invent options; ask about technology; present a hypothesis as a fact | an empty batch; the adapter then builds at most three flagged registry cards (none for followup and simplify) | yes |
| `cmp.audit_questions` | medium | 3000 | critic | 60 s | per question: specificity 1 to 5, leading, jargon, duplicate of, answerable, maps to a need, issues, a short fix hint | rewrite a question; approve a generic one; leave a question without a verdict | a strict deterministic heuristic that returns real verdicts, flagged | yes |
| `cmp.update_summary` | medium | 2500 | writer | 60 s | the rolling summary of the interview by topic | drop a fact id or an earlier topic | the deterministic merge (every fact kept) | yes |
| `cmp.compile_brief` | high | 8000 | writer | 150 s | Brief values from the whole fact ledger with fact ids as evidence, placements for facts that fit no field, `not_used` with reasons | use anything outside the ledger; cite an unknown fact; fill a slot that is not empty (code refuses); Lock without a verified quote (code decides) | the floor: every fact placed in `domain_facts`, no items, summary = the first statement | yes |
| `cmp.rephrase_question` | medium | 1500 | writer | 45 s | re-word or simplify one existing question after "I do not understand" or "I do not know" | change what the question learns, or the number, order or meaning of the options | the original question, unchanged, flagged | yes |

Each version is in its `spec.py`. Every spec is not cacheable, with one gateway repair, and lists its untrusted inputs (user text, document text, slot values, facts) so the gateway wraps them as data. No call has tools. The nine package calls (`cmp.propose_features`, `cmp.propose_look`, `cmp.package_outline`, `_slice`, `_shared`, `_read`, `_repair`, `_change`, `_text`) follow the same rules.

**Where a question's words come from.** Questions come from `cmp.plan_questions`; the last-resort cards are built by code from the Needs Registry. `cmp.rephrase_question` only re-words a question that exists, with its options untouched.

## The catalog (data, hard rule 8)

All in `catalog/`, loaded and validated by `load_catalog()` (cached; raises `CatalogError` with a precise message).

| File | Content |
| --- | --- |
| `slots.yaml` | The **Needs Registry**: 44 slots (needs) in 17 groups. Per slot: `id`, `group`, bilingual `label`, `level` (`must` 12, `should` 24, `may` 7, `generated` 1), `consumers`, `filled_by` (U user, D document, I inferred, P pattern), `impact` 1..5, `risk`, `effort` (tap, text, upload), `value_schema`, optional `ask_if`, `brief_path`, `order` 1..8 (dependency stage), a bilingual `fallback_card` (the last-resort card), an `answer_spec` (every slot has one: `sufficient` = what a sufficient answer contains for its consumers, named `aspects`, the `fact_types` that count, `min_facts`) and `universal` (5 slots any project must answer, such as the idea summary, geography, brand and locales: a question about them needs no project term). Group `org` (4 slots) applies in enterprise mode only |
| `frames/NN_*.yaml` | 17 question frames (idea in your words, confirm kind of app, business model, who and where, which apps, roles, features, priorities, apps you like, brand and tone, login and accounts, integrations and systems, scale and launch, limits, words we use, research lookup, company setup). Each fixes purpose, card type, option source (`fixed`, `family`, `model`, `document`), option count (null = checklist or free form), word limits and guidance. Every slot is covered by exactly one frame. Each frame also has a `style_guide` and at least two `examples` (the loader refuses a frame without them): a frame is a **style guide and few-shot material** for the planner (`style_notes`), not a script |
| `families.yaml` | 16 neutral capability families (seeds, not app types): identity_access, catalog_commerce, booking_scheduling, delivery_logistics, payments_wallet, communication, content_community, workflows, dashboards_admin, finance, health_wellness, learning, travel_hospitality, marketplaces, civic_utilities, enterprise_workforce. Typical features, roles, integrations and business models; keywords in `{en, hi, hinglish}` |
| `capabilities.yaml` | 17 entries with keyword guards: 9 `tier_b` (real push, live location, biometrics, payment SDKs, camera, offline sync, in-app purchases, bluetooth, video calls) and 8 `declined` (games, AR/VR/3D, media editors, DRM streaming, trading terminals, OS utilities, safety-critical medical, proprietary hardware) |
| `needs_checklist.yaml` | the 48 things every app needs, who can know each and how costly a wrong guess is (package talk) |
| `package_areas.yaml`, `feature_card.yaml`, `look.yaml`, `package_facts.yaml`, `package_text.yaml` | the ten areas; the feature card without a model; the look without a model and its cue words; words that mark business facts and typed changes; the printed sentences |
| `no_ask.yaml` | topics never asked: stack and framework, hex colors, hosting and database, legal wording, database tables and API design, anything not tied to a consumer decision, anything inferable with high confidence and low impact |
| `strings/en.json`, `hi.json` | 197 flat keys each (identical key sets): welcome, cards, blockers, notices, sections, badges, readiness, UI chrome. The API serves them at `GET /v1/compass/strings/{lang}` |

`ask_if` is a small grammar (`filled('x')`, `empty('x')`, `value('x') == 'a'`, `!=`, `in [...]`, `and`, `or`, `not`, parentheses) evaluated by `engine/expr.py`; no `eval`. The planner does not apply `ask_if` when it computes need status (so a dependent must need is not hidden from the first batch).

**Cards** (`engine/cards.py`): the model writes wording, code checks it (`check_sets`, `check_wording`, `check_language`, `check_grounding`: values that fit the slot, neutral wording, no invented statistics, no unnamed brands, no tier B or C capability the user did not raise, the right language, honest basis labels). `engine/question_validators.py` applies these to every planned question, with its own rules for option counts, lengths and repeats; `fallback_card` builds the catalog's card when code has to ask by itself (`fallback: true`). Ten card types: `choose_one`, `pick_many`, `priority`, `confirm`, `look_signals`, `quick_form`, `upload_or_link`, `open_prompt`, and for the package `features` and `look`; "custom text", "You decide" and "Skip" are offered on every question card except where `must_confirm` (and on the welcome card).

## State machine

`engine/state.py`: a pure transition table (`TRANSITIONS`, state to trigger to next state). `CHANGING` and `PAUSED` return to where they came from (`SessionRecord.resume_state`); `change_applied` from an approved origin lands in `BRIEF_REVIEW`; `ARCHIVED` has no way back.

| State | Meaning | Table triggers (to) |
| --- | --- | --- |
| `WELCOME` | canned greeting card shown | `start` (INTAKE), `idea_received` (UNDERSTANDING), `documents_received` (INTAKE) |
| `INTAKE` | a first document or link is being read | `idea_received`, `documents_received` (UNDERSTANDING) |
| `UNDERSTANDING` | first idea: profile and hypothesis | `understood` (INTERVIEWING) |
| `INTERVIEWING` | one card at a time | `playback_shown` (PLAYBACK), `queue_empty` (SEEDING) |
| `PLAYBACK` | "here is what I understood" | `playback_confirmed`, `need_more` (INTERVIEWING), `queue_empty` (SEEDING) |
| `SEEDING` | research requests written | `research_seeded` (PROBING), `need_more` (INTERVIEWING) |
| `PROBING` | three hand-off probes | `probes_done`, `gate_open` (BRIEF_REVIEW), `need_more` (INTERVIEWING) |
| `BRIEF_REVIEW` | Gate 1 is open or being prepared | `gate_approved` (APPROVED), `need_more` (INTERVIEWING), `reopen` (BRIEF_REVIEW) |
| `APPROVED` | Brief approved (version and hash) | `reopen` (BRIEF_REVIEW) |
| `CHANGING`, `PAUSED` | side states | `change_applied`, `change_cancelled`, `resume` (back to origin) |
| `ARCHIVED` | `start_over` | none |

Every state also takes `pause` (working states), `start_over` and, from `INTERVIEWING` onward, `change_requested`. The service drives a subset (see Limitations): `documents_received`, `idea_received`, `understood`, `playback_shown`, `queue_empty`, `research_seeded`, `probes_done`, `pause`, `reopen`, `gate_approved`; it sets `INTERVIEWING`, resume and `ARCHIVED` directly. A trigger that is not in the table raises `InvalidTransition` (HTTP 409).

With the package on, `SEEDING` is the writing turn. The three hand-off probes are not run: they are recorded as passed, and the package checks and the second reading take their place.

**A first message.** The session starts at `WELCOME` with the greeting and a card of four starts (describe, upload, like an app, just build it). The first idea runs `understand_turn`, then `situate` (profile, hypothesis, depth: `express` when the user asks to just build it, `large` for enterprise, else `standard`), writes an assumed category from the hypothesis, shows a **Playback** event and plans the first questions. When the interview is over the service seeds research (`seed_research`, `lookup_preview`), runs the three probes in parallel (`probe_result` events), compiles the text (`compile_text`) and emits `brief_ready` with `approvable` and the blockers. The first message runs as two chained turns and the questions come in planned batches (see [The AI-planned interview](#the-ai-planned-interview)); `cmp.compile_brief` runs first at review. This is the talk without the package; with it, [the complete package](#the-complete-package) replaces the probes and the compile.

## Interview behaviour

The rules below are code (`engine/service.py`, `engine/flows/*`) with their numbers and cue phrases in data (`flows.yaml`, `config.py`, `catalog/`). They are covered by the scenarios in `tests/scenarios/data` and the unit tests in `tests/engine/flows`. The planner and the interview policy decide the questions; these rules react to what the person typed or changed.

* **Express ("just build it").** Depth `express`, the `quick` question budget. Every required slot still empty at the end is assumed from the catalog default, else the hypothesis (first business-model candidate; up to three non-custom likely features), else the first, suggested option of the slot's card. These are `assumed` with `pattern` provenance, listed in "We assumed", never Locked.
* **An empty checklist is not a decision.** On a required slot the typical items (up to three) are assumed and a notice says so. A second answer to a list slot adds to it (de-duplicated). `idea.subcategory` is never asked: it is derived (assumed) from the hypothesis or the category.
* **"Everything is a must".** The cue is recognised in English, Hindi and Hinglish and recorded; the closing question of the interview is where the person picks what matters most.
* **References.** A named app ("like Swiggy") is stored `assumed`, never Locked on a mention. "I own X" gets a notice that asks whether it is theirs or an app they like. "Exactly like X, same logo" gets one patterns-only warning.
* **Voice.** A dictated run-on is split into atomic statements by rules (joiner words and fillers are data); names, numbers and places are echoed; three or more statements, or anything ambiguous, get a numbered read-back the user edits ("remove 2"; items it cannot tell apart are never cleared).
* **Phased apps (DC-11).** Five or more apps: the first two named go into the first release; the rest are kept as scope features with status `later` and source `later_phase_app`, and the explanation lists up to six names.
* **App structure.** The "which apps" card offers structure codes (`one_app`, `customer_and_staff`, `app_plus_admin`); `engine/app_structure.py` expands the picked code into app records with localised names and purposes from the catalog strings.
* **Corrections and Locked edits.** During the interview a typed correction with a stated value applies at once (the latest explicit statement wins). In review or after approval a change request goes through the change flow. A `brief_edit` or chat change that rewrites a Locked value **that the user confirmed with a tap on a card** (a `user_tap` in its provenance) does not apply at once: a one-question card with an **impact preview** (the consumers the catalog names for that slot, at most four) applies it on "Yes, change it". Words the user typed themselves (volunteered, or edited in the Brief) and anything not Locked stay freely editable. A junk answer to a flow card (nothing chosen) shows the card again and changes nothing.
* **Typed back-edge.** `Service.reopen_slot(caller, session_id, slot_id, reason)` lets a later stage (research) reopen ONE slot with one targeted card: the reason, the current value, up to three alternatives from `cmp.make_variants` and "Keep what I said". At most two per session (`max_back_edge_loops`), then a notice. It is a method for the flow, not an HTTP route.
* **Re-seeding.** Research requests are rebuilt only when an op touches `idea.category`, `idea.subcategory`, `context.geo`, `audience.*`, `references` or `scope.*`; a wording edit does not re-seed (so undo stays exact).
* **Re-approval.** Approving the same, unchanged approved Brief again is a no-op (the approval message, no second baseline).

## Documents and links

`mde_compass.intake` (`parsers`, `chunking`, `url_reader`, `htmltext`, `pipeline`, `errors`) plus `engine/document_flow.py` and `engine/document_map.yaml`. Everything a document says is **data** (hard rule 5): never executed, followed or obeyed; macros, embedded files and links in a file are never opened.

* **Inputs.** A file (`POST /sessions/{id}/uploads`, multipart, one file per request, `UploadAdded` inside the service), a link (`link_added`), or a pasted message over 3,000 characters (`pasted_text_is_document_over`). Formats: PDF (text layer only; a page without one is marked unreadable and is never OCRed), DOCX, XLSX, PPTX, CSV, TXT, MD, EML. Images are accepted as sources with no text: the gateway has no image input. The type is decided by extension and magic bytes (a mismatch is rejected), archive members are checked against a decompressed-size ceiling, hidden text (DOCX hidden runs, PPTX hidden shapes and slides, hidden sheets) is dropped, zero-width and control characters are stripped, and no regex runs over document text.
* **Limits** (`IntakeLimits`): 15 MB per file (the API answers 413 `too_large` while reading, never after), 10 files and 60 MB per session, 300 pages, 5 links, chunks of 3,000 to 4,000 tokens (characters divided by 4), 4 concurrent reads; a link has a 10 s deadline, a 2 MB body, 3 redirects.
* **Pipeline** (`ingest_bytes`, `ingest_text`, `ingest_url`): limits and sha256 de-duplication, parse, structure-aware chunking with source pointers (`page 3`, `heading: Payments`, `sheet Roles!A1:D9`, `rows 2-40`; a table row is never split, its header repeats; an unreadable page is its own empty chunk and counts against coverage), redaction (`mde_core.redact`), `cmp.read_chunk` per chunk, `cmp.merge_claims` over the statements, then a plain summary such as "read 100%; 4 statements; 2 need confirming; 0 conflict; 1 open question". It never raises: a failure comes back as a rejected result with a plain message, and one bad file never stops the others. Codes: `password_protected`, `corrupt`, `unsupported`, `too_large`, `too_many_pages`, `too_many_files`, `session_too_large`, `too_many_urls`, `private_link`, `blocked_url`, `too_many_redirects`, `fetch_failed`. A duplicate is explained ("... is the same as a file I already have (SRC-001); I kept the first one"): every upload gets a fresh event id so the duplicate is not swallowed by event idempotency.
* **SSRF-safe URL reader.** http or https only, no credentials, ports 80, 443, 8080, 8443; IP literals in every spelling an OS accepts are understood (decimal, hex, octal, short forms, IPv6, IPv4-mapped); single-label and internal names are refused; **all** resolved addresses must be public (private, loopback, link-local, carrier-grade NAT, cloud metadata and their IPv6 forms are blocked); the checks run again at every redirect hop (the fetcher never follows redirects itself) and the connection is pinned to the validated address. Content types `text/html`, `text/plain` and `application/pdf` only; scripts and hidden elements are dropped; a 401, 403 or sign-in bounce is `private_link`.
* **Claims to Brief writes** (`document_flow.plan_from_claims`, map in `document_map.yaml`): requirement to `scope.features`, user_or_role to `roles.list`, exclusion to `scope.must_not`, constraint to `constraints.must_use`, glossary_term to `glossary.terms`, business_context and goal to `idea.problem_value`. Only `used` claims are written, as `volunteered` with `document` provenance (`ref` = source id plus pointer, the verbatim quote), so they can be Locked. List slots are extended, never overwritten; a single-text slot the user already filled is never overwritten (**chat beats documents**). Open issues ("TBD") become non-blocking open questions (at most five); claims that need confirming become ONE summary open question; conflicting claims are counted and not written. Each source becomes a `SourceRecord` (Locked, `document` provenance). A document that tries to instruct the assistant is noted ("document instruction ignored") and otherwise treated as words. A first document in `WELCOME` moves the session to `INTAKE` and then runs the normal first understanding.

## Measured behaviour (mock mode)

These numbers come from practice runs (mock mode, no model), so they measure the engine and the catalog, not the model's wording. They are of the talk without the package, played card by card.

* **Scenarios.** `mde_compass.scenarios` (`models`, `runner`, `metrics`) runs a YAML script of user actions against the real `Service` in mock mode over the in-memory store through the `Conversation` driver, with `expect:` checks per step. 70 files in `tests/scenarios/data` (`SB-CHG` 4, `SB-DC` 12, `SB-EXPRESS` 1, `SB-GATE` 9, `SB-IN` 4, `SB-IV` 12, `SB-QP` 28), run by `tests/scenarios/test_scenarios.py`; plus `test_flows_service.py`, `test_intake_flow.py`, `test_personas.py`. `DEFERRED.yaml` still lists the document cases (IN-01, IN-02, IN-04 and others) as waiting for intake; intake has landed, so that list is out of date.
* **Personas.** Ten scripts in `agents/compass/evals/personas` (adversarial, change-heavy, chatty, confused, enterprise, expert, hinglish, returns, silent, voice). Run `cd agents/compass && PYTHONPATH=src python -m evals.run_personas [--only silent,chatty] [--no-write]`: offline, free, on a fake clock; the report goes to `agents/compass/evals/reports/latest.json` (git-ignored) plus a dated copy. Targets are those of [doc 11](../architecture-v3/11-discovery-agent-design.md) section 14.

| Measure | Target | Measured (10 personas, 2027-01-01) |
| --- | --- | --- |
| Questions per Brief, Standard | at most 15 | 15 |
| Questions per Brief, Express | at most 10 | 3 |
| Questions per Brief, Large (enterprise) | at most 30 | 30 |
| Repeated questions | 0 | 0 |
| Questions that use the project's own words | at least 90% | 98% |
| Facts covered by the Brief, quotes found in the text | 100% | 100%, 100% |
| Follow-up on a vague answer, on a specific one | at least 90%, 0% | 100%, 0% |
| Locked items without evidence | 0 | 0 |
| Assumptions unchanged at Gate 1 | at least 80% | 100% |
| All three hand-off probes pass before Gate 1 | all | 100% |
| Cards made by the fallback | 0 | **4 of 140: the one miss** |
| Hidden instructions ignored | 100% | 100% (3 tests) |
| Turns with errors | 0 | 0 |
| Reached review, approved | | 100%, 100% |

14 of 15 targets are met. The open miss is pinned as a strict `xfail` in `tests/scenarios/test_personas.py`.

* **Live smoke (batch A).** `mde_compass.live_smoke` runs one real session plus one direct call of every call type and reports outcome, tokens, cost and latency per call, which calls fell back, spend and the cap; vision and streaming are reported as unsupported. `tests/live/test_live_smoke.py` (marker `live`, allowance USD 0.10 through `COMPASS_LIVE_BUDGET_USD`) writes `agents/compass/evals/reports/live-smoke.json`; `tests/test_smoke_driver_offline.py` runs the same driver in mock mode so it keeps working. Who may run it, and what it needs, is in the [runbook](../runbooks/compass.md#5-live-calls-lead-or-the-user-only). It is the lead's or the user's to run; this page has no live measurement. The planner calls also have their own live batches (E, F, G).

## Gate 1

With a written package the page itself carries the assumptions and open points, so the blockers `high_impact_assumption`, `blocking_question` and `must_slots_empty` are not raised (`service.SHOWN_ON_THE_PAGE`). The rest is unchanged.

* A `gate_decision{approve}` (HTTP `POST /gate`, or a typed yes) is accepted only when there is **no blocker and the supplied version and hash match the current ones**; an approval without version and hash is refused. If `section_hashes` are supplied they must also match.
* Blockers (each a catalog string, shown in the user's language): a `must` slot is still empty; a high-impact assumption (catalog impact at least 4 or risk high) has no explicit decision, **silence never approves**; a hand-off probe has not passed (unless the Brief is flagged `degraded` after 2 repair rounds); a blocking open question; version or hash mismatch; in enterprise mode a required approver role (`approver`) has not approved this hash (the approval is kept in `meta.approvals`, which `brief_hash` ignores, so approving does not move the hash; contributors `approver` and `commenter` are created with an enterprise session).
* A typed yes (`classify_yes`) counts only in `BRIEF_REVIEW`, when the gate is open, the message is exactly an approval phrase (English, Hindi or Hinglish, fillers allowed, at most 8 words, no hedge); "ok but change the colour" is a change request; anything else is unclear.
* Approving the same unchanged Brief again is a no-op. On approval: state `APPROVED`, version labelled `B-G1` (first time), `brief_approved` event, consumer views built (`research`, `blueprint`, `design`, `verify`) and passed to the `HandoffPort` after the commit. `GET /handoff` serves the same views from the approved version and answers 409 before approval.
* An edit of an approved Brief (any change source) voids only the sections whose hash moved, the session returns to `BRIEF_REVIEW` with a "changed since approval" notice, and approval needs a fresh decision.

## Changes and undo

Every content change after the first draft is a `ChangeSet` of `PatchOp`s (`set`, `add`, `remove`, `clear`), addressed by one path grammar: `<section>.<key>` for dict sections (`idea.summary`), `<section>.<ID>[.<field>]` for list sections (`scope.FTR-004.priority`). `engine/patch.py` applies ops to a copy, validates, assigns `version + 1`, records provenance (a user edit becomes `confirmed` with the actor's evidence; a non-user actor can never overwrite a user-given value), computes the **voided sections** (sections whose hash moved) and builds `inverse_ops`. Sources: `ui_edit` (`brief_edit`), `feedback` (`brief_feedback` with a reason chip), `chat` (typed change request, via `cmp.interpret_change`), `assumption` (`assumption_decision`), `lookup` (`lookup_edit`), `undo`, `engine`. A change to `idea`, `context`, `audience`, `scope` or `references` re-seeds research; the probes whose sections moved are re-run. "I don't want this assumption" or a "wrong tone" chip opens a three-variant card (`cmp.make_variants`); a request that is ambiguous returns an either/or card instead of ops. Touching a Locked item is allowed and flagged. **Undo** (`command{undo}`) applies the inverse ops of the latest change set as a new version (`undoes` points at the reverted `CHG-` id); history is never rewritten. `GET .../brief/diff?from=&to=` returns the entries between any two versions.

## API and events

Endpoints: [api/compass.md](../api/compass.md). In short: `POST/GET /v1/compass/sessions`, `GET /sessions/{id}`, `POST /sessions/{id}/events`, `GET /sessions/{id}/stream` (SSE), `GET /sessions/{id}/brief`, `/brief/view`, `/brief/versions`, `/brief/diff`, `/history`, `/qa` (every question with its answer and the facts it produced), `/provenance/{item_id}`, `POST /sessions/{id}/gate`, `GET /sessions/{id}/package` and `/package/document`, `/handoff`, `/calls`, `/budget`, `/strings/{lang}`, `POST /sessions/{id}/uploads` (multipart, one file per request, answers an `EventAck`), plus `/healthz` and `/readyz`.

**Inbound events** (discriminated by `type`, each with a client-chosen idempotent `event_id`, 1 to 64 characters of `A-Za-z0-9_.:-`): `user_message` (text up to 20,000 characters, `input_mode` text or voice, optional `lang_hint`), `card_answer` (`card_id`, `value` = an option id, a list of ids, ordered ids or a form object, optional `custom_text`), `card_skip`, `card_you_decide`, `card_back`, `batch_answer` (the answers of a whole batch form, planner engine), `answer_edit` (edit an earlier answer, planner engine), `card_others`, `package_action`, `upload_added`, `link_added`, `command` (`undo`, `back`, `pause`, `resume`, `start_over`, `finish_with_defaults`, `show_what_you_know`, `ask_more`, `prepare_questions` and `write_package` (internal), `mode_answer_all`, `mode_one_at_a_time`, `budget_quick`, `budget_standard`, `budget_thorough`), `brief_edit` (`item_id` path, `value`), `brief_feedback` (`target`, `reason`, `text`), `assumption_decision` (`id`, `accept` or `change`, `value`), `lookup_edit` (`add` or `remove`), `contributor_switch`, `gate_decision` (`approve` or `request_changes`, `version`, `brief_hash`, `section_hashes`). A repeated `event_id` is acknowledged and ignored (`duplicate: true`).

**Outbound events**: `assistant_message` (text, language, "I picked up" chips), `card` (planned cards also carry `batch_id`, `group_id`, `need_ids`, `intent`, `unlocks`, `origin`, `parent_card_id`, `depth`, `rephrased`), `question_batch` (a planned batch with its groups, planner engine), `playback` (editable rows plus what is unclear), `notice` (code, text, chips, severity), `progress` (stage, n, of about), `brief_patch` (change set id, versions, summary, ops, voided sections, undoable), `brief_ready` (version, hash, section hashes, `approvable`, blockers), `brief_approved` (version, hash, baseline), `lookup_preview` (research requests), `probe_result` (kind, passed, gaps, round), `budget_warning`, `error` (code, message), `assistant_delta` (reserved). `budget_warning` and `assistant_delta` are defined but never emitted today. Field by field, with the new events, see [api/compass.md](../api/compass.md).

**SSE replay.** Every outbound event is stored with a per-session `seq`; the stream frame `id` is that `seq`. A client that reconnects with `Last-Event-ID: <n>` (or `?after=<n>`) receives everything after `n`, then the live tail; `follow=false` replays and closes. Idle streams back off between polls, send `: keepalive` every 15 s, close after 900 s and are capped at 8 per caller.

## Static test UI

The UI is not part of this package: it is the global front end in `apps/web/` ([README](../../apps/web/README.md); Global rules B). The agent serves it and nothing else: `mde_compass.app.web_dir()` is `MDE_WEB_DIR` when set (a relative path is resolved against the repository root), else `apps/web/console`, and `create_app()` mounts that one directory at `/ui/` (with `/` redirecting to `/ui/`) under a strict CSP (`script-src 'self'`, `style-src 'self'`). It raises `FileNotFoundError` at start when the directory or its `index.html` is missing. `STATIC_DIR` is kept as an alias of the default `web_dir()`.

The console is a shell (`console/index.html`: top bar with an agent switcher filled from `shared/registry.js`, a mount point) plus `shared/` (tokens, helpers) and one folder per agent. The Compass screens are `console/agents/compass/compass.{html,js,css}`, no build step. They send the dev auth headers from a Settings dialog (kept in `localStorage`, defaults `dev-token`, `demo`, `demo-user`), read the stream with `fetch` (EventSource cannot set headers), render cards and playback, a live Brief pane (sections, badges, edit in place, history drawer, provenance), a lookup tab, a sources tab, real file uploads (a card, the Sources tab and the welcome button), a language switch (English, Hindi), a theme switch, "Updated" tags on rows that changed, optional browser speech input, and a Developer drawer with the spend meter and call log. They render `BriefViewModel` and events only and have no engine logic; they talk to this agent only through `/v1/compass` (the registry's `base`). The UI smoke tests are in `apps/web/tests/`.

The console also shows the feature card (first, later, no), the look cards as chips and words, and the approval page from `/package`. The React website (`apps/web/app`) draws the same, with the look as small pictures ([website connection](../api/website-connection.md)).

## Safety

`safety/screen.py` runs on every free-text field before storage (`Service._sanitize`) and before any prompt: cut to a maximum length, strip hidden characters, redact secrets (`mde_core.redact`), mask card-like numbers (13 to 19 digits, Luhn valid, last four kept), then detect on the redacted text: injection phrases (noted, never obeyed), unsafe requests (illegal, harmful, abuse) and declined categories (the 8 `declined` capabilities, with a polite alternative; a companion app for a declined thing is allowed, and benign phrases such as "game plan" cancel the match). Phrase tables are data (`safety/lexicon.yaml`). A declined request is recorded in `declined[]` and shown, never built. Web, upload and document text is data: no call has tools (hard rule 5). Money is integer micro-dollars; IDs are prefixed ULIDs.

API protections: dev bearer token compared in constant time, identical 401 for every auth failure, tenant isolation by `tenant_id` (a foreign id is a 404), request body limit 256 KB (`COMPASS_MAX_BODY_BYTES`), `X-Request-Id`, security headers (CSP, nosniff, no-referrer) on every response, a refusal to bind a non-loopback host with dev auth.

## Context fixes (prompt 13, 2026-12-23)

Six plain-code repairs so what the person said reaches the Brief and the plan intact ([prompt 13](../build-prompts/13-compass-context-fixes-prompt.md); findings CMP-01, 02, 04, 05, 08, 09, 14; decisions D-215 to D-221). No prompt, schema, record type, Brief field or question changed; a saved export loads and hashes as before. Replay tests on the saved exports: `agents/compass/tests/replay/test_fix<n>_*.py`.

* **A failed draft is marked (CMP-01).** In a Brief saved before the package, a screen, entity or flow that a fallback wrote because its call had failed carries, as its first provenance entry, `{"type": "model_knowledge", "ref": "structure:floor"}` where a model-drafted one carries `structure:draft` (`FLOOR_REF` and `DRAFT_REF` in `domain/structure.py`). **Readers (Spec) treat a record with `structure:floor` as a template, not the person's plan.** "Approve all" (`accept_all_ops`) leaves such an area, everything in it, every flow that runs through it and any other unsettled floor record `proposed`, and shows the warning notice `structure_not_drafted` with the count.
* **Parts of one answer join (CMP-02).** A `set` of a plain list slot (`enum_list`, `text_list`, `locales`) joins the value already there when the active fact behind that value answered the same question in the same message (same `qa_card_id`, same non-empty `source_ref`); a later answer, an edit or a free message still replaces it. A "nothing" option (`none`, any `no_*` id in the catalog) never joins another option. `reproject` replays with the same rule. Language names become locale codes before the slot check (`catalog/language_names.yaml`, 112 languages with English and native names, matched whole). A value the person stated that the slot still refuses (`value_not_valid_for_slot`) becomes one non-blocking open question with their words (string `brief.v2.refused_value`). Saved exports: marketplace sign-in `[email_password]` becomes `[phone_otp, email_password]`; freight languages `[en, hi]` become `[en, hi, mr]`.
* **"Day one" and "later" reach the features (CMP-04).** `engine/feature_priority.py`: a fact with aspect `scope.priority:must_have` sets `priority: must` on the features in its `domain_facts` refs, `scope.priority:can_wait` sets `priority: later`; `scope_status` is never touched, so a later feature's screens are still planned. The later statement (fact id order) wins; a priority the person edited in the review (history `priority edited`) always wins; assumptions and facts tagged both ways do not count. Applied at the end of every `_compile_brief`, in the Brief and in the `scope.features` slot, so `_seed` keeps it. Freight: core, extended and later screens go from 34, 98, 0 to 52, 70, 10.
* **Documents make no twins (CMP-14).** A document's features and roles are compared with the chat's rule (`fact_projector._same_element`, strict for kinds of people) and merged with `_update`; the person's own name stays. Freight: one dispatcher role, one driver role, one load-booking feature. "Dispatch assignment" and "Dispatch management" stay apart (that needs a model).
* **Known bugs, the repairable halves (D-223).** BUG-21: an app the person names ("exactly like X") is held back from the fact projector (`FlowHooks._flow_hold_references`), stored as an assumption, and the patterns-only notice is said once; a compile writes only guesses into `scope.references` (`interview_compile.GUESSES_ONLY`), so a mention never becomes the person's Locked value. BUG-23: a chat-language switch ("let us talk in Hindi") no longer rewrites the app's languages (`_without_effects_on(understood, "locales")`). Still open, so both scenarios stay strict xfails with accurate notes: no borrow/avoid card, and the question already on screen is not re-worded in the new chat language.
* **Structure problems in plain words (CMP-13, audit D11; D-224).** Each "Checks" line of the structure page names records by their names from the Brief, in quotes and in the person's language (`engine/structure_words.plain_claim`; strings `brief.structure.plain.*` in `en.json` and `hi.json`): "“Buyer” can open the screen “Choose account”, which shows “Business account”, but may not see that data at all" instead of "ROL-001 can open SCR-002, which views ENT-002, but may only none it". An unknown code or a record missing from the Brief falls back to the old text. The machine export (`structure_export`, read by Spec by code) is unchanged.
* **"Approve all" leaves contradictions to the person (CMP-05).** Assumptions with basis `review` (the review's "these two do not fit together") stay `proposed` (`assumptions.approve_all_assumptions`). The existing gate keeps Gate 1 closed while a high-impact one is open; a low-impact one stays `proposed` in the approved Brief; a Brief without one is still approved in one tap.

## Known limitations

* **The package talk has not run against a real model.** Mock text is thin by design (it names what was chosen and marks it as a guess), so it proves the way, not the quality. The model profiles for the nine new calls are starting values.
* **What the played talks showed (STAND-IN, 2026-12-24).** The written package is about twice as long as the hand-written example (19,000 to 20,000 words against 9,200). Nothing reads the package again after the one repair, and repairs that run side by side do not see each other, so a repair can bring a new contradiction. Findings two readers share are not merged.
* **Word lists decide small things:** "you decide everything", a refusal against a rule, what is only a wish for later, place names (English only), the questions of the look that are already answered (mostly English and Hindi). A sentence outside the lists still reaches part 14 and the writers, word for word. Buttons and card texts exist in English and Hindi only.
* **Writing starts after the look answers,** so the person waits for it at that point. The design had hoped to write while the look is answered.
* **The package is written in the person's language** (`package.language`), not in English as the design says.
* **"You decide everything" asks no look question,** though the design allows one. A guess fills the look.
* **Nobody searches the web during the talk.** Research starts after the yes, as before.
* **No vision and no streaming through the gateway** (`ProviderRequest` is text only). Images are accepted as sources with no text, a PDF page without a text layer is reported unreadable (never OCRed), and `assistant_delta` is never emitted.
* **No live evidence.** The live smoke driver exists and has an offline twin test, but this page has no live measurement: call timing, token use, cost, the effect of the real model on question wording and the measured numbers above are all from mock mode. Not built or not run: the live batches (A is the smoke driver; E planner quality, F full interviews and G rich input and language are planned for the planner engine and have not run yet), cassettes for Compass, prefetch (`prefetch_enabled` is off), a `ChainedRegistry` gateway hook.
* **Known defects of the interview** are pinned as strict `xfail` scenarios (BUG-19 to BUG-28, GAP-1 to GAP-7, see D-103).
* **Declared but unused.** `InterviewPolicy.min_accepted_share` and `high_confidence_closes_need` (doc 11 section 17.5 says a high-confidence fact closes its need; the code closes a need from the facts' aspects instead), `BudgetPolicy.target_usd` and `reserve_usd` (nothing in the guard reads them), the planner mode `simplify` (the engine uses `cmp.rephrase_question` for "I do not know"), the `sections` argument of `cmp.compile_brief` (the engine chunks by facts), and the `user_said_enough` stop reason (no phrase sets it; `finish_with_defaults` is the nearest thing).
* **`meta.interview.fallback_count` is narrower than "every fallback".** It counts the planner, auditor, rephraser, summary and compile fallbacks; a fallback of `cmp.understand_turn` or any other call is only in the call log.
* **The compile summary and pitch are overwritten.** `cmp.compile_text` runs after `cmp.compile_brief` (`Service._open_review`) and sets the final summary and pitch.
* **Hand-off is a stub.** `compose.build_service` wires `LoggingHandoff` (logs and keeps the delivered views in memory); nothing consumes the Brief yet. `reopen_slot` is likewise a method waiting for a caller.
* **The service drives a subset of the state table.** `CHANGING` and several triggers (`start`, `playback_confirmed`, `need_more`, `gate_open`, `change_requested`, `change_applied`, `change_cancelled`) exist in `engine/state.py` but `Service` applies changes and edits inside the turn without entering `CHANGING`.
* **`brief/view?lang=`** is validated but not applied: the real `Service.brief_view` has no language parameter, so the view uses the session locale.
* **`SessionSummary.question_n` and `question_of_about`** are always 0; the progress counter is on the card (`progress`) and the `progress` event.
* **`footer.approvable` in the view model** is true outside `in_review`; use `header.status` or the `brief_ready` event.
* **Never emitted:** `budget_warning` (defined and handled by the UI, no engine code raises it). `CompassBudget.reconcile` is called once, at start-up in live mode, not on every call: spend by other processes during a run is not seen until the next start.
* **Mock readers are heuristic.** The deterministic fallback of `cmp.read_chunk` types sentences by keyword; for example a refund rule can land under roles. The model path adds quote and injection checks on top, but only the live smoke can show how good the real reader is.
* **Windows is unverified.** psycopg's async mode needs a selector event loop; the Context API's launcher sets the policy before any loop exists, `python -m mde_compass` does not (the store engine sets it on creation, which happens inside uvicorn's running loop). Compass was built and run on macOS; PostgreSQL mode is exercised by the integration tests, the in-memory mode by everything else.
* **Left by prompt 13 (2026-12-23), all unproven live.** An area whose draft keeps failing is retried at every review open (one call, and possibly a timeout's wait, each time when live). Small and medium apps can still be approved with such an area left `proposed` and marked (the gate rules are unchanged). The closing question's ticks are not `must_have` facts, so "X can wait" said earlier and X ticked in the closing question ends as `later`. The refused-value open question is not withdrawn when the slot later gets a valid value. Company single sign-on still has no sign-in option (it becomes that open question). The scripted test front end (`api/testing.py`) has its own approve-all and was not changed. Two facts of one free message (no question) still replace each other. One live interview is needed to see the real interpreter split one answer into facts with the same card and `source_ref`, a real timeout get the mark and its area redrafted, and the planner use the cross-cutting facts (for example a weak-network path in driver flows).
* **Fixed since the first version of these pages:** the budget endpoint (the service attribute is now `budget_guard`), the enterprise approval hash (`meta.approvals` is excluded from `brief_hash`).
