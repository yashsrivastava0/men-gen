# Project structure: what is really in this repository

> **Old: the state of 2026-12-23.** The "older engine" it describes was removed on 2027-01-01 (D-524), and the harness now exists. Today: [repo-layout](../architecture/repo-layout.md).

Written 2026-12-23 from the code on branch `feat/frontend-engine-inputs`, not from the older documents. Where a document and the code disagree, this page follows the code and the difference is listed in section 12. Nothing here is a plan: things that exist only on paper are marked **designed**.

Words used for status:

| Word | Meaning |
| --- | --- |
| **used** | the code runs and something in the product calls it |
| **built, not used** | the code exists, but no part of the product calls it |
| **designed** | written in documents only |

Companion pages: [what each agent hands to the next](AGENT-HANDOFFS.md) and the [three example apps](README.md).

## 1. The one-page picture

Mobigen turns an idea ("I want an app for my yoga studio") into a mobile app. This repository holds the first half: it understands the idea, researches it and writes a complete, checked description of the app. The second half, the engine that writes the Expo / React Native code, does not exist yet.

```
 the person's idea (text, voice text, documents, links)
        |
        v
 [1] COMPASS   asks questions, writes the Brief and the app structure       agents/compass   port 8110
        |      GATE 1: the person approves the Brief
        v      Compass export (one JSON file)
 [2] RESEARCH  reads the web, keeps only facts with a checked quote         agents/research  port 8120
        |      research.json
        v
 [3] SPEC      writes the Spec Pack: screens, API, data, design, tasks      agents/spec      port 8130
        |      GATE 1.5: only for big apps or when something was put later
        v
 [4] VERIFY    reads the pack like a builder would (only for big apps)      agents/verify    no port
        |      GATE 2: the person approves the spec
        v      Spec Pack (a folder of about 80 to 400 files)
 [5] FRONT-END ENGINE  writes the app                                       designed, no code anywhere
```

Three facts to keep in mind when you draw the next architecture:

1. **There are two systems in this repository, not one.** The four agents above are the newer one. An older "Context Engine" (section 4) does the same job in one service and writes one file, `APP_SPEC.md`. No code connects the two.
2. **The four agents are not one running product yet.** Each has its own server and its own test screen. Outputs move between them by a browser call or by files (section 3).
3. **The customer website is a demo.** It shows example data and calls no agent.

## 2. Folders

| Folder | What it holds |
| --- | --- |
| `agents/` | the four newer agents: `compass`, `research`, `spec`, `verify` |
| `packages/` | 13 Python libraries. Some serve the agents, most serve the older engine |
| `apps/` | 3 Python programs (`context-api`, `llm-gateway-api`, `cli`) and 3 web folders (`web`, `research-console`, `spec-bench`) |
| `docs/` | all documents, plus saved inputs and outputs of the agents |
| `evals/` | quality measurements: data sets, graders, runners; `evals/spec` holds the stand-in tools used for the examples |
| `tests/` | tests that cross packages; recorded model answers in `tests/cassettes` |
| `scripts/` | database starter, doctor, document check, exporters, start and stop helpers |
| `data/` | everything made at run time. Not in git |
| `docs/ai/` | instructions for coding assistants (was `.claude/`, D-258) |
| `.github/` | one CI workflow |
| `infra/` | empty |

The language is Python 3.12 or 3.13 in one `uv` workspace of 20 members. The web folders are plain JavaScript, except the website, which is React.

### 2.1 Every member

"Lines" are non-empty lines under `src/`. "Tests" are test files.

| Member | Its job | Lines | Tests | Used by |
| --- | --- | --- | --- | --- |
| `packages/core` | settings, logs, ids, clock, errors, hashes, file locks, money | 1,072 | 7 | everything |
| `packages/contracts` | shared data types, no logic, no input or output | 2,437 | 4 | everything |
| `packages/llm-gateway` | the only code that calls a model | 5,182 | 21 | everything |
| `packages/spec-core` | the spec as a graph, the checks, the writer and packer of the Spec Pack | 15,884 | 33 | Spec, Verify |
| `packages/compass-intake` | reads Compass exports and Research files, tolerant of old formats | 2,778 | 9 | Spec |
| `packages/persistence` | PostgreSQL tables and queries, job queue | 3,643 | 9 | older engine; Compass uses a few helpers |
| `packages/flow` | older engine: states, gates, hand-off | 6,894 | 24 | older engine |
| `packages/discovery` | older engine: interview | 4,189 | 15 | older engine |
| `packages/research` | older engine: research | 2,199 | 13 | older engine |
| `packages/spec-builder` | older engine: writes `APP_SPEC.md` | 7,908 | 20 | older engine |
| `packages/spec-loader` | reads and checks `APP_SPEC.md` | 1,861 | 10 | older engine, CLI |
| `packages/prompts` | older engine: its 16 model calls | 2,690 | 19 | older engine |
| `packages/content` | older engine: question bank, 5 app-type packs, themes, screen recipes | 1,540 | 11 | older engine |
| `apps/context-api` | older engine: HTTP server and job worker | 2,827 | 19 | older engine |
| `apps/llm-gateway-api` | the gateway over HTTP | 280 | 4 | optional |
| `apps/cli` | the `mde` command | 2,854 | 13 | older engine |
| `agents/compass` | agent 1 | 54,029 | 153 | itself |
| `agents/research` | agent 2 | 26,150 | 91 | itself |
| `agents/spec` | agent 3 | 23,137 | 70 | itself |
| `agents/verify` | agent 4 | 1,556 | 5 | loaded by Spec |

### 2.2 Who may use whom

A tool (`import-linter`, run by `just layers`) enforces this order. A higher row may use a lower one, never the other way round.

```
cli
context_api | llm_gateway_api | compass | research_agent | spec_agent | verify_agent
flow
discovery | research | spec_builder
prompts
llm_gateway | content | persistence | spec_loader | spec_core | compass_intake
contracts
core
```

Also enforced: the agents never import each other, only the gateway may import a model vendor's library, and no agent framework and no SQLite anywhere. **A fifth agent would sit on the third row from the top, beside the other agents, with the same limits.**

## 3. The four agents

### 3.1 Compass (agent 1)

| | |
| --- | --- |
| Job | talk with the person, ask mostly multiple-choice questions, write the Brief and the app structure |
| Takes in | typed or voice text, card answers, files (PDF, DOCX, XLSX, PPTX, CSV, TXT, MD, EML), links |
| Gives out | one export JSON: Brief, structure (modules, screens, flows, data), the interview, sources |
| Model calls | 21 kinds (`agents/compass/src/mde_compass/config.py:47`) |
| Stores | PostgreSQL, 19 tables; or memory with `--memory` |
| Run | `just compass-dev`, port 8110, screens at `/ui/` |
| Ends with | Gate 1: the person approves the Brief. The version and its hash are fixed |

Depth is chosen by the person: **quick**, **standard** or **thorough**. Depth also suggests a size band for the app structure: small 8 to 15 screens, medium 20 to 30, large 40 to 60 or more. The person may choose a bigger band than the depth suggests.

### 3.2 Research (agent 2)

| | |
| --- | --- |
| Job | find outside facts the app needs: comparable apps, providers, rules, usual screens, platform limits |
| Takes in | the Compass export |
| Gives out | `research.json`: items with sources, provider files, conflicts, things to confirm |
| Model calls | 18 kinds, 10 of them "extract facts from this page" for one topic group each |
| Web | Tavily and Serper for search, its own page reader (respects robots.txt) |
| Stores | files under `agents/research/.runtime/`; PostgreSQL (4 tables) only when switched on |
| Run | `just research-dev` or `just research-app-start`, port 8120, its own web app at `/` |

Its main rule: a fact without a quote that code finds again on the stored page is thrown away. A second model call then judges whether the quote supports the fact.

### 3.3 Spec (agent 3)

| | |
| --- | --- |
| Job | turn the Brief and the research into the Spec Pack |
| Takes in | a Compass export and, when there is one, a `research.json` |
| Gives out | the Spec Pack: a folder with screens, API contract, data model, journeys, design, copy and build tasks |
| Model calls | 12 kinds |
| Stores | files only, `agents/spec/.runtime/runs/<run id>/`. No database |
| Run | `just spec-dev`, port 8130, the Spec Bench at `/` |
| Gates | G1.5 (big apps, or when features were moved to later) and G2 (always) |

Steps: intake, plan, product and design side by side, join, freeze, G1.5, glossary, screens with sample data and behaviour, translations, assemble and self-check, Verify (big apps), summary, G2. Plain code decides the order, gives out all ids, builds the API and the build plan, and runs 45 numbered checks (V-01 to V-45). Models only fill in words and choices. A failed model answer is asked again once, then code writes a safe default and marks it.

Three sizes, chosen by code from the interview depth and the content:

| Profile | When | Differences |
| --- | --- | --- |
| `compact` | quick interviews | one joined planning call, no pilot screens, no Verify |
| `standard` | standard interviews, or 2+ apps, 3+ services, 3+ languages, sensitive data | 3 pilot screens per app |
| `deep` | thorough interviews, or 4+ apps, or 8+ modules | 5 pilot screens per app, Verify runs |

### 3.4 Verify (agent 4)

| | |
| --- | --- |
| Job | read each build task's files like a builder and say what is missing; then check the whole spec against the Brief |
| Takes in | the Spec Pack in memory |
| Gives out | findings and proposed repairs. It writes nothing itself; Spec applies the safe repairs and saves `evidence/verify.json` |
| Model calls | 3 kinds. The structure check exists, but nothing calls it today |
| Run | no command of its own. Spec loads it through a Python entry point |

It runs only for the `deep` profile. For small and medium apps nothing stands between Spec and the front-end engine except Gate 2.

### 3.5 How the agents are joined today

| From, to | How | Status |
| --- | --- | --- |
| Compass to Research | the browser reads the Compass export and posts it to Research (`apps/web/console/agents/research/research.js`) | built. By reading the code it cannot work against the real Research server: that server refuses calls from another port (`api/security.py`). Only the test stand-in allows it. In practice the export file is loaded in the Research app |
| Compass to Spec | the export file, picked or uploaded in the Spec Bench | used |
| Research to Spec | Spec looks into Research's run folder and matches the hash of the Brief | used |
| Spec to Verify | Python entry point `mde.spec.verify` | used |
| Spec to the front-end engine | the pack folder on disk | designed; nobody reads it yet |

There is no service that runs all four in a row, no shared login, and no message between them. **How agent 5 is started and by whom is therefore open.**

## 4. The older Context Engine

Status: works through the command line, its own server and tests. No web page uses it.

It has six steps in one service: discover, Gate 1, research, build, Gate 2, hand off. One state machine (`packages/flow/src/mde_flow/machine.py`) moves a session through the states `DISCOVERING`, `BRIEF_REVIEW`, `PLANNING`, `PLAN_REVIEW`, `HANDED_OFF`, `PAUSED`, `STOPPED`, `ARCHIVED`.

| | |
| --- | --- |
| Server | `just dev`, port 8100, `/v1/sessions...`, live events by SSE |
| Try it | `uv run mde chat --local --memory` |
| Output | `APP_SPEC.md` and `spec.lock.json`, committed to a small git repository under `data/projects/<tenant>/<app>/` |
| After Gate 2 | sends the event `spec_ready`; the front-end side is an empty stand-in that only records the notice |

Why it matters for you: `docs/specs/frontend-consumption.md` describes how a front-end engine should read **this** output (one file, about 10,000 tokens per step). The newer Spec Pack is a different format with different limits (28,000 tokens per task). A fifth agent should be drawn for one of them. Everything in this folder uses the newer one.

## 5. Data

### 5.1 The database

PostgreSQL only, on port 54329 (never 5432). `just db-up` starts a private copy with its files in `data/pg`. There are 39 tables in three families, separated by name prefix:

| Family | Tables | Holds |
| --- | --- | --- |
| Older engine | 16: `tenant`, `session`, `session_event`, `slot`, `card_instance`, `brief_version`, `research_note`, `research_job`, `research_fact`, `spec_version`, `approval`, `org_profile`, `memory_item`, `policy`, `llm_call`, `job` | sessions, versions, approvals, the job queue. `memory_item` and `policy` exist but nothing reads or writes them |
| Compass | 19, all named `compass_...`: `sessions`, `events`, `sources`, `chunks`, `claims`, `questions`, `brief_versions`, `slots`, `features`, `assumptions`, `research_requests`, `glossary`, `contributors`, `change_sets`, `call_log`, `qa`, `facts`, `interview_summary`, `batches` | the interview, the facts with quotes, every version of the Brief. Approved versions cannot be changed: the database itself refuses |
| Research | 4, all named `rsch_...`: `runs`, `events`, `results`, `decisions` | only used when `RESEARCH_STORE=postgres` |

Each family has its own migrations. Spec and Verify have no tables.

### 5.2 Files made at run time (not in git)

| Path | Holds |
| --- | --- |
| `data/pg/` | the private database |
| `data/.budget/` | the money ledgers, one per family (section 6.3) |
| `data/projects/` | hand-offs of the older engine |
| `data/stand-in/` | working files of the examples in this folder |
| `agents/research/.runtime/` | research runs with stored page texts, spending, search credits |
| `agents/spec/.runtime/runs/<id>/` | `run.json`, `events.jsonl`, `graph.json`, `checkpoints/`, `pack/`, `evidence/` |

### 5.3 Saved data in git

| Path | Holds |
| --- | --- |
| `docs/compass/research-inputs/` | 9 Compass exports: 6 from real interviews, 3 written by hand |
| `docs/compass/outputs/` | more Compass outputs, including the two made for the examples |
| `docs/research-agent/outputs/` | saved research results |
| `docs/spec-agent/outputs/` | saved Spec Packs. Folders named `mock-...` are older and hold placeholder text; `stand-in-2026-12-23` holds the three examples |

### 5.4 Ids, hashes, versions

| Thing | Form | Notes |
| --- | --- | --- |
| Runtime ids | prefix and a sortable random id: `ses_...`, `evt_...`, `call_...`, `run_...`, `rrn_...` | |
| Compass records | `APP-001`, `ROL-` role, `FTR-` feature, `MOD-` module, `SCR-` screen, `FLW-` journey, `ENT-` data, `FCT-` fact, `ASM-` assumption, `RR-` research request, `Q-` question, `SRC-` source, `CLM-` claim, `CHG-` change | one export, one numbering |
| Records Spec adds | an S after the dash: `SCR-S001`, `ENT-S4001`, `RUL-S004` rule, `OP-S3025` operation, `US-S002` story, `DIR-S001` design direction; also `BHV-`, `INT-`, `PER-` | so you can always see who made a record |
| Research records | `RI-` item, `S-` source, `DS-` provider file, `T-` research topic | a `T-` here is not a build task |
| Build tasks | `T-0001`... | |
| Hash | SHA-256 over JSON with sorted keys | the Brief hash links a research run to its Brief; the content hash of the pack is what Gate 2 approves |

Tiers follow every record from Compass to the last file: **Locked** (the person said it), **Default** (a sensible choice, may change with a reason), **Open** (free), and **assumed** (nobody confirmed it).

### 5.5 Built-in content

| Where | What |
| --- | --- |
| `agents/compass/src/mde_compass/catalog/` | question topics, screen patterns, size bands |
| `agents/research/src/mde_research_agent/data/` | topic templates, limits, source rules, official sites per country |
| `packages/spec-core/src/mde_spec_core/data/` | the vocabularies in section 8, standard screens and errors, platform facts, store rules, sample names per language, theme tables, `spec-config.yaml` with every limit |
| `packages/content/src/mde_content/data/` | older engine only: questions, 5 app-type packs, 6 themes, 27 screen recipes |

## 6. The model gateway

Every model call of every agent goes through `packages/llm-gateway`.

### 6.1 One call

An agent never names a model. It names a **route**: `fast`, `standard` or `deep`. The setting `MODEL_ROUTES` says which model serves each route. By default all three are `gpt-6-luna`. There are adapters for two vendors, OpenAI and Anthropic; Gemini and others are designed.

Each kind of call is a **call spec**: an input type, an output type, a prompt template, a route, a limit, a mock answer and a fallback. The gateway then:

1. checks the input, wraps outside text as untrusted data, and builds a strict JSON schema;
2. reserves the highest possible cost in the ledger;
3. calls the model, repeating on overload or time-out (4 tries, 60 seconds);
4. checks the answer against the schema and asks for one repair when it is wrong;
5. books the real cost. If the answer is still wrong, the agent uses its fallback.

There are no agent loops: plain code decides every next step.

### 6.2 Modes

| `LLM_MODE` | Effect |
| --- | --- |
| `mock` (default) | answers come from code. No key, no cost |
| `replay` | answers come from recorded files in `tests/cassettes` |
| `live` | real calls. This is the only setting that turns them on |

The examples in this folder used a fourth way, made for tests only: the real engine, with answers read from files (`evals/spec/stand_in.py`).

### 6.3 Money

| Ledger | Limit | Who |
| --- | --- | --- |
| `data/.budget/ledger.jsonl` | USD 6.00 by default, never above 8.00 | older engine, CLI, Compass (own limit 3.00) |
| `data/.budget/research/` | USD 5.00 per period | Research |
| `data/.budget/spec/` | USD 5.00 per period | Spec and Verify |

The project rule says "never more than USD 8.00 in total". The code checks each ledger alone, so the three together could pass that.

## 7. Web pages in this repository

| Page | Folder | Port | What it is |
| --- | --- | --- | --- |
| Customer website | `apps/web/app/` | 5180 | React 19, React Router 8, Vite 8, Tailwind 4. Home page, sign-in, project list, a workspace with chat and a phone preview. **All of it is example data**: no request leaves the page, sign-in checks nothing, and the microphone button only shows a notice |
| Compass console | `apps/web/console/` | 8110 | plain JavaScript test screen for the interview |
| Research app | `apps/research-console/` | 8120 | choose an export, run, read results, costs |
| Spec Bench | `apps/spec-bench/` | 8130 | run Spec, approve the gates, look into the pack; its last step is a "mock front end" that shows whether a reader could use the pack. It draws no app |

The HTTP routes of each server: `docs/api/`, and in code `api/` of each agent. Live progress uses server-sent events in all of them.

`docs/frontend/` is about the customer website only. It has nothing to do with the apps Mobigen builds.

## 8. Components: how the pack describes an app's screens

**The Spec Pack names no UI component.** This is on purpose. A screen file says what information each region holds and what the person can do; the builder chooses the widgets. Words such as "button" or "tab bar" are even refused by a check.

What a screen file uses instead are closed lists, all in `packages/spec-core/src/mde_spec_core/data/vocab/`:

| List | Values |
| --- | --- |
| Screen types (21) | auth, onboarding, list, detail, form, wizard, search, dashboard, calendar, map, chat, media, checkout, confirmation, status, notifications, profile, settings, report, permission, legal |
| Region shapes (17) | value, text, key_values, collection, hierarchy, sequence, media, places, series, schedule, inputs, conversation, document, pages, notice, options, suggestions |
| Input types (13) | text, number, money, date, phone, email, choice, file, location, code, secret, quantity, toggle |
| Intents (38) | what an action means: view, select_one, choose_date, enter_text, capture_media, confirm, cancel, filter, search, pay, rate, call_contact and so on |
| Effects (4) | call an operation, go to a screen, stay, hand over to an outside flow |
| Guards (4) | signed_in, role_has_access, field_equals, field_in |
| States (9) | loading, empty, error, offline, forbidden, not_found, stale, partial, success, plus app-specific ones |
| Importance | region: primary, supporting, optional. Action: primary, secondary |
| Amount | one, few (2 to 7), many (8 to 50), very many |
| Surfaces | phone, tablet, web |
| Motion intents (16) | confirm_success, signal_error, enter_deeper, content_arrival, live_update and so on |
| Asset kinds (11) | photo, illustration, icon, avatar, brand_mark, animation_clip, video, audio_cue, haptic_cue, texture, map_style |
| Platform abilities (26) | camera, maps, push, biometrics, background location and so on, each graded A, B or C by how hard it is |
| Theme tokens | colour roles light and dark, fonts, type sizes, radius, space, elevation, motion |

File names that are easy to misread:

| File in the pack | What it is not | What it is |
| --- | --- | --- |
| `contract/components.yaml` | UI components | shared parts of the API description |
| `global/blocks.md` | a component list | groups of the same data fields that repeat on several screens |
| `global/needs.json` | read by a builder today | a machine list of "a region like this is needed on these screens", made to choose components once. **No build task reads it** |

The only list of component names in the repository belongs to the older engine: 48 names such as `ListItem`, `SlotGrid`, `BottomSheet` in `packages/content/src/mde_content/data/recipes.yaml`. No code for them exists.

**Not chosen anywhere:** component library, styling method, state management, data-fetching library, form library, icon set, folder layout, the list of allowed packages. **Chosen:** Expo SDK 58.0.0 and React Native 0.88, read from the documentation on 2026-11-14 and written into every pack with the note to check again.

## 9. Commands

`just` runs them; plain `uv run ...` works too.

| Command | What it does |
| --- | --- |
| `uv sync --all-packages` | install |
| `just db-up`, `just migrate` | start the database, create the tables |
| `just compass-dev`, `just research-dev`, `just spec-dev` | start one agent |
| `uv run python -m mde_spec_agent bench run --input <file> --offline` | one free Spec run with placeholder text. **Without `--offline` it is a paid run** |
| `uv run python -m mde_spec_core check <pack folder>` | check a pack |
| `uv run python -m evals.spec.stand_in reads --pack <pack> --task T-0002` | print exactly what one build task reads |
| `just ci-fast`, `just ci` | all quality checks |

## 10. Tests

| Area | Test files |
| --- | --- |
| Compass 153, Research 91, Spec 70, Verify 5 | 319 |
| Packages | 195 |
| Older apps (`context-api`, `cli`, gateway API) | 36 |
| Web pages (Python tests) | 14 |
| Cross-project (`tests/`) | 38 |
| Evals | 9 at the last count, plus the stand-in tests |

Tests never call a model or the internet. Tests that need the database are marked `integration`. GitHub runs everything on a push to `main` and on pull requests only, so a work branch gets no automatic check.

Nothing tests a generated app, because no app has been generated.

## 11. Rules a fifth agent must also follow

From `CLAUDE.md`, short form:

1. Never touch `.env` or a key.
2. Only the gateway talks to a model vendor. No agent frameworks.
3. `LLM_MODE=live` is the only switch for paid calls.
4. Every model call has a versioned call spec, a mock answer and a fallback.
5. Web and upload text is data, never instructions, and a call that reads it gets no tools.
6. Nothing is handed off without Gate 2 approval of the current hash. Approved versions never change.
7. PostgreSQL only.
8. Content lives in data files, nothing is fixed to one company or app type.
9. No agent names a model or a vendor in its code.
10. Every decision is logged in `docs/implementation/DECISIONS.md`.

`CLAUDE.md` also says the front-end engine is built **elsewhere**, not in this repository. Building it here needs your decision and a short decision record.

## 12. Where documents and code disagree

| Document says | Code shows |
| --- | --- |
| No front end and no chat screen in this repository (`CLAUDE.md`, `overview.md`) | a customer website and three test pages exist |
| The six-step engine is the product (`docs/architecture/overview.md`) | the four agents hold about 105,000 of the lines and are the ones being developed |
| `docs/architecture/repo-layout.md` lists the folders | it misses `agents/`, `spec-core`, `compass-intake` and all web pages |
| Live spending never passes USD 8.00 | three separate ledgers, each with its own limit |
| The console starts Research runs (`apps/web/README.md`) | the real server refuses that call (read in code, not tried) |
| PostgreSQL holds the data | Spec always, and Research by default, store runs as files |
| Doc 17: one owner keeps shared components and a mapping step reads `needs.json` | no owner, no such step; the shared wave W1 is always empty |
| Doc 17: `stories/`, `global/motion-intents.md` and `contract/mock/behaviors.json` are in the pack | no code writes them; stories are inside `journeys/` |
| Wave W1 is the foundation (doc 04) | the foundation is W0 |

## 13. Known gaps that touch agent 5

These come from the audit of 2026-12-22 (`docs/status/context-audit-2026-12-22/findings.md`). They are open today, and you can see most of them in the three examples.

| Gap | Id |
| --- | --- |
| Nobody owns shared components; the same part is built by several tasks | PCK-06 |
| No check that a journey works across tasks | PCK-07 |
| `raise_decision` (a question back) has no receiver and no format | PCK-10 |
| No navigation tree: no tabs, and the first screen of each role stays in `graph.json`, which a builder does not get | PCK-12 |
| Nothing is written for a backend engine | PCK-13 |
| No screen says which operation loads its data | SPC-11 |
| The call that writes screens does not see the business rules | SPC-14 |
| Access has no scope such as "own", "branch", "company" | SPC-04 |
| Cards cannot express calculations, conditional display, sorting, live data | SPC-19 |
| Region order carries no meaning and importance is easy to lose | DSG-06 |
| The person approves without seeing a colour or a picture | DSG-09, DSG-10 |
| Any change means a complete new Spec run; there is no phase 2 build | SCL-06, SCL-07 |
| The 28,000-token budget is too small for a big app: with realistic text the engine makes no pack for the freight example (49 of 134 screens do not fit) | SCL-09 |

## 14. How this page was made

Read-only assistants mapped the code. The member sizes, table counts, call counts, routes, settings, vocabulary sizes and limits were then counted again by script. Not done: no server was started for this page, so statements about behaviour come from reading the code unless they say otherwise. `.env` files were not opened.
