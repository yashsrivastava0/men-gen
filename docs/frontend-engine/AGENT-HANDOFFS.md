# What each agent gives to the next

This page follows the files from the person's idea to the fifth agent, the front-end engine. For every agent it says what comes in, what it does, which file goes out, what is in that file, and what the next agent does **not** receive. The last part is only about agent 5: every file it gets and how to read them.

The numbers come from the three example apps in [examples/](README.md). All of it describes the code as it is on 2026-12-23. The front-end engine itself is not designed here.

## 1. The chain on one page

| # | Agent | Reads | Writes | Who uses it next |
| --- | --- | --- | --- | --- |
| 1 | **Compass** | the person's words, answers, files, links | one **Compass export** (`<name>.json`) | Research, Spec |
| | *Gate 1* | | *the person approves the Brief; version and hash are fixed* | |
| 2 | **Research** | the Compass export | **`research.json`** (plus `report.md` for people) | Spec |
| 3 | **Spec** | the Compass export and `research.json` | the **Spec Pack** (a folder), `graph.json`, `evidence/` | Verify, agent 5 |
| | *Gate 1.5* | | *only for big apps, or when features were moved to later: what goes in the first release* | |
| 4 | **Verify** | the Spec Pack | findings and repairs; Spec applies them and writes `evidence/verify.json` | Spec |
| | *Gate 2* | | *the person approves the spec by its content hash* | |
| 5 | **Front-end engine** (not built) | the **Spec Pack** only | the Expo / React Native app | backend and QA engines (later) |

Two rules hold for the whole chain:

- **Each agent only sees the file before it, never the conversation.** What is not in the file is lost.
- **Agent 5 never reads the Compass export or `research.json`.** Everything it may know has to be in the pack.

```
person ──► Compass ──► export.json ──┬──► Research ──► research.json ──┐
                                     └──────────────────────────────► Spec ──► Spec Pack ──► agent 5
                                                                       ▲│
                                                                       │▼
                                                                      Verify (big apps only)
```

## 2. One fact, followed through every agent

The yoga studio owner typed one sentence. This is what became of it, copied from the real files.

| Step | File | What it says |
| --- | --- | --- |
| The person | the interview, question `Q-004` | "A member can cancel up to 4 hours before the class and the credit goes back to their pack." |
| Compass | `brief.domain_facts`, `FCT-018` | the same sentence, `type: rule`, `tier: Locked`, `confidence: 0.99`, with the quote, and `refs: FTR-002, FTR-003` |
| Compass | `brief.screens`, `SCR-005` | "Members view and manage their own class bookings, including eligible cancellations." |
| Research | `items`, `RI-043` | "A late cancel does not get its credit back and the late-cancel fee is charged automatically..." (one source, marked `needs-confirm`) |
| Spec, rule | `global/rules.md`, `RUL-S004` | the sentence again, with the value taken out: `(4 hours)` |
| Spec, data | `data-model/MOD-002-1.md`, `ENT-002 Booking` | a new field: `credit_returned (toggle, derived: RUL-S004)` |
| Spec, API | `contract/resources/ent-002-2.yaml`, `OP-S3026` | `POST /bookings/{id}/cancel` answers with `status` and `credit_returned` |
| Spec, story | `journeys/MOD-002-1.md`, `US-S3005` | "GIVEN a booked class starts more than 4 hours from now WHEN the member cancels the booking THEN the booking becomes cancelled and the credit goes back to the member's pack", and the opposite case |
| Spec, behaviour | `global/behaviors.md` | cancelling is never queued offline, "because places, the 4-hour cancellation limit and charges depend on the moment" |
| Spec, screen | `screens/SCR-005.md` | the action `cancel_booking` calls `OP-S3026` |
| Agent 5 | task `T-0003` | reads all of these files together: 24,856 tokens |

The chain works well up to the last step. There it breaks: both screens with the cancel button (`SCR-004`, `SCR-005`) list "how long before class start a cancellation still returns the credit" as a point that nobody has decided. The engine is told that it does not know what the owner said on the first day (SPC-30, found 2026-12-24; which other facts share this fate: [the test](../status/context-audit-2026-12-22/duties-test-2026-12-24.md), section 4). Section 7 shows the other gaps.

## 3. Agent 1: Compass

**Job.** Find out what the person wants and write it down without inventing anything.

**What it does.** Reads the message and the files; plans questions and asks them as cards; writes the Brief from the collected facts; drafts the app structure; prepares a list of questions for Research; tests the Brief with three short "could the next agent work with this?" checks; then Gate 1.

**The file.** One JSON, `format: 2`. The yoga file is 478 KB, the freight file 4.3 MB.

| Key | What it holds | Used by |
| --- | --- | --- |
| `brief` | the source of truth: `idea, context, audience, apps, roles, scope, modules, screens, flows, entities, experience, access, integrations, data, constraints, glossary, domain_facts, assumptions, open_questions, research_requests, declined, readiness, _hash` and more | Research, Spec |
| `structure` | the same apps, modules, screens and roles sorted: size band, slices, who may do what, navigation, problems | Spec |
| `consumer_views` | four short versions of the Brief, one made for each reader | Research reads its own view |
| `interview` | every question and answer, facts, summary | proof of quotes |
| `sources` | documents and what was read from them | proof |
| `export` | version, hash, approved version, reading guide | everybody |
| `session, brief_versions, change_sets, contributors, spend` | history and cost | nobody later |

**A record.** Every record says where it comes from and how sure it is.

```json
{"id": "SCR-005", "name": "My Bookings",
 "purpose": "Members view and manage their own class bookings, including eligible cancellations.",
 "module": "MOD-002", "apps": ["APP-001"], "roles": ["ROL-002"], "serves": ["FTR-002"],
 "entities": [{"entity": "ENT-002", "use": "view"}], "pattern": "list",
 "tier": "Default", "status": "confirmed", "confidence": 0.5,
 "provenance": [{"type": "model_knowledge", "ref": "structure:draft", "quote": ""}]}
```

**What it does not say.** No routes, no parts of a screen, no states, no copy, no API. That is Spec's work.

**What Spec leaves behind.** The four consumer views, the history, the rough permissions of roles, the text of open questions, visual references, and the whole `constraints` section (audit findings CMP-06 to CMP-11).

## 4. Agent 2: Research

**Job.** Add what the person cannot know: how similar apps work, what a payment provider supports, what the law asks, what the platforms allow.

**What it does.** Makes a plan of topics from the Brief, searches, reads pages, takes out facts with an exact quote, checks by code that the quote is on the page, lets a second call judge the fact, looks for gaps, does another round, and writes the result.

**The file.** `research.json`, schema 5. Yoga 632 KB, freight 2.6 MB.

| Key | What it holds |
| --- | --- |
| `items` | the facts. Each has `kind` (18 kinds, such as `workflow`, `rule`, `provider_fact`, `screen_pattern`), `claim`, `evidence` (official, corroborated, single source, unverified), `applies_to` (features, roles, journeys, data, services), sources with quotes, `flags` |
| `dossiers` | one file per provider: countries, prices, SDK, limits |
| `platform_constraints` | what iOS and Android allow |
| `compliance_register` | rules per country |
| `norms` | what most comparable apps do |
| `lane_decisions` | short answers for product, design, screens, and so on, or an honest "not found" |
| `confirm`, `conflicts`, `gaps` | what a person must check |
| `slices` | which facts belong to which reader |
| `by_feature`, `by_role`, ... | indexes |

**A record.**

```json
{"id": "RI-043", "job": "flows", "kind": "workflow",
 "claim": "A late cancel does not get its credit back and the late-cancel fee is charged automatically; no-show fees are charged when staff mark the no-show.",
 "evidence": "single_source",
 "applies_to": [{"kind": "FTR", "id": "FTR-001", "relation": "refines"}],
 "flags": ["checker_same_vendor", "needs-confirm", "single-source"]}
```

**Worth knowing for your design.**

- **Very little of it reaches agent 5.** The yoga research has 209 items; the finished yoga spec cites 3 of them. Most of the influence is indirect, through what the models read while writing.
- **A research item never points at a screen.** It points at a feature, role, journey, data record or service.
- **There is no design research.** No run found visual conventions; the design answers say "not found" almost every time.
- Provider and platform facts are the most useful part for a coder, and today only a short version reaches the pack (finding RES-09).

## 5. Agent 3: Spec

**Job.** Turn both files into a complete, checked description that several builders can work from at the same time.

| Step | Who writes | Result |
| --- | --- | --- |
| Intake | code | one clean input; filler records are marked; the size profile is chosen |
| Plan | model, checked by code | features in or later, modules, first ideas |
| Product and Design | models, side by side | data, rules, operations, stories, journeys, services; one design direction |
| Join and freeze | code | all ids, routes, navigation, API, permissions, theme. From here the ids never change |
| Gate 1.5 | the person | what is in this release |
| Glossary, screens, sample data, behaviour | models, side by side | one card per screen, with the frozen ids only |
| Translations | model | every text in every extra language |
| Assemble | code | the files, the build plan, 45 checks |
| Verify | agent 4 | only for big apps |
| Gate 2 | the person | approval of the content hash |

**Who writes what** matters when you judge the text: ids, routes, navigation, sign-in and settings screens, the API, schemas, permissions, theme values, build tasks and hashes are **always code**. Purposes, wording of regions and actions, stories, rules, journeys, sample values, copy and the design direction come **from a model**.

**The output folder.**

```
<run id>/
  pack/                     what agent 5 gets (section 6)
  evidence/self-check.json  what the 45 checks found
  evidence/verify.json      only when Verify ran
  evidence/g2-summary.json  what the person saw at Gate 2
  graph.json                the full source: every record and every link
  run.json                  steps, gates, flags
```

## 5b. Agent 4: Verify

**Job.** Read the pack with fresh eyes. For every pilot and screen task it opens exactly the files on the task card, nothing else, and answers four things: what it would build, which questions stop it, what it had to assume, and which acceptance lines it can meet. A last call compares the whole spec with the Brief.

**Hands over.** A list of findings, and repairs where code can apply them safely (3 rounds at most). It writes no file itself.

**When.** Only for the `deep` profile. The small and medium examples were checked by the engine's own checks only.

**In the freight example** 5 of the 80 readers and the critic were answered by subagents; every one of the 5 found questions that stop the work (2 to 8 each). The other 75 are the mock reader, which finds nothing.

**Good to know.** This reader is the closest thing to a rehearsal of agent 5 that exists. Its answer shape (outline, blocking questions, assumptions, acceptance coverage) could be reused as agent 5's own planning step.

## 6. What agent 5 receives

### 6.1 The start

1. Gate 2 is approved for a content hash. The pack's `MANIFEST.json` carries the same hash.
2. Agent 5 opens `build/build-plan.json`. This is the list of tasks.
3. For each task it opens the files on the task card, and nothing else.

How agent 5 gets the signal is open. The older engine sends an event, `spec_ready`; the newer Spec agent only marks the run as approved.

### 6.2 Every file in the pack

"Tokens" are characters divided by 3, the measure the engine uses.

**Read by every task: the prefix** (`prefix.bundle.md`, all five joined, 10,000 tokens at most)

| File | What it says |
| --- | --- |
| `AGENTS.md` | how to work with this pack: look is yours, facts are not; never guess access, money or status |
| `INDEX.md` | the map of apps and modules |
| `global/glossary.md` | names, statuses, verbs, the voice |
| `global/design-direction.md` | the one direction: mood, audience, feelings, what to avoid, density, shape, type, seed colour |
| `global/rules.md` | every business rule; `[confirm]` means a person must still check it |

**Read by screen tasks, when the task card lists them**

| File | What it says |
| --- | --- |
| `screens/<id>.md` | one screen: purpose, route, regions, actions, inputs, states, copy keys, acceptance. Below `## closure`: the data fields, operations, access and texts it uses, repeated so the file stands alone |
| `screens/<id>.detail.md` | long text moved out of a card that was too big |
| `screens/<id>.could.md` | nice extras, for the polish pass only |
| `modules/<MOD>/module.md` | what the module is for, its screens and data |
| `data-model/<MOD>-<n>.md` | data records: fields, statuses, allowed status moves, access |
| `journeys/<MOD>-<n>.md` | user stories with acceptance lines, and journeys with feelings, pains and what happens when things go wrong |
| `global/personas.md` | who the users are |
| `contract/resources/*.yaml` | the API operations for one data record, with errors and what to do after each |

**Read by foundation tasks**

| File | What it says |
| --- | --- |
| `apps/<APP>/app.md` | phone or web, roles, number of screens |
| `global/tokens.dtcg.json` | the theme: colours light and dark, fonts, sizes, spacing, radius, elevation, motion |
| `global/platform.md` | Expo SDK 58.0.0, React Native 0.88, what each phone feature needs, store rules |
| `global/routes.json` | every route with its parameters |
| `global/navigation.md` | which screen leads to which, as a flat list |
| `global/roles-and-access.md` | who may see and do what |
| `global/behaviors.md` | how the whole app behaves: offline, errors, session, notifications |
| `global/integrations.md` | outside services, what happens when they fail |
| `global/assets.json` | pictures and icons that are needed, described in words |
| `contract/components.yaml` | shared parts of the API (not UI components) |

**On no task card: for machines and for the orchestrator**

| File | Use |
| --- | --- |
| `build/build-plan.json`, `index.json`, `MANIFEST.json` | the tasks; the map; hashes and limits |
| `contract/openapi.yaml`, `contract/schemas/*.json` | generate the typed client and a mock server. Each schema holds up to 3 sample records |
| `contract/auth-matrix.json`, `contract/events.json` | permissions and events as data |
| `global/copy/<language>.json` | every text, by key |
| `global/needs.json` | the kinds of components needed, and where |
| `global/blocks.md` | groups of fields that repeat on several screens |
| `global/scope-ledger.json` | what is in, what waits, and why |

### 6.3 The task card

```json
{"id": "T-0003", "wave": "W3", "app": "APP-001", "module": "MOD-002",
 "title": "Screens SCR-003, SCR-004, SCR-005",
 "depends_on": ["T-0001"],
 "owns": ["app/APP-001/screens/SCR-003", "app/APP-001/screens/SCR-004", "app/APP-001/screens/SCR-005"],
 "reads": {"prefix": "prefix.bundle.md",
           "module": "modules/MOD-002/module.md",
           "global": ["contract/resources/ent-001-1.yaml", "contract/resources/ent-001-2.yaml",
                      "contract/resources/ent-002-1.yaml", "contract/resources/ent-002-2.yaml",
                      "data-model/MOD-002-1.md", "data-model/MOD-004-1.md",
                      "global/personas.md", "journeys/MOD-002-1.md"],
           "screens": ["screens/SCR-003.md", "screens/SCR-004.md", "screens/SCR-005.md"],
           "on_demand": ["screens/SCR-003.could.md"]},
 "read_tokens": {"prefix": 2853, "shards": 11957, "module": 74, "slices": 5972, "front_end": 4000,
                 "total": 24856, "budget": 28000},
 "checks": ["tsc", "lint", "render-all-states", "a11y-labels", "token-lint"],
 "complexity": "M", "capability_class": "standard", "escalate_after": 2, "parallelism_hint": 4}
```

| Field | Meaning |
| --- | --- |
| `owns` | the only folders this task may write. No two tasks share one. These are not Expo Router paths; the mapping is yours to define |
| `depends_on` | tasks that must be finished first |
| `reads` | everything the worker opens. You can print the exact text: `uv run python -m evals.spec.stand_in reads --pack <pack> --task T-0003` |
| `read_tokens` | the size of that reading. `front_end: 4000` is room kept for your own instructions |
| `checks` | names only. Agent 5 has to supply the tools |
| `escalate_after` | after two failed checks, use a stronger model or ask |

Saved full readings for three tasks per app: [`examples/task-inputs/`](examples/task-inputs/).

### 6.4 The waves

| Wave | What it holds today |
| --- | --- |
| W0 | the foundation of each app: theme, routes, types, API client. Split when it is too big for one reading |
| W1 | **empty**. It was meant for shared components |
| W2 | pilot screens, one per task: 0 for compact, 3 per app for standard, 5 per app for deep |
| W3 | all other screens, grouped by app and module until the reading is full |
| W4, W5 | **empty** |
| W6, W7 | one line of text each: polish, self-check |

Pilots wait for all foundations. W3 waits for all pilots of **all** apps.

### 6.5 How big it gets

| | Small: yoga | Medium: home services | Enterprise: freight |
| --- | --- | --- | --- |
| Profile | compact | standard | deep |
| Apps | 1 | 3 (all phone) | 6 (2 phone, 4 web) |
| Screens | 16 | 58 (built 76 times, see 7) | 134 (built 226 times, see 7) |
| Data records | 6 | 17 | 30 |
| API operations | 30 | 102 | 153 |
| Files in the pack | 81 | 212 | 423 |
| Tokens in the pack | 80,591 | 335,035 | 694,068 |
| Tasks W0 / W2 / W3 | 1 / 0 / 4 | 3 / 9 / 24 | 6 / 29 / 51 |
| Biggest task reading | 24,856 | **32,727** (limit raised to 33,000) | **41,895** (limit raised to 42,000) |
| Prefix | 2,853 | 6,373 | 8,578 |
| Compass export | 478 KB | 979 KB | 4.3 MB |
| Research file | 632 KB | 509 KB | 2.6 MB |

## 7. What is missing or weak today

These are facts about today's pack, so that you can decide who fixes each: Spec, a new step, or agent 5. The ids are from the [audit](../status/context-audit-2026-12-22/findings.md).

**Nobody is responsible yet**

| Gap | What you will see |
| --- | --- |
| Shared components (PCK-06) | the same card or row is built again in every task. W1 is empty and `needs.json` is on no task card |
| Merging and journeys across tasks (PCK-07) | every task can pass while the whole journey fails |
| Screens used by several apps | the plan gives such a screen to every app that has it. In freight 42 screens are shared, so 134 screens are built 226 times; in home services 9 are shared, 58 become 76. Nothing says whether that is wanted |
| What a finished task hands on | later tasks wait for the foundation and the pilots, but no card says what those export (names, folders, client, theme) |
| The critic's findings | Verify found 11 blocking problems in freight, for example that no staff screen can answer a quote. They are in `evidence/verify.json`; the Gate 2 summary gives only their number, the pack does not mention them |
| Questions back (PCK-10) | the pack says "raise a decision", but there is no format and nobody receives it |
| Changes later (SCL-06, SCL-07) | any change is a full new Spec run; there is no plan for a second release |
| Backend (PCK-13) | the contract exists, but no task and no rules for a backend engine |

**The information is not in the pack, or not reliable**

| Gap | What you will see |
| --- | --- |
| Navigation (PCK-12) | a flat list of links. No tabs, no groups. The engine does choose a first screen per role (`home_screen` in `graph.json`), but writes it into no pack file |
| Data loading (SPC-11) | a screen shows fields, but does not say which operation loads them |
| Status moves (SPC-05) | some are wrong. In the yoga pack a booking may go `attended -> no_show`, and `booked -> cancelled` is missing, although the screen has a cancel button |
| Access (SPC-04) | "view" does not say own, branch or all |
| Logic (SPC-19) | no place for calculations, "show only when", sorting, live updates |
| Rules on screens (SPC-14) | the call that writes screens does not see the rules; the builder does, through the prefix |
| Look (DSG-05 to DSG-10) | one written direction and a theme, but no picture, no layout, no component choice, and the person approves Gate 2 without seeing it |
| Sample data (SPC-13) | the audit found no valid sample record in the older packs |
| Token budget (SCL-09) | **28,000 is too small already for a medium app.** With realistic text 10 of 58 home-services screens and 49 of 134 freight screens do not fit; the biggest need 32,727 and 41,895. Spec then makes no pack at all (`TASK_OVER_BUDGET`). Pilot tasks are not checked against the limit. The API files are the reason: a task gets the whole file of a data record, and in the reading test about two thirds of it were operations its screens never call |
| Wiring | the most frequent stop in all three reading tests: a field that no listed operation returns, an input its operation does not accept, a route parameter nobody supplies. One cause is measurable: a task gets the API file of a record only if a button calls it, not if the screen just shows it. Missing in 0 of 12, 19 of 68 and 19 of 202 cases (small, medium, enterprise) |
| Operations labelled for the wrong app | 11 of 74 calls in the medium pack: every step on the professional's job page is labelled for the customer app |
| Two spellings of one address | `GET /id_papers`, but `POST /id-papers/{id}/accept`: code writes one form, the model the other. 1, 5 and 8 records (small, medium, enterprise) |
| Screens added from Research | the check V-36 asks for ids the model never gets, so the written text of the whole group is replaced by template text. In the medium pack this hit four screens, one of them the customer's start screen |
| Ways into a screen | 4, 14 and 19 screens have no button that leads to them (small, medium, enterprise) |
| Names in journeys (V-05) | a journey names buttons the screens do not have: 2 times in yoga, 9 in home services, 19 in freight. The two model calls do not see each other's names |
| Sign-in and texts | the sign-in, settings and upload operations (`contract/resources/standard*.yaml`) and the texts (`global/copy/*.json`) are on no task card |

## 8. Decisions that are yours before you draw agent 5

The repository's documents contradict each other on these points. The first five change the most.

| # | Question | What the documents say today |
| --- | --- | --- |
| 1 | Where does agent 5 live? | `CLAUDE.md`: outside this repository |
| 2 | Which input does it read? | the Spec Pack (new) or the one file `APP_SPEC.md` (`docs/specs/frontend-consumption.md`, old) |
| 3 | What is one unit of work? | one screen (old), 2 to 3 screens (doc 18), up to 12 in practice |
| 4 | Who chooses the look, and when does the person see it? | the person picks one of three (doc 17), or code picks one (today) |
| 5 | Which Expo version? | 58 is in the pack; 59 is in beta since 16 December and expected in January |
| 6 | Component library, styling, state, icons | nothing is chosen |
| 7 | Who owns shared components? | "one owner" (doc 17), "built in every app" (decision D-228), nobody (code) |
| 8 | How much may one task read? | 28,000 tokens (doc 15), which the medium and the big app break; doc 16 allows more for a reader with a larger window |
| 9 | Do web portals count? | phones only (old profile), but large apps have web apps in the pack |
| 10 | May it look things up online? | never (doc 13), or with documentation tools (doc 18) |
| 11 | Who answers its questions? | nobody yet; it must not talk to the person (old), yet a preview gate G3 is planned |
| 12 | How do pilots work? | required (audit), or may be skipped (doc 17) |
| 13 | Own coding loop or an existing coding agent? | open, "decide by comparison" |

Where each statement comes from: `docs/architecture-v3/` (documents 00 to 19), `docs/specs/frontend-consumption.md`, and the audit folder `docs/status/context-audit-2026-12-22/`. That folder also holds the outside research on how code generators use context (`external.md`), so it does not need to be done again.
