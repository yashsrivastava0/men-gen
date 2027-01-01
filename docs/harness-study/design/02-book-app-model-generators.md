# 2. The book, the app model and the generators

Names and fixed decisions: [00-decisions.md](00-decisions.md). The whole system: [01-system-overview.md](01-system-overview.md). **A proposal; nothing is built.** "Sample" means the Box by Box book ([START.md](../../spec-agent/outputs/stand-in-2026-12-25/run_01MAPJBN8DD3ME1P9J6J4DM8ZH/book/START.md)), 20 screens, a stand-in. Its counts were measured on 2026-12-27.

Everything here is plain code. The only model calls are the small readiness calls of phase 0.

```mermaid
flowchart LR
  IN["book, Verify report, user and owner inputs"] --> P0["phase 0: read and check"]
  P0 -->|blocked| REP[report]
  P0 --> M[("shared/model/")]
  M --> GEN[generators]
  GEN --> F["generated files + seeds"]
  GEN --> S["screen sheets, shared-block text, checklist"]
  F --> P1["phase 1: skeleton, built and started"]
```

## 2.1 What comes in

| Input | Holds | Read by | Needed |
| --- | --- | --- | --- |
| `book/records.json` | everything exact | the reader (2.3) only | yes |
| `book/works/`, `words/`, `tests.md`, `looks/` | the same, printed; layout drawings (`.svg`) | people; workers may `grep` them | copied, not parsed |
| `book/START.md` | how to read the book; the names every screen gets | the runtime's author; check B22 | yes |
| `book/build/plan.json`, `portions/` | agent 3's own build plan | nobody: ignored | no |
| the hash of the book as printed after the yes (`package_hash` in the run's `run.json`, or the web layer) | what the files must still be | check B3 | yes |
| Verify's report `verify.json` (findings with class A, B or C and severity `blocker`, `warning`, `info`) | a second opinion on the book | check B21; then kept in `spec/` | no: Verify does not read books today |
| reference pictures and short recordings | what "good" means to the owner | art director, reviewer | no: a default set ships with the harness, and the owner's replace it |
| `taste.md`: "always" and "never" in plain words | the owner's taste | art director, reviewer, skills | no: default taste rules ship too |
| the owner's ready assets (Lottie, sounds, icons, illustrations), links to component libraries | ready pieces | the asset catalogue (2.8) | no |
| later: logo, photos, files, real content (menu, prices) | the user's own material | data worker, art director | no |
| answers: country, currency | what the book does not say | the app model | asked once, at phase 0 |
| answer: the look | the user's yes or change at the example screens | the app model | at phase 3 |

Keys (for example Pexels) are never inputs. They stay in the harness process.

**Intake copies every file into `builds/<app>/inputs/` and records it:**

```json
{"id": "ast_01", "file": "assets/lottie/tick.json", "kind": "lottie", "title": "tick that draws itself",
 "source": "owner", "licence": "LottieFiles public", "may_ship": "yes", "sha256": "…"}
```

Rules:

1. `may_ship` answers the question of [requirements 19](../requirements/OWNER-REQUIREMENTS.md): may it be inside apps made for other people? Only `yes` can reach an app. `unknown` counts as `no` and is listed.
2. Reference pictures and recordings are never shipped. They only guide.
3. All fonts and assets are fetched at intake. Nothing is installed or fetched by a build step.
4. The user's own picture or text comes before any stock picture ([requirements 3](../requirements/OWNER-REQUIREMENTS.md)).
5. The book folder is refused if it has a link, a path that leaves the folder, or a file over a size cap (`intake.file_max`, to be measured).
6. Text inside pictures, third-party assets and the book is data. It never gives an order to a worker. `taste.md` and the user's words are the only free text here that directs.
7. Workers that need it can read `inputs/`. Verify's report goes into `spec/`, beside the book.

**Who wins when inputs disagree** (lines 1 and 2 are fixed by [00-decisions.md](00-decisions.md); the rest is a proposal):

1. a change the user asked for;
2. the book's fixed half (`works/`: screens, data, calls, rules, words);
3. a look the user picked (`meta.look_chosen_by = "user"`);
4. the owner's taste rules and licences (look only);
5. the book's recommended look: an offer (`START.md` calls `looks/` free);
6. the art director, then any worker.

## 2.2 What `records.json` really holds

One object: `schema: "spec.book.v1"`, `meta`, and 33 other keys. Sample counts:

| Keys (count) | What | Into the app model? |
| --- | --- | --- |
| `meta` (10 fields) | name, language, languages, size, `only`, label, chosen_look, look_chosen_by | yes |
| `people` (1), `things` (8), `routes` (20), `shared` (10), `operations` (46), `rules` (99, 41 with an example) | roles, data, navigation, shared state, server calls, rules | yes |
| `works` (20) | per screen: 260 parts, 25 inputs, 88 buttons, 106 failures, 219 moments, 64 modes, 392 test lines | yes, whole |
| `paths` (14) | the book's journeys: steps, 190 branches, 29 done-when lines | yes, as `journeys` |
| `words` (880), `everywhere` (8), `phone` (9), `messages` (15), `app` (29) | texts, behaviour everywhere, phone abilities, messages, app facts | yes |
| `components` (30), `screen_looks` (20), `looks` (3), `patterns` (20), `character` | kit list, layouts, looks | the chosen look and its patterns; every layout, the recommended one marked |
| `pretend` (42 rows), `recipes` (8) | demo data: typical, full, broken; how to grow and empty | yes |
| `briefs` (20) | per screen: kind, family, rules | a few fields |
| `flags` (13), `open_points` (4), `offers` (8), `page`, `research` (0) | holes, open questions, extras not taken | report only |
| `lines` (1040), `decisions` (144), `not_needed` (320), `refused` (12), `names` (409), `name_requests` (15), `ideas` (6) | where things came from, what was left out | no |

Facts the reader must know:

- A screen ID is shared by `routes`, `works`, `briefs` and `screen_looks`. That is one screen, not a duplicate.
- `lines` reuses the IDs of the records they produced. Its IDs are a separate set.
- The 698 part, input, button, failure and moment IDs are all unique.
- Many links are by **name**, not ID: a button names its call (`markTaskDone`), a value names its source (`listTasks.tasks.title`), a layout names its component (`TaskRow`).
- Most records carry `origin, mark, from_lines, reason, stand_in`.

## 2.3 The reader

One module, `src/intake/book-reader.ts`: `readBook(dir)` gives a `Book` or a `BookShapeError`.

1. Nothing else reads `records.json`. A lint rule enforces it.
2. `schema` must be in a known list (today `spec.book.v1`).
3. Every object is strict (Zod `strictObject`). An unknown key, a missing key, a wrong type or an unknown choice value is an error. No defaults are filled in.
4. The shape mirrors agent 3's own model ([book.py](../../../packages/spec-core/src/mde_spec_core/book/book.py), which already refuses extra keys). A test loads both sample books on every harness change.
5. An error names the place, what was expected, what was found and how many records have it. Example: `works[5].actions[0].works_when: expected list, got string (88 places)`.
6. It returns a frozen, typed object with indexes by ID and by name.
7. Texts keep their bytes. Keys are compared after Unicode NFC.

**Ask agent 3** to publish `Book.model_json_schema()` with a version number, and generate the Zod shapes from it. Today the schema string can stay the same while the shape changes, and only rule 3 catches it ([requirements 22](../requirements/OWNER-REQUIREMENTS.md), problem 2).

## 2.4 Phase 0: the checks

Each check ends **pass, fail or did-not-run**. Levels: **block** stops the build, **warn** is listed and the build goes on, **info** is only listed. A block check that ends `did-not-run` blocks. `block` is for a book or a machine that cannot build at all; a smaller gap in the book is listed and never blocks a screen.

### The book

| ID | Check | Level | Sample |
| --- | --- | --- | --- |
| B1 | folder readable, shape passes the reader | block | pass |
| B2 | label `MOCK` or `STAND-IN` | warn, shown on the preview | warn |
| B3 | hash of all book files equals `package_hash` (the print made after the look was chosen; `approved_hash` is the print before it) | block | **fail**, see below |
| B4 | the book is whole: `meta.only` empty, and every route has works, brief and a layout | block | pass (the other sample: 7 of 30 written) |
| B5 | screens ≤ `intake.screens_max` (default 60) | block | pass |
| B6 | IDs unique inside each set, none empty | block | pass |
| B7 | every jump lands: buttons, other ways, failures, moments, messages, journey steps | block | pass (163 screen jumps) |
| B8 | a button's jump hands over every required route value | block | pass |
| B9 | the same for jumps from failures and messages | warn | known gap, 2.12 |
| B10 | every call a button names exists; required inputs are sent; no unknown input; path values are inputs | block | pass |
| B11 | every error code of a call has a failure on the button, or is in "behaviour everywhere" | warn | 2: `SCR-005.join` `not_allowed`; `SCR-015.add_second` `child_name_exists` |
| B12 | every source and `comes_from` resolves: call output, shared field, typed input, route value, `fixed`, `phone` | block | pass |
| B13 | word keys unique; every part with `says` and every button with a label has a word; every language complete | block | pass |
| B14 | a word with no owner; a `{placeholder}` with no source of that name | warn | 10 of 133 placeholders ([our-input.md](../analysis/research/our-input.md)) |
| B15 | layout component names and part IDs exist | block | pass |
| B16 | parts, inputs and buttons that no layout zone places | warn | many (274 of 813 counting zones only) |
| B17 | orphans: a screen with no way in; a call no screen uses; a thing, rule, component or shared value used nowhere | screen: warn; rest: info | pass for screens |
| B18 | route paths unique; names are safe code identifiers, unique ignoring case (a Mac disk ignores case) | block | pass |
| B19 | demo rows of `typical` and `full` fit their types and point to real rows (`broken` may break) | warn | not run |
| B20 | each rule formula gives its stated result | warn, no test for a wrong one | 24 formulas, not run |
| B21 | Verify's report: a `blocker` blocks, class C becomes a question, the rest is listed; no report. The report is copied into `spec/` | block or warn | warn: not verified |
| B22 | the names in `START.md` ("the foundation gives every screen these") all exist in the runtime | block | |
| B23 | every phone ability, way to sign in, message channel and file kind is in the runtime's `capabilities.json` ([chapter 3](03-runtime-server-backend.md)); each `expo_part` is in the template. A missing one goes to the operator. (`React Native Share` is part of React Native, so a mapping table) | block | |
| B24 | chosen look: fonts available with a usable licence; contrast of colour pairs; ≤ 5 bottom entries if native tabs | warn | |
| B25 | a right-to-left language: styles use start and end, but it is not tested | warn | pass |
| B26 | holes: `flags`, `still_open`, open points with no answer, stand-ins, guesses | warn or info | 13 flags (5 are failures with no words), 4 open items on screens, 4 open points |
| model | the app model made from the book passes the model's own check, the one phase 1 stops on (a screen mode, a call input or output, a shared field and so on that does not exist). One line for each fault. Compose hands the check to intake, which may not import it | block | |

**B3 in detail.** The hash is SHA-256 over canonical JSON of `{path: file text}`: sorted keys, LF, one final newline ([canon.py](../../../packages/spec-core/src/mde_spec_core/canon.py)). Recomputing it on **both** sample folders does **not** give the hash in their `run.json`. A later commit changed two drawings, but undoing that alone does not fix it; the cause is not known. So the harness needs `intake.allow_unverified_hash` (default no, only for stand-in books), and agent 3 should print the samples again.

### The machine

| ID | Check | Level |
| --- | --- | --- |
| M1 | Node 24, git; versions recorded in `build.json` | block |
| M2 | template whole: lockfile hash, libraries installed | block |
| M3 | free disk and memory; they limit `workers.max` and `trials.max` (to be measured) | block below a floor, else warn |
| M4 | free ports; the build lock | block |
| M5 | the headless browser starts and takes a picture | block |
| M6 | the bare template builds for web and its server starts: a broken template shows before money is spent | block |
| M7 | the shell sandbox works (`sandbox-exec` is deprecated; not confirmed on macOS 26) | a setting |
| M8 | a way to make a phone build (Android SDK, EAS Build, Xcode) | warn: with none, the preview says "never run on a phone" |

### The models

For each job in `config/settings.yaml`, and for its backup:

| ID | Check | Level |
| --- | --- | --- |
| R1 | a capability record exists, with window, largest answer and price | block: no price, no budget |
| R2 | one tiny call answers (a missing key, no credit or a used-up quota shows here) | block |
| R3 | one tool call with a schema goes there and back | block |
| R4 | jobs that look: name a shape and word in a test picture. A wrong answer means it cannot see | block: pictures are never dropped silently |
| R5 | the reasoning level is accepted; the level really used is logged | warn |
| R6 | a second call reads the cache | warn |

A model that a job works with is asked up to 3 times while its vendor is busy. A model that is only ever a backup is
asked once, and its failure is a warning, not a block (D-510).

Passing results are reused for a short time (`intake.ready_ttl`, to be measured). Keys are never printed.

### The report

`state/intake-report.json`, shown by the web layer and the command line in this order: blockers (each with what to do), questions, warnings by group, what will **not** be built, what is guessed, estimated cost (a guess).

```json
{"result": "blocked",
 "blockers": [{"id": "B3", "say": "The book on disk is not the one you approved.", "do": "Print the book again in agent 3."}],
 "questions": [{"id": "country", "say": "Which country?", "options": ["Germany", "United States", "India"]},
               {"id": "currency", "say": "Which currency?", "options": ["EUR", "USD", "INR"]}],
 "warnings": [{"id": "B11", "count": 2, "say": "Two server errors have no own text. The general one is shown."}],
 "not_built": ["8 offers you did not take"]}
```

Country and currency are asked once, here, and saved in the model. A build does not wait for a question that has a safe default.

## 2.5 The app model `shared/model/`

One versioned working description, kept as a folder: `app.json` for the app-wide parts and `screens/<SCR-ID>.json` for each screen. The book in `spec/` is never edited. The model starts as a copy of what the book says, then collects what the art director adds and what the user changes ([requirements 5 and 11](../requirements/OWNER-REQUIREMENTS.md)).

**Rules**

1. **Everything a worker, a checker or the test writer needs is in the model:** each screen's behaviour text, layout choice, words and test lines. After phase 0 no sheet is built from `spec/`. So a later change updates behaviour, words, layout and test lines in one place, and tests and workers follow.
2. Records with an ID are **objects keyed by ID**, so an operation has one clear target and two versions compare by ID.
3. Where order matters (parts read top to bottom, journey steps) there is an `order` list.
4. Canonical form: keys in schema order, records sorted by ID, 2 spaces, LF, no dates of writing. Only code writes the files.
5. `by` says who set a record: `book`, `harness`, `art-director`, `chg_…` (a user's change), `flt_…` (a fix).
6. Left out: `lines`, `decisions`, `ideas`, other looks, `from_lines`, reasons, empty fields. All the book's layouts are kept.
7. **No worker reads the whole model.** It is about 1.6 MB on the sample (estimate from the kept records). Workers get sheets (2.10); `read` and `grep` cap what they return ([chapter 5](05-workers-and-tools.md)).

**`app.json`** (real sample values):

```json
{
  "model_schema": "agent5.app.v1",
  "model_version": 1,
  "source": {"book_schema": "spec.book.v1", "book_hash": "091f72ec…", "label": "STAND-IN"},
  "app": {"name": "Box by Box", "slug": "box-by-box", "scheme": "boxbybox",
          "languages": ["en"], "currency": null, "country": null, "story_day": "2027-01-12"},
  "roles": {"ROL-001": {"name": "parent", "first_screen": "SCR-006",
                        "main_places": ["SCR-006", "SCR-010", "SCR-013", "SCR-016"]}},
  "groups": {"G2": {"root": "SCR-006", "screens": ["SCR-006", "SCR-007", "SCR-008", "SCR-009"]}},
  "journeys": {}, "things": {}, "calls": {}, "shared": {}, "rules": {}, "messages": {},
  "phone": {}, "everywhere": {}, "words": {}, "look": {}, "components": {}, "demo": {}, "assets": {}, "removed": []
}
```

**What each screen's file keeps**

| Part | Fields |
| --- | --- |
| facts | name, path, group, family, kind, main, job, first_question |
| route behaviour | needs, sign_in, not_allowed, when_missing, back, after_leaving, opened_from, from_outside |
| modes | name, when |
| parts | what, says, word, sources, format, missing, longest, modes, in_place_of, rules |
| inputs | label, what, type, required, limits, starts_as, when_wrong, kept, writes |
| buttons | label, does, stands, works_when, call, sends, never, second_press, locked, danger, changes, says, leads_to, other_ways, hands_over, reloads, empties, no_internet, answer_lost, others_see |
| failures | code, mode, kept, says, next, leads_to |
| moments | moment, happens, says, can_do, leads_to |
| reading | handover, reader_order, rules |
| layouts | every layout of the book, each with zones, same_in_all, touches, large_text; which one is chosen |
| test lines | given, when, then, rules; `replaced_by: chg_…` when a change replaces one |
| holes | still_open, stand-ins |

**One screen**, `shared/model/screens/SCR-006.json` (cut down to one of each):

```json
{
  "id": "SCR-006", "name": "task_list", "path": "/tasks", "group": "G2", "family": "list",
  "job": "One sees how far the move is and what to do next, and crosses tasks off.",
  "sign_in": "needed", "back": "leaves the app",
  "modes": {"before_day": "listTasks.days_to_moving_day is 1 or more."},
  "parts": {"SCR-006.way_days": {"what": "How many days are left.", "word": "task_list.way_days",
      "sources": ["listTasks.days_to_moving_day", "loaded_plan.move", "phone.clock"],
      "modes": ["before_day"], "longest": "“731 days to moving day”"}},
  "actions": {"SCR-006.done": {"word": "task_list.done", "does": "Crosses this task off, without a question.",
      "call": "markTaskDone", "sends": {"task_id": "listTasks.tasks.id", "move_id": "listTasks.move_id"},
      "second_press": "Nothing at this place for one second and while waiting.", "reloads": ["listTasks"],
      "failures": {"SCR-006.done.not_found": {"code": "not_found"},
                   "SCR-006.done.not_in_move": {"code": "not_in_move", "leads_to": "SCR-003"}}}},
  "layouts": {"SCR-006.layout.A": {"zones": []}}, "layout": "SCR-006.layout.A",
  "tests": {"SCR-006.t1": {"given": "24 May 2027, moving day 14 June 2027, no children.",
      "when": "The plan was just made.", "then": "“21 days to moving day”; …", "rules": ["RUL-006"]}},
  "order": {"parts": ["SCR-006.way_days"]}, "by": "book"
}
```

**A call, a shared value, a rule, a word, the look:**

```json
"calls":  {"markTaskDone": {"id": "OP-25", "method": "POST", "path": "/tasks/{task_id}/done", "sign_in": true,
             "in": {"task_id": {"type": "id", "ref": "Task.id", "required": true},
                    "move_id": {"type": "id", "ref": "Move.id", "required": true}},
             "out": {"task": {"type": "reference", "ref": "Task.id"}},
             "errors": {"signed_out": 401, "not_in_move": 403, "not_found": 404},
             "reloads": ["listTasks", "getTask", "listChildren", "getChild", "previewMovingDay"],
             "area": "tasks", "by": "book"}},
"shared": {"me": {"id": "SHD-01", "fields": {"move_id": {"type": "id", "refers_to": "Move"}},
             "kept": "on this phone also when the app is closed, until signing out"}},
"rules":  {"RUL-005": {"text": "Each open task that is not booked keeps its distance to moving day…",
             "formula": "last_moving_day + distance_days",
             "inputs": {"last_moving_day": 21, "distance_days": -7}, "expected": 14}},
"words":  {"en": {"task_list.done": {"text": "Done", "at": "SCR-006.done"}}},
"look":   {"chosen": 1, "colours": {"main": {"light": "#1F7A3D", "dark": "#228342"}}, "corner": 8, "spacing": 16,
           "navigation": {"kind": "bottom-bar", "places": ["SCR-006", "SCR-010", "SCR-013", "SCR-016"],
                          "bar_on": ["SCR-006", "SCR-007", "SCR-010"]}}
```

A call also keeps `does`, `whose`, `second_call`, `all_or_nothing`, `paging`, `live` and when each error happens, and its **store facts** (unique keys, what deleting does, hard limits, what a second send does, refresh and time limit): code fills what the book states, the rules worker the rest. Its `area` (which call worker builds it) is computed from the first part of its path, with tiny areas merged (proposal). A journey keeps its steps, branches and done-when lines.

### Stable IDs and three version numbers

- Book IDs are kept for ever: `SCR-006`, `SCR-006.done`, `SCR-006.done.not_found`, `OP-25`, `ENT-003`, `RUL-005`, `MSG-004`, `FLW-001`.
- A new part takes a name under its screen: `SCR-006.add_tip`. A new numbered record made by the harness takes an `H`: `SCR-H01`, `RUL-H01`, `OP-H01`, test line `SCR-006.tH1`. So a later piece of spec from agent 3 cannot collide.
- A removed ID goes to `removed` and is never used again.
- Names used in code (call, field, thing, shared value) are identity. A rename is remove plus add. A label or a text may just change.

| Number | Rises when | Used for |
| --- | --- | --- |
| `model_version` | a published change to the model | sheets |
| shared revision | any shared part is published (includes the model) | notes to running workers |
| app version `v1, v2` | the user gets a new preview version | going back |

## 2.6 Changing the model: named operations

The model is changed only by **named operations** ([00-decisions.md](00-decisions.md), section 4). No role writes `shared/model/**`: file tools and shell changes there are not accepted. The art director, the rules worker, the shared fixers and the editor submit an operation with the `model_op` tool. Any other worker asks with `request` (a field, a call, a text), and code turns that into the operation. Code applies them all ([chapter 5](05-workers-and-tools.md)).

```json
{"op": "field.add", "thing": "Task", "field": {"name": "minutes", "type": "whole_number", "required": false},
 "why": "show how long each task takes"}
```

1. Code checks the arguments and whether this asker may use this operation.
2. It applies the operations of one `model_op` or `request` call to a scratch copy, one at a time, in order.
3. Then it checks cross references, runs the generators and the type check. If anything fails, **none** is applied and the answer says which and why. Inside a change, a check that needs two operations (a new screen and the jump to it) waits until the change is judged.
4. Model and generated files are published together, alone through the gate, with a new shared revision. The note reaches workers once the publication is `recorded`. Inside a change the operations apply to the change copy and reach live with the whole change.
5. Each applied operation is logged. In `shared/changes/`, a user's change is a file of `kind: user_wish`, which outranks the book; a shared change made while building is a `shared_note`, which does not. The model therefore equals the book copy plus the operations in order; a harness test replays them and compares (proposal).

| Operation | Does | Its own checks | Who |
| --- | --- | --- | --- |
| `screen.add / change / remove` | a screen with route and behaviour | a way in exists; path unique; group set. Remove also takes its jumps, folder, tests, words, messages, bar entry | editor |
| `element.add / change / remove` | part, input, button, failure, moment, mode | sources and calls resolve; a word exists; a button has a failure for each call error | editor, shared fixer |
| `test_line.add / replace` | test lines | screen and rules exist; a replaced line stays, marked | editor |
| `layout.set` | zones of one screen | only known parts and components | editor |
| `field.add` | a new field | name free; demo rows and saved data can take it | `model_op`, or a `field` request from any worker |
| `thing.add / remove`, `field.change / remove`, `state.set` | data shapes, states, moves | users listed; demo rows and saved data can move to the new shape | editor |
| `call.add` | a call's signature and errors; then the behaviour fixer writes the handler | path and name unique; types pass | `model_op`, or a `call` request from any worker |
| `call.change / remove` | the same, store facts included | every user still type-checks | editor, shared fixer; the rules worker for store facts |
| `shared.add / change / remove` | shared values | readers and writers exist | editor, shared fixer |
| `rule.add / change / remove` | rules | formula gives the expected value | editor, rules worker |
| `journey.set / remove` | the book's paths | steps name real screens and buttons | editor |
| `message.set / remove`, `phone.set / remove` | messages, phone abilities | target screen exists; runtime has the capability | editor |
| `word.add` | a new text | key free; all languages | `model_op`, or a `text` request from any worker |
| `word.set_text / remove` | a text | same placeholders, or every user updated | editor, shared fixer |
| `look.set` | colour, font, corner, spacing, motion, component look, navigation, bar, icon, chosen assets | contrast; font licence; bar limit; a role in use is not removed | art director, editor |
| `demo.set_row / set_recipe / remove` | the book's demo rows and recipes | rows fit types | editor (the data worker writes files in `shared/demo/`, not the model) |
| `app.set`, `language.add` | name, currency, country, story day, languages | a new language needs every word | editor, intake answers |
| `asset.add` | a catalogue entry | `may_ship: yes` | code only |

General rules, on the model **after** the batch:

1. Shape passes; every reference resolves (the same code as checks B6 to B18).
2. No ID from `removed` comes back.
3. **Book facts** (`by: book`) change only in a task that carries a user's change. A worker that thinks the book is wrong uses `request`; you are asked.
4. While screens are built side by side: **add or correct only.** "Correct" means no hand-written file has to change: a colour value, a text with the same placeholders, a new optional output. Code proves it with the type check. A rename or removal is refused.
5. A changed button or part whose test lines were not touched is flagged: a stale line would fail a correct screen.

Code also writes `shared/generated/uses.json`: for each element, every screen, call, rule, word, demo row, message and test that uses it, and the file of each ID (for "tap and comment"). It drives the impact report ([chapter 8](08-user-experience-and-changes.md)) and helps build each result's fingerprint ([chapter 7](07-verification-and-repair.md)).

## 2.7 The generators

| From the model | Written | Kind |
| --- | --- | --- |
| things, choices, states | `shared/generated/types/`: types, branded IDs | regenerated |
| things, call inputs and outputs | `shared/generated/schemas/`: Zod | regenerated |
| calls | `shared/generated/calls/`: call table and typed `server.<call>` (the runtime does the sending) | regenerated |
| calls by area | server-only handler registry; one stub per call, `shared/calls/<area>/<name>.ts`, answering "not built" | registry regenerated, stubs **seeded once** |
| routes, navigation, bar | `app/**`: route files, layouts, sign-in guard, error boundary, not-found | regenerated |
| messages, `from_outside`, phone | link table; permission texts and app name for the Expo config | regenerated |
| route needs and jumps | typed `go.<screen>(values)`; allowed jumps per screen for lint | regenerated |
| look | `frontend/theme/values.ts`, `global.css` (light and dark), under the look's own role names for `useLook()` | regenerated |
| words | one words file per language; `say(key, values)` typed: unknown key or missing value is a type error | regenerated |
| screens, parts, buttons | ID constants and `tid()` helpers, repeated items as `<spec ID>:<entity ID>` | regenerated |
| shared values | names, fields, settings. **When to keep and empty is prose**, so the rules worker writes `shared/rules/state-keep.ts` | shape regenerated, rules hand-written |
| demo rows and recipes | the sets typical, full, broken, empty, with dates kept as distances from `story_day`. The data worker grows them in `shared/demo/` | base regenerated |
| rule formulas and examples | formula functions; `tests/rules/generated/`, *waiting* until the rules exist | regenerated |
| components | a render test for each, *waiting* until it is built | regenerated |
| screens | a **shell** of each: every part drawn, nothing working. Only to test the tests; never published | regenerated |
| shape changes of saved data | the simple upgrade steps in `shared/upgrades/` (the editor writes the others) | **seeded once** |
| app name and look | a plain icon and splash image | regenerated |
| asset entries | the asset folder, index and catalogue (2.8) | regenerated |
| components | `frontend/kit/<Name>.tsx` stubs, so imports work from the start | **seeded once** |
| screens | `frontend/screens/<SCR>/Screen.tsx` placeholder | **seeded once** |
| things (phase 7) | database schema in `backend/generated/` ([chapter 3](03-runtime-server-backend.md)) | regenerated |
| model + kit signatures | the app text block, the same bytes for every worker, with each role's instructions after it ([chapter 6](06-context-cache-models.md)) | context, outside `live/` |
| model | `state/sheets/<SCR>@m<version>.md` | context, outside `live/` |
| IDs in the model | `state/checklist.json`: every part, button, failure, jump, mode, moment, call error and test line. An item with no result in `verification.jsonl` is **not run** | state |

Generated code is split by thing, call area and screen, with an index, so one change touches few files and leaves most results fresh. The typed screen checks are made from the structured fields of the same records by the checker, and the necessary tests are written by the test writer ([chapter 7](07-verification-and-repair.md)).

**Rule tests from examples.** The book's formulas are small toys in plain numbers, often a day of a month (`RUL-041`: `moving_day - 1 * 7` with 14 gives 7). Code cannot know which real function that means. So code writes the test with the inputs and the expected value; the rules worker writes a short adapter in `shared/rules/examples.ts` that turns the numbers into real values and **calls an exported rule function** (a code check refuses an adapter that only does the sum itself). The formula reader is our own port of agent 3's (`sum, count, min, max, round, floor, ceil`, exact fractions, no `eval`). Only 24 of 99 rules have a formula. It is a weak test; the money, permission and saved-data tests are the strong ones.

**Determinism**

1. Output depends only on the model, the files it names, the generator version and a pinned formatter. No clock, random number, environment or machine path.
2. Everything sorted by ID. LF endings.
3. Header line: `// GENERATED from shared/model/. Do not edit.` No date, no version: they would change every file and break the cache.
4. A manifest lists each output with its hash. The check regenerates into an empty folder and compares. Any difference fails.
5. A generator deletes only files that are in the old manifest.
6. `edit` and `write` refuse generated paths.
7. Book strings enter code only through `JSON.stringify`. Names used as identifiers or file names passed check B18.

**Model code beside generated code**

- Separate files and folders. No "do not touch this region" inside a shared file.
- Generated code reaches hand-written code only through fixed paths (the registry, the route file). Hand-written code imports generated code freely.
- A seed is written only when the file is absent. A later run never touches it.
- A model change that breaks a hand-written file shows as a type error, which becomes a task for that folder's owner.
- A removal change deletes the hand-written files itself, and lists them. A generator never does.
- In the first build, when the last try fails, the conductor puts the placeholder back through the gate, with one plain sentence. A later change never does this to a working screen ([chapter 8](08-user-experience-and-changes.md)).

## 2.8 Assets and pictures

**The catalogue of the owner's ready assets.** Workers that need it can read `inputs/`, but only assets with `may_ship: yes` reach the app: intake turns each into an `asset.add`. The generator then writes:

```text
shared/generated/assets/catalogue.json   one line per asset: id, kind, title, words, size, licence, source
shared/generated/assets/ast_01.json      the file itself, named by id
shared/generated/assets/index.ts         asset("ast_01"), typed by kind
```

1. Kinds: `lottie`, `sound`, `icon`, `illustration`, `font`, `logo`, `photo`.
2. Workers `grep` the catalogue and refer to an asset **by id only**. An unknown id is a type error.
3. The art director picks the assets that carry this app's look (`look.set`), so screens use the same ones.
4. A kind the template cannot play (sound needs an audio library) is a B23 finding, not a surprise at build time.
5. Icons from the icon library are named, not copied; a wrong name fails `check`.
6. The same file of licences can print a credits list, if a licence asks for it (whether any does: not verified).

**Pictures found during the build.** `find_image` ([chapter 5](05-workers-and-tools.md)) resizes the picture, and code saves it **add-only** under `shared/demo/pictures/<hash>` with its own record beside it (source, author, link, licence, date). It goes out with the task. One record per file, so two tasks never write the same file. Screens and demo rows use the ID; the app server serves it. A missing ID or an outside picture address fails `check`.

## 2.9 Phase 1: the skeleton

What exists when it ends ([requirements 6](../requirements/OWNER-REQUIREMENTS.md), step 1):

- `live/`, a git repository: the template with its runtime ([chapter 3](03-runtime-server-backend.md)), `spec/` (read only: the book and Verify's report), the model at version 1, every generated file, every seed, one commit, one tag.
- `inputs/` with its manifest; `state/` with the intake report, the checklist and `build.json`.
- Tests that code wrote (rule examples, component renders) marked *waiting*: they neither pass nor block until their subject is built.

It is done only when **all** of these pass. No model is called.

| # | Proof |
| --- | --- |
| 1 | generate twice into two folders: same bytes |
| 2 | type check, lint, house rules |
| 3 | web export builds; the app server starts |
| 4 | **every route opens**, with a real demo ID for each required value, shows its placeholder's root `testID`, and the console has no error |
| 5 | every generated jump points to a real route; each bar entry opens |
| 6 | signed out, a protected route lands where the book says |
| 7 | the demo panel opens; reset restores the typical set |
| 8 | the formula reader gives each example's result |
| 9 | Android and iOS bundles export, if that needs no SDK (to be tried) |

Then it may be shown, labelled "skeleton": it has been built and run.

## 2.10 The screen sheet

One text per screen, built by code from the model. A screen worker gets it as its own message; the test writer gets its variant. It stays the same for the whole conversation; later shared changes arrive as notes ([chapter 6](06-context-cache-models.md)). It holds no origins or reasons.

| Section | Screen worker | Test writer |
| --- | --- | --- |
| ID, name, job, first question, group, kind, bar, journeys through it | yes | yes |
| route behaviour; modes and their conditions | yes | yes |
| parts, inputs, buttons, failures, moments, with `testID`s, limits, longest and missing cases | yes | yes |
| words for this screen: key, text, placeholders | yes | yes |
| calls used (inputs, outputs, errors, second call, paging, live), shared values used | yes | yes |
| rules used: text, exceptions, example | yes | yes |
| demo sets and the rows it shows; open holes | yes | yes |
| layout: zones, same in all, large text, **parts it does not place** | yes | no |
| kit signatures of the components it names; the assets the look names | yes | no |
| handover notes and shared changes | yes | no |
| the screen's test lines, as the book wrote them | yes | yes, tagged ([chapter 7](07-verification-and-repair.md)) |
| test files and starting states | never, not even in its copy | it writes them |
| starting-state format, checks already done by code | no | yes |
| any code | it can read | never |

**How code computes the three "used" lists** (tried on the sample):

- **calls** = buttons' calls + heads of `sources`, `comes_from` and hand-overs that are call names + each button's `reloads` and its call's `reloads`. This covers every screen the book lists under a call.
- **rules** = the screen's `rules` + its brief's `rules` + parts' `rules` + rules that list the screen.
- **shared** = heads of sources, sends, hand-overs and `empties` + values whose `read_by` or `written_by` lists the screen.

**Example** (real values of `SCR-006`, the sample's largest screen, cut down):

```yaml
screen: SCR-006 task_list  "Tasks"     # group G2, list, main place 1, bar shown
job: One sees how far the move is and what to do next, and crosses tasks off.
route: {path: /tasks, sign_in: needed, needs: none, back: leaves the app,
        not_allowed: "Signed out: SCR-001 opens, or SCR-002 while a code still counts. In no move: SCR-003 opens."}
modes:
  before_day: listTasks.days_to_moving_day is 1 or more.
parts:
  - SCR-006.way_days  say(task_list.way_days, {days_to_moving_day}) "{days_to_moving_day} days to moving day"
    from: listTasks.days_to_moving_day, loaded_plan.move, phone.clock   modes: before_day
    missing: "1: way_one_day. No moving day: way_open."   longest: "731 days to moving day"
actions:
  - SCR-006.done "Done"  testID: SCR-006.done:<task_id>
    call: markTaskDone(task_id <- listTasks.tasks.id, move_id <- listTasks.move_id); then loadAgain(listTasks)
    not_found: "This task is no longer there." at the row
    not_in_move: go SCR-003        no answer: "We do not know yet whether this was saved."
calls:
  markTaskDone(task_id, move_id) -> task | signed_out, not_in_move, not_found
  listTasks(today) -> move_id, moving_day, days_to_moving_day, tasks[…] | signed_out, not_in_move
rules: RUL-005, RUL-006, …  (38, full text)
layout: SCR-006.layout.A "The path of boxes"; not placed: SCR-006.all_done, SCR-006.arrival_sentence, … (14)
```

With its calls, shared values and rules, this sheet is about 15,000 tokens; without them about 10,000 (estimates: characters / 4). How much of the three sits in the group block instead is decided in [chapter 6](06-context-cache-models.md).

## 2.11 Grouping screens

A **group** is the 3 to 7 screens one screen worker takes. It is not a **journey** (a path of the book), which may cross groups. Code only; same input, same groups.

1. **Links:** `routes.opened_from` entries that are screens, plus every jump.
2. **Seeds in order:** the "getting in" group (all screens with `sign_in: not_needed`), then each role's main places, in role order and listed order.
3. **Spread** from all seeds at once, level by level, neighbours in ID order. A screen joins the group that reaches it first; at the same distance the earlier seed wins.
4. A screen nothing reaches joins the group it links to most, else a group "other".
5. **Split** a group over 7: walk its tree from the root; take whole sub-trees in ID order until the next would pass 7; the rest form the next group. A sub-tree over 7 is split the same way.
6. **Merge** a group under 3 into the group it has most links with, if the result is ≤ 7; ties go to the earlier seed. If none fits, it stays small and this is listed.
7. **Order inside a group:** root, then distance, then how many screens open from it (more first), then ID.

Sample: 001 to 005, 006 to 009, 010 to 012, 013 to 015, 016 to 020. The other sample needs the merge step. An app under 3 screens is one group.

Groups are stored in the model. A screen added later joins the group it links to most; the others are not reshuffled. The example screens of phase 3 are picked from `family`: the main role's first screen, one detail screen and one form that it opens. The first hard screen is picked by code too: the screen, outside the examples, with the most parts, buttons and calls. Between groups, work goes first to screens that others wait for, then to the main journey's group, then in the book's order. Scheduling is in [chapter 4](04-conductor-and-parallel-work.md).

## 2.12 Known gaps of the book

The list of [pipeline.md](../analysis/pipeline.md), section 9, and two more (the last two rows). A gap is listed and never blocks a screen.

| Gap | What the harness does | What is still lost |
| --- | --- | --- |
| Tests, screen states, conditions are words only | code makes checks only from **structured** fields; a condition written as a sentence goes to the test writer, who also makes starting states and necessary tests before code; the rest is listed **not run**. Agent 3 should structure conditions later | a condition can be read wrongly |
| No "now" for demo data | `story_day` = day of the latest time in the typical rows; demo dates are kept as distances from it and moved to today at seeding; tests hold the clock ([chapter 3](03-runtime-server-backend.md)) | a text naming a month may look odd |
| `START.md` asks to write `build/chosen.json` into the book | never; choices live in the model (`look.chosen`, each screen's `layout`) | nothing |
| The screen API exists only as printed text | the runtime implements it by hand; check B22 compares names | a change in meaning is not seen |
| A failure that jumps cannot pass a value | typed `go` needs the value; the worker passes the one the page holds; else the target's "when missing" behaviour applies | 6 cases in the other sample |
| Placeholders not tied to data | `say` is typed, so the screen must give every value; a check finds braces left on screen; unclear ones go into `done` assumptions | a wrong value can still be chosen |
| Layouts leave parts out | the sheet names them; the worker places them; presence is checked in each mode | position is the worker's choice |
| Little demo data, a fake picture address | the data worker grows rows by the recipes, keeping book rows and IDs; `find_image` pictures are stored locally | invented data is only believable |
| 3 motion styles, 4 wanted ([requirements 7](../requirements/OWNER-REQUIREMENTS.md)) | the art director adds the fourth with `look.set` | |
| No icon, splash, country, currency, time zone | code draws a mark from the initials and a figure (the owner's logo when `manifest.json` names one, kind `logo`) for icon and splash; country and currency asked once, at phase 0; time shown in the phone's zone | a better icon waits for a picture model or the user |
| Open holes and part books not marked blocking | part books blocked (B4); a failure with no words shows the general "failed" sentence and is listed | |
| No published format | strict reader (2.3); ask for a schema | |
| No way to add one piece of spec | 2.13 | |
| Verify does not read books | warn "not verified" | no second opinion |
| The stored hash does not match the sample files | B3 | stand-in books need the override |
| Keep and empty rules of shared values are prose | the rules worker writes them, with tests where they protect saved data | |

## 2.13 A new big feature: an added piece of spec

[Requirements 11](../requirements/OWNER-REQUIREMENTS.md) say a big feature gets its own spec first. Agent 3 cannot do this yet; what the user is told meanwhile is in [chapter 8](08-user-experience-and-changes.md). **Proposed format, for when it can:**

```text
live/spec/add/001/records.json   same schema, only new and changed records; meta.only = the screens in it
live/spec/add/001/add.json       {"base_hash": "…", "replaces": ["SCR-006"], "removes": [], "hash": "…"}
```

1. The harness gives agent 3 the current model's ID and name lists, including `removed` and the user's changes.
2. Agent 3 writes the addition; the user says yes to it; it has its own hash. The first book is never edited.
3. The reader loads the book, then each addition in order. An ID that already exists must be listed in `replaces`. A new numbered ID continues above the highest.
4. The merged book passes all of phase 0.
5. Code turns the difference into named operations, `by: chg_…`, with behaviour text, words, layouts and test lines. Where the addition would undo an earlier user change, you are asked.
6. Then it is one normal change: one commit, one version.

## 2.14 Small things that bite

- **Texts are never retyped.** Code and tests use word keys. Curly quotes make typed copies fail.
- Word keys follow `<route name>.<part or button>[.ending]`; in the sample 826 of 830 screen words do (the 4 others are bar labels, `main_place.<route>`).
- The book writes "one" and "many" as separate parts (`way_one_day`, `way_days`). For added languages the template carries plural rules ([chapter 3](03-runtime-server-backend.md)).
- A moment is UTC text, a plain date is never turned into a time, money is a whole number in the smallest unit plus a currency code. The runtime formats them; the book's own style ("year only if not this year") is one file in `shared/rules/`.
- `fixed`, `typed`, `route` and `phone.…` in a source are not server data.
- The `screens` list of a call includes screens that only reload it. It does not mean "this screen calls it".
- `/tasks/write` sits beside `/tasks/:task_id`. The fixed path should win in Expo Router (guess, check in phase 1); demo IDs never equal such a word.
- Whether a screen shows the bottom bar starts from the bar component's `used_on`; it decides where the route file goes.
- `slug` and app scheme come from the name; a name with no Latin letters falls back to the build ID.
- Refused items and offers not taken are not built.
- The book's screen-reader words (`reader`, `reader_order`) go into the sheet.
- Every task's copy is a local clone, so `spec/`, assets and pictures travel into each one. Their size per clone is to be measured.
- Two builds of one book share only the picture search cache.
- Settings named here, also on the decisions page: `intake.screens_max`, `intake.file_max`, `intake.ready_ttl`, `intake.allow_unverified_hash`.
