# Agent 3 (Spec): notes for the context-readiness report

Contents

1. What goes in and what comes out
2. Each model call
3. Limits, with numbers
4. What Spec learns and then drops
5. How to run it offline, and what happened
6. Bugs
7. Prompts likely to fail on a small model
8. Findings (G, B, P, C, I, block 12)
9. Not checked

Labels: SEEN = I opened the line or ran the command. INFERRED = worked out from SEEN facts. GUESS = a guess.

Short verdict for agent 3: the fixed half (works) is detailed and checked by code. Two things break the question at scale. A main screen's sheet can be bigger than one worker's portion, so the builder loses layouts or paths. And the book refuses anything above 60 screens, so 120 is not possible today. The free half (looks) is complete on paper; on the offline run its layouts are the first thing cut for big screens. Nothing here has run on a real model.

---

## 1. What goes in and what comes out

### In

| Input | Where it comes from | What Spec reads | Proof |
|---|---|---|---|
| Compass export (JSON) | agent 1 | `export`, `session`, `brief`, `readiness`. The package is `brief.package`. Only a brief with a package takes the book path. | SEEN `agents/spec/src/mde_spec_agent/service.py:598-599`, `packages/compass-intake/src/mde_compass_intake/book_package.py:318-329` |
| Package sections | agent 1 | `app_lines`, `niche`, `follows`, `people`, `features`, `screens`, `paths`, `rules`, `messages`, `things`, `services`, `offline`, `not_included`, `look`, `open_points`, `look_ups`, `user_words`, `groups`, `service_sheets`, size band | SEEN `book_package.py:245-269` |
| Package size, medium sample | `docs/compass/outputs/stand-in-package-medium-trek-partners.json` (26 screens) | screens 58,355 chars; features 55,818; rules 17,941; things 11,014; paths 10,812; look 3,047 | SEEN (measured the `brief.package` sections) |
| Package size, small sample | `docs/compass/outputs/stand-in-package-small-laundry-room.json` (12 screens) | screens 32,896 chars; features 42,217; rules 14,481 | SEEN |
| Research book | agent 2, `research.book.v1` | `ResearchIn` reads it in three modes: `book`, `facts` (old `research.json`), `none`. Only sheets that a layout takes from research are kept. | SEEN `agents/spec/src/mde_spec_agent/lanes/book/research_in.py:37-60`; `lanes/book/step_print.py:62-72` |
| Research in the samples | both stand-in samples | none. `meta.research` is `"none"` in the 2026-12-25 sample. The layouts that take from research are never tested. | SEEN `docs/spec-agent/outputs/stand-in-2026-12-25/.../book/records.json` meta |
| Run settings | env and config | `SPEC_BOOK` (default on), `SPEC_LOOKS_MEMORY`, `SPEC_LIVE_BUDGET_USD` (5.00), tripwire (4.50), `only` (partial book) | SEEN `agents/spec/src/mde_spec_agent/config.py:32-44`; `engine.py:524` |
| Look memory | the run folder | `looks-memory.jsonl`: the looks given to earlier books, so that a new book avoids them | SEEN in the offline run folder (see section 5) |

### Out

The build book is a folder `book/` in the run folder. Measured on the 2026-12-25 stand-in run (7 written screens of 30 briefs, `meta.only` set).

| File or folder | What it holds | Size measured | Read by agent 5 (harness code) |
|---|---|---|---|
| `records.json` | every record (the only product) | 2.45 MB | YES: `harness/src/intake/read-book.ts:18,26`; `harness/src/intake/convert/*.ts` |
| `START.md` | how to read the book; the names every screen gets; global rules | 6.8 KB | Only the check B22 reads it: `harness/src/intake/checks/machine.ts:79` |
| `works/global/` (14 files) | app, people, navigation, `routes.json`, `data.md`, `contract.yaml` (server calls), shared state, rules, behaviour, phone, messages, decisions, names, pretend data | 1.2 MB for all of `works/` | NO (no harness code reads the printed files) |
| `works/screens/SCR-###.md` | one sheet per written screen | 22 to 69 KB each | NO (the harness renders its own sheets from records: `harness/src/context/group-block.ts:70,75`) |
| `works/paths/FLW-###.md` | each path with its branches (18 in the sample) | small | NO |
| `looks/look-N.md` + `look-N.tokens.json` | three looks (colour, fonts, motion) | 27 KB and 7 KB per look | NO (records `looks[]` are used instead) |
| `looks/patterns.md`, `components.md`, `character.md` | patterns, components, character | 34 KB, 31 KB, 13 KB | NO (records `patterns`, `components`, `character` are used) |
| `looks/screens/SCR-###.md` + SVG drawings | layouts and touches per screen | 24 files | NO (records `screen_looks` are used: `harness/src/intake/convert/screens.ts:26`) |
| `words/en.json` | every text by key | 42 KB | NO (records `words` are used: `harness/src/intake/convert/app-wide.ts:41`) |
| `tests.md` | "given, when, then" for every screen and path | 88 KB | NO (records `works[].tests` hold the same) |
| `build/plan.json` + `build/portions/W00..W29.md` | who builds what, which files and parts each worker reads, the token count of each worker | 2.1 MB for portions | NO: `grep` for `portions`, `plan.json`, `chosen.json` in `harness/src` finds nothing |
| `book-checks.json` (run folder) | the 20 checks, holes by check, notes | small | not a book file |

Records: the top-level keys of `records.json` (35 in all, `packages/spec-core/src/mde_spec_core/book/book.py:78-119`) and their sizes in the 2026-12-25 sample, in JSON characters:

| Key | Count | Chars | Key | Count | Chars |
|---|---|---|---|---|---|
| `lines` (package lines as plain data) | 1,304 | 339,234 | `briefs` (one per screen) | 30 | 150,457 |
| `not_needed` (package lines dropped, with reason) | 371 | 44,464 | `works` (full sheets) | 7 | 294,544 |
| `refused` | 10 | 2,194 | `screen_looks` (layouts) | 7 | 164,512 |
| `app` | 27 | 8,558 | `words` | 453 | 102,090 |
| `people` | 3 | 5,101 | `pretend` / `recipes` | 46 / 9 | 17,572 / 2,443 |
| `decisions` | 135 | 98,301 | `character` | 1 | 12,353 |
| `open_points` | 5 | 2,484 | `ideas` / `looks` | 6 / 3 | 17,210 / 78,504 |
| `offers` | 8 | 3,677 | `patterns` / `components` | 17 / 32 | 34,139 / 33,640 |
| `names` (name book) | 421 | 81,779 | `everywhere` | 8 | 10,304 |
| `name_requests` | 11 | 5,408 | `phone` | 9 | 5,623 |
| `things` | 9 | 123,918 | `messages` | 9 | 6,556 |
| `routes` | 30 | 29,237 | `paths` | 18 | 62,888 |
| `shared` | 14 | 27,358 | `rules` | 105 | 71,552 |
| `operations` (server calls) | 52 | 229,427 | `research` | 0 | 2 |
| `page` (the summary for the second yes) | 1 | 5,705 | `flags` | 6 | 858 |
| `meta` | 10 keys | 284 | `schema` | | |

Total 2,072,390 JSON characters; the file is 2,451,731 bytes.

Counts that matter for agent 5: 30 briefs (one per screen with `main` flag: 16 main), but only 7 sheets, because the sample was written with `only` (partial). The printed book says so (`book/START.md`).

---

## 2. Each model call

All 20 calls are built by `lanes/book/maker.py:make()`. Route and effort come from each `spec.py`. The routes are only `deep` (9 calls) and `standard` (11 calls). The `fast` route is not used by any book call (SEEN: grep of `route=` in `lanes/book/*/spec.py`). The output is flat JSON: no open maps and no `Any` (`maker.py` docstring). Each call has a mock handler (`mock.py`), a fallback, and validators. Input fields that carry package or research words are untrusted (`untrusted=`).

Default output cap 16,000 tokens and timeout 300 s (`maker.py:85-86`). Per-call output caps set in each `spec.py`: `screen_layouts` 32,000; `patterns`, `ways`, `settle`: 24,000; `things`: 20,000; `builder_check`, `settle_join`: 12,000; `family_check`: 8,000.

| # | Call id | Step (who calls it) | Route, effort | Purpose | Sees (main inputs) | Returns (main fields) | Validators |
|---|---|---|---|---|---|---|---|
| 1 | `spec.book.loosen` | `book_loosen` (with settle, side by side) | standard, medium | split each screen line into fact and form; one job per screen; kinds of screen | the screens' lines, faults | `facts`, `forms`, `kinds`, `lines`, `not_needed` | every_screen, nothing_lost, sources_hold |
| 2 | `spec.book.settle` | `book_loosen` | deep, high (24k) | settle guesses and open points per group | features, screens, rules, things, refused, research | `decisions`, new rules, added facts | every_line, what_does_not_work, sources_hold |
| 3 | `spec.book.settle_join` | `book_loosen` | standard, medium (12k) | join the settled texts pairwise | texts, lines | `verdict`, `keep`, `question` | every_pair |
| 4 | `spec.book.things` | `book_backbone` | deep, high (20k) | things kept by the app: fields, states, moves, examples | things, others, rules, buttons, messages | `FieldRow`, `StateRow`, `MoveRow`, `ExampleRow`, formulas | every_thing, sources_hold |
| 5 | `spec.book.ways` | `book_backbone` | deep, high (24k) | routes: each screen's parameters, shared fields | screens, people, things, shared, messages, offline | `RouteRow`, `ParamRow`, `SharedRow`, `SharedFieldRow`, holes | every_screen, sources_hold |
| 6 | `spec.book.operations` | `book_backbone` | deep, high | server calls: in, out, errors, sign-in, paging, reloads | things, moves, buttons, routes, rules, faults | `CallRow` with `InRow`, `OutRow`, `ErrorRow`, `AnswerRow` | every_change, calls_hold, every_request, sources_hold |
| 7 | `spec.book.character` | `book_looks` | standard, medium | what kind of app this is, and why | look answers, screens, things, rules, points, refused | `answers`, `holds` (must hold, must not), `not_needed` | sources_hold, every_question |
| 8 | `spec.book.look_ideas` | `book_looks` | deep, high | three looks ideas per call, kept three | character, screens, chosen, research, rejected, others | `IdeaRow`: name, idea, colours, letters | as_many_as_asked |
| 9 | `spec.book.look` | `book_looks` | deep, high | one complete look: colours, own colours, fonts, pairs, motion, parts, spoilers | character, chosen, idea, screens, places, palette, letters | `ColourRow`, `OwnColourRow`, `FontRow`, `PairRow`, `MotionRow`, `PartRow`, `SpoilerRow` | can_be_built |
| 10 | `spec.book.patterns` | `patterns_of_the_app` (after the shared half) | deep, high (24k) | bar, list row, detail page, form, sheet, empty state, feedback, motion: 2 or 3 options each | looks, character, facts, places, research | `ComponentRow`, `PatternsOut` | enough_options, names_of_components |
| 11 | `spec.book.judge` | `judging` | standard, medium | four tests on each idea, look and layout; sees no names; never wrote what it judges | character, items | `VerdictRow`: fits any app, like another one, at home on phone, fits this app | one_verdict_each |
| 12 | `spec.book.screen_works` | `screens_step`, `anchors_step`, `deepen_step` | deep, high | the fixed sheet of one screen: modes, inputs, actions, moments, states, failures, tests, still open | order, facts, lines, features, decisions, refused, research, names, neighbours, sheet, arrives, questions | `ModeRow`, `PartRow`, `InputRow`, `ActionRow`, `OtherWayRow`, `MomentRow`, `LineRow`, `TestRow` | rows_fit, names_asked, every_question, sources_hold |
| 13 | `spec.book.screen_layouts` | `layouts_of_wave`, `_places` | deep, high (32k) | 2 or 3 layouts per screen: zones, places, motions, moments, touches, components | order, pieces, moments, content, forms, character, looks, patterns, components | `LayoutRow`, `ZoneRow`, `PlaceRow`, `MotionRow`, `MomentRow`, `SameRow`, `TouchRow`, `ComponentRow`, `ClosedRow` | layouts_fit, components_asked, short_enough |
| 14 | `spec.book.builder_check` | `deepen_step` (critic) | standard, medium (12k) | plays the builder: asks at most 6 questions per screen | order, sheets, names, everywhere, rules, decisions, already_found | `QuestionRow`, `StillRow` | about_these |
| 15 | `spec.book.family_check` | `family_step` | standard, medium (8k) | one behaviour and one set of words inside a family | side_by_side, family | `ChangeRow` | rows_exist |
| 16 | `spec.book.paths` | `book_side` | standard, medium | user journeys: steps, branches, done when | paths, screens, rules, names, around, refused, questions | `PathRow`, `StepRow`, `BranchRow`, `DoneRow` | whole, sources_hold |
| 17 | `spec.book.messages` | `book_side` | standard, low | phone notifications: when, text key, opens, what is asked, if refused | messages, app, screens, people, abilities | `MessageRow`, `PhoneRow`, `CannotRow` | whole, sources_hold |
| 18 | `spec.book.words` | `book_words`, `book_side` | standard, low (300 words a portion) | every text by key | texts, people, first language, refused | `WordRow`: key, language, text | whole |
| 19 | `spec.book.pretend_data` | `book_side` | standard, low | demo rows and recipes (sample of each state) | things, content, app, first language | `RowOut`, `RecipeOut` | whole |
| 20 | `spec.book.user_page` | `book_page` | standard, medium | the summary page for the second yes: what is built, looks, offers (at most 8), open points (at most 5) | the diff, app, screens, features, looks, offers | `UserPageOut`: title, what, why, changes | whole, sources_hold |

Money per call: the design says a call of the old pack cost USD 0.0065 on average in the largest live run (`docs/frontend-engine/AGENT-3-DESIGN.md`, section 11). The book calls are longer. Not measured.

Real measured cost of the older pack path (not the book): a Thorough run of 83 calls cost USD 0.5382 (`docs/spec-agent/README.md`, table). That run is a real model run with the older pack, so it gives scale but not the book's cost.

---

## 3. Limits, with numbers

Every number is in `packages/spec-core/src/mde_spec_core/data/book-limits.yaml` unless marked otherwise.

| Limit | Value | Where | What happens at the limit |
|---|---|---|---|
| Screens in one book | 60 | yaml:17 | Above it a clear message before any money is spent: `service.py:624-625`, `lanes/book/sorting.py:16-21` (`check_size`), again `step_connect.py:34`. There is no area-by-area split yet (comment at `sorting.py:19-20`). |
| Screens in one server-call order | 12 | yaml:18 | Comment only: "more screens make one order of server calls too long". |
| Screens per portion (one worker) | main 1, ordinary 3 | yaml:10-11 | Portions are cut in code by `packages/spec-core/src/mde_spec_core/book/plan.py`. |
| Orders written side by side | 8 | yaml:23 | Waves run one after the other (`step_screens.py:83-90`). |
| Examples per order | 1 finished screen | yaml:24 | The anchor of a family (`step_screens.py:36-47`). |
| One portion read by a worker | 28,000 tokens; 3.0 characters per token | yaml:60-61 | `plan.py:_split` cuts a file in halves; a file that cannot be split is kept and flagged: `plan.py:147-152`. A screen that does not fit even after dropping parts is flagged: `plan.py:270-272` ("alone does not fit"). |
| Left out when a screen is too big | step "shows": other layouts, patterns, look; step "does": paths, shows | `plan.py:240-270` | Flagged as B-19 in the printed book. |
| Text of one main sheet | 26,000 characters of prose | yaml:51 | Counted by `told()`, which counts only strings with a space. See B-1201. |
| Text of one ordinary sheet | 12,000 | yaml:52 | same |
| Layouts together, main / ordinary | 18,000 / 8,000 | yaml:53-54 | same |
| One input field of a call | 110,000 characters | yaml:22; `engine.py:314-320` | A named error (`TooLong`), never a silent cut. |
| Looks | 3 ideas per call, 3 kept, 3 looks, 2 rounds; layouts per screen 3 (main) or 2 (ordinary) | yaml:26-35 | Rounds are asked again once, then flagged. |
| Touches per screen | 3 | yaml:33 | |
| Deepening questions | 6 per screen, 1 round | yaml:37-39 | the critic asks, then the second writing (`step_screens.py:92-117`) |
| Names rounds, rewrites | 1 each | yaml:40-42 | one more try, then flagged |
| Summary page | 8 offers, 5 open points | yaml:44-46 | the second yes shows them |
| Repeated sentences | 3% | yaml:68 | check 18 |
| Touch target sizes | iPhone 44, Android 48 points | yaml:64 | check |
| Money, the cap | USD 5.00 | `config.py:32` | |
| Money, the tripwire | USD 4.50: no new wave starts | `config.py:33`; `spend/record.py:265-271` | the run ends `partial` and can resume (`orchestrator.py:171-187`) |
| Timeout per call | 300 s | `maker.py:86` | |

What the limits do not say: time per run and calls per run. I found no cap on the number of calls. Both are unmeasured (see section 5 and G-1205).

---

## 4. What Spec learns and then drops

Spec keeps more than agent 5 reads. What it throws away is mostly its own working data.

| Item | Kept in records | Dropped | Proof |
|---|---|---|---|
| Compass package lines | all of them as `lines` (1,304 in the sample) | the 371 not needed lines are in `not_needed` with the reason | SEEN `book.py:82-83` |
| Compass refused things | `refused` (10 in the sample); prompts name them as not built | a refused thing does not reach the app | SEEN `book.py:84`; `derive/refused.py` (intake path only, see below) |
| Research book | only the sheets that a layout takes from research (`research_sheets`) | the rest of the research is not kept | SEEN `step_print.py:62-72`; sample has none |
| Saved answers of the model calls | kept under keys in the run folder, not in the book | the book folder does not carry them | SEEN `engine.py:1-10`; `docs/spec-agent/outputs/stand-in-2026-12-25/.../README.md` ("Left out on purpose") |
| Event log, trail, input file | run folder only | not in the book | SEEN the sample README |
| Look memory | run folder `looks-memory.jsonl` | not in the book | SEEN in offline run |
| Check findings | `book-checks.json` in the run folder; flags in records | | SEEN |

A note on refused things. `ctx.spec_input` is stripped of refused things for book runs too (`service.py:1017`, `derive/refused.py`), but the book lanes read the unstripped `ctx.package` (`service.py:1018`; `engine.py` gives it to `BookRun.package`). The refused items reach the book lanes on purpose, as `refused` inputs, so prompts can name them as not built. This is a design choice, not a leak. The comment "refused things reach no prompt (SPC-32)" at `service.py:1017` is therefore not true for the book path (SEEN both lines; INFERRED from the two reads).

Agent 5 reads only `records.json`. So `lines`, `not_needed` and `refused` are for tracing (the `book why` command reads `lines`: `lanes/book/why.py:72`). They are 16 percent of the file. See C-1201.

---

## 5. How to run it offline, and what happened

### 5.1 The offline test suite

Command (from the brief):

    env -u LLM_MODE uv run pytest agents/spec -q -m "not integration and not e2e and not live"

Run started about 23:09 UTC, output in `/tmp/claude-0/s/215596029020/scratchpad/spec-tests/pytest.log`, timeout 900 s (15 min, per the brief). Result: see the line below.

RESULT: ran to the end, inside the 15-minute limit: `1289 passed, 1 skipped in 764.98s (0:12:44)`, exit 0. The skip is `agents/spec/tests/derive/test_facts.py:130` ("no complete Research run on disk"). Nothing was marked live. The suite proves the code and its offline stand-ins; it does not prove answers from a model.

### 5.2 The command that makes records.json

There is no command in `bookcli.py` that makes `records.json`. `bookcli.py` only reads: `book show`, `book why`, `book trace`, `book take-back` (`bookcli.py:124-137`). Its `read_book()` loads `book/records.json` (`bookcli.py:39-43`).

The command that makes it is the bench run (SEEN `agents/spec/src/mde_spec_agent/__main__.py:323-349`, `_cmd_run` at `__main__.py:167`, `service.run_to_end(...)` at `__main__.py:215-223`):

    uv run python -m mde_spec_agent bench run --input <compass-export.json> [--research <research.json>] [--no-research] [--offline] [--only SCR-001,SCR-002] [--from-run <run>]

The last step, `book_print`, writes the folder and `records.json` (`lanes/book/step_print.py:74-88`, `write_book` at `step_print.py:52-60`).

### 5.3 The offline run I did

I ran the bench in mock mode on a scratch data folder, with no research:

    env -u LLM_MODE SPEC_DATA_DIR=/tmp/claude-0/s/215596029020/scratchpad/spec-bench-data \
      uv run python -m mde_spec_agent bench run \
      --input /home/user/men-gen/docs/compass/outputs/stand-in-package-small-laundry-room.json \
      --offline --no-research

Steps, as they happened:

1. The command printed `input`, `research: none`, `mode: offline`. No key was read; mock calls show `cost_micros=0` and `mode=mock` in the log.
2. It made 84 calls (trace: `84 calls, 0 saved before, 0 asked again, 0 flagged; 834509 tokens in, 111384 out, USD 0.0000`).
3. The run ended `approved`, with `gates: g2 approved (headless), look 2 taken as recommended`. The headless helper approved Gate 2 itself (`service.py:1652-1668`). So the run did not wait for a person.
4. `book show` printed: 12 screens (6 main), 8 paths, 30 rules; 12 sheets, 30 layouts, 3 looks; 7 things, 12 routes, 25 server calls, 169 names; 5 decisions, 5 open points; and `264 flagged`. The mock output is a stand-in, so the flags are a mock effect: each is "This line of the package is in no record", because the mock writes little. It shows the flag works, not the quality.
5. `book trace` printed the tree and per-call inputs. I summed the trace (`trace.jsonl`, kind `call`, 84 lines):

| Call | Calls | Input tokens in total | Max one call | Output tokens (mock) |
|---|---|---|---|---|
| `screen_works` | 36 | 512,274 | 24,188 | 33,315 |
| `screen_layouts` | 10 | 62,495 | 7,583 | 32,938 |
| `builder_check` | 3 | 42,562 | 15,694 | 18 |
| `paths` | 4 | 36,122 | 9,747 | 3,885 |
| `look` | 4 | 31,707 | 9,910 | 5,725 |
| `settle` | 2 | 30,064 | 15,548 | 7,143 |
| `judge` | 5 | 23,677 | 6,420 | 878 |
| `operations` | 2 | 20,396 | 10,242 | 3,559 |
| 11 other kinds (patterns, loosen, things, pretend_data, messages, look_ideas, words, ways, character, family_check, user_page) | 18 | 75,212 | 10,680 | 23,923 |

Totals: 834,509 input tokens, 111,384 output tokens. The input column is real: the code builds each input before the mock answers. The output column is mock. Routes: `deep` 60 calls, `standard` 24.

`screen_works` rounds: round 1: 10 calls; round 2: 6; round 3: 10; round 4: 10. So each screen gets up to four writing rounds here (repairs and the critic). Repairs are inflated by the mock: its answers leave holes.

6. The trace times are the mock's, not real, so they say nothing about a real run's time.

What I did not do: a run with research, a run with `--only` on a bigger input, and a run of a 60-screen input. The only packaged inputs in `docs/compass/outputs/` are the 12- and 26-screen stand-ins. I did not make a 60-screen input.

### 5.4 The 2026-12-25 and 2026-12-31 samples

- `stand-in-2026-12-25`: a real run of the book code with the answers written by a coding assistant ("STAND-IN" in its README). It shows the engine and printing work. It does not show what a model writes. Its `meta.only` is the seven screens SCR-001 to SCR-007; `meta.research` is `none`.
- `stand-in-2026-12-31/gym-classes`: written by hand (`make_book.py`), with the comment "This was written by hand as a STAND-IN. The Spec agent did not write it." It is not Spec output. It is a harness test book: 8 screens, 173 KB records. Do not use it as evidence of Spec.

---

## 6. Bugs

Worst first. Each is SEEN unless marked.

### B-1201. The sheet limit measures prose, not the file the worker reads

`lanes/book/maker.py:47-58`: `told()` counts characters only in strings with a space, and skips names, numbers, tables' keys and layouts. The limit says "a sheet with its look, rules and server calls has to fit into the portion of one worker" (`book-limits.yaml:48-49`). In the sample the main sheet SCR-001.md is 68,340 characters (`works/screens/SCR-001.md`), against a limit of 26,000 prose characters. The check passes while the file is 2.6 times the limit. This is the mechanism behind G-1201.

### B-1202. The headless helper approves Gate 2 and writes "approved"

`service.py:1652-1668`: `run_to_end` approves G1.5 and G2 itself, and acknowledges blocker checks in the gate record. The run prints `approved`. Anyone who reads that line as a person's yes is wrong. Only a test helper should do this. Keep, but name it in the morning test.

### B-1203. Doc drift: the design says Verify runs at the end of the book

`docs/frontend-engine/AGENT-3-DESIGN.md`, section 9, last line: "PRINT (code) -> Verify, exact gaps come back, at most 2 rounds -> second yes". The book pipeline does not run Verify: `run/pipeline.py:75-89` (BOOK_LAYOUT ends with `book_print`), `service.py:1049-1050` (book runs use `build_book_pipeline`). `docs/packages/spec-agent.md` says so correctly ("a book run skips it"). This is the design page that is stale. See G-1204.

---

## 7. Prompts likely to fail on a small model

The morning test sends every route to `claude-haiku-5-5` (the brief's `MODEL_ROUTES`). These are the risks I see from reading. None is measured.

| Prompt | Size (system and user, bytes) | Why it may fail on a small model | Proof |
|---|---|---|---|
| `screen_layouts` | 12,252 + 992 (55 lines of rules) | The second writing has a patch protocol: single rows, whole layouts, "mend only this", "a piece that is placed again leaves all its old places". A small model may mix the rules and leave places that break the zones. Validators `layouts_fit` and `components_asked` would then ask again (GUESS on the behaviour). | SEEN `lanes/book/screen_layouts/system.jinja:1-16` |
| `screen_works` | 9,871 + 1,668 | Many row kinds (`ModeRow`, `PartRow`, `InputRow`, `ActionRow`, `OtherWayRow`, `MomentRow`, `LineRow`, `TestRow`), each with about 10 to 20 fields, flat, with `from_lines` and `origin`. Flat JSON with many nullable fields is hard for a small model to keep complete. Its answer for a long sheet can be cut (the cut-off path, `engine.py:107-112`). | SEEN `screen_works/schema.py` |
| `look` | 7,376 + 1,386 (143 lines of schema) | Colours with exact hex values for light and dark, fonts with points, pairs, motion, spoilers. Numbers must match a palette (validator `can_be_built`). A small model drifts in hex or contrast. | SEEN `look/schema.py` |
| `operations` | 387 + 2,290 | The system prompt is tiny; the user input carries 17 lists. The rules sit in the user block. GUESS: it works, because the schema is simple. | SEEN |
| `judge` | 8,248 + 377 | Four tests and a verdict per item; long system prompt. Likely OK on a small model. | SEEN |

Not a finding yet. I would check these in the morning test by reading the first failing call of each (see 09-morning-test.md).

---

## 8. Findings (block 12)

### G-1201 · Main screens do not fit one worker: builders lose layouts or paths

| Level | Agent | Needed by | Kind | Size | Proof |
|---|---|---|---|---|---|
| MUST | 3 | apps with main screens whose sheet is large (sample: 3 of 7 main screens) | FIXED | M | SEEN |

- Missing: a main screen's sheet and its layouts fit one worker's 28,000-token portion only by dropping parts. Spec writes a sheet that is bigger than the portion can hold with its look and paths.
- Proof: `build/plan.json` workers W22 (`SCR-001`, `left_out: ["other layouts"]`, `step: shows`), W23 (`SCR-001`, `left_out: ["paths"]`, `step: does`), W26, W27 (`SCR-003`), W28, W29 (`SCR-007`); flags B-19 in `records.json` `flags` (6 entries); sheet sizes `works/screens/SCR-003.md` 69,376 chars, `SCR-001.md` 68,340, `SCR-007.md` 66,464; W22 reads only layout A of three (`looks/screens/SCR-001.md`, `only: ["A"]`). `plan.py:240-272`.
- Harm: the builder of SCR-001 (`Bread for tomorrow`) is handed layout A only. The free half promised "choose one of three" and "none is the default" (`docs/frontend-engine/AGENT-3-DESIGN.md`, section 11, and `START.md`). A builder with one layout and no paths builds the main screen the one way, and it may build the "back to the plan" path wrong, because the path that brings the user there is not in its read. At 60 screens with several large main screens, this repeats. Only the flag tells the lead.
- Filled by: Agent 3, by work out by code. Shorten the sheet to fit with its look (one prose budget counted in bytes, see B-1201) and split the sheet by section per worker. No question to the user.
- Simplest fix: (a) make the sheet limit count the file bytes or the portion tokens, not prose (B-1201); (b) when a main sheet is over budget, split it by `what stands there`, `buttons`, `states` across workers instead of dropping layouts; (c) make a worker's read of "layouts" at least the chosen layout plus one short summary of the others.
- Cost: no questions; no model calls added (the same calls, shorter output if the sheet prompt states the budget); time: a change in the limit and in the plan (small); context: a smaller sheet or more workers (about one more per big screen, GUESS).
- My decision: MUST. Fix before the test: the limit (B-1201) first, then a per-section split. Downgrade test: a team would need this, since the builder of the front screen is the one the user sees first.

### G-1202 · Above 60 screens Spec refuses; 120 is not possible today

| Level | Agent | Needed by | Kind | Size | Proof |
|---|---|---|---|---|---|
| MUST | 3 | apps above 60 screens (the 120 case) | FIXED | L | SEEN |

- Missing: an area-by-area split of the book: several books that share one backbone and one set of looks, each with at most 60 screens, so that one app can be built by agent 5 as one product.
- Proof: `packages/spec-core/src/mde_spec_core/data/book-limits.yaml:17` (`screens_max: 60`); `lanes/book/sorting.py:16-21` (the refusal and the comment "AREA BY AREA comes here later"); `service.py:624-625` (refused before any money is spent); `book-limits.yaml:18` (`area_screens_max: 12`, "more screens than this make one order of server calls too long to be good"). The old pack path has an offline test with a 140-screen preset (`agents/spec/tests/derive/test_synthetic_budget.py:14`, `agents/spec/tests/run/test_pipeline_code_only.py:82`), so the old path is not capped at 60 in the code. That path is not the book.
- Harm: an owner who asks for 120 screens gets "This app has 120 screens; one build book holds at most 60." Nothing is built. If someone switches to `SPEC_BOOK=off` to get past it, they get the older pack without looks choice and without the book's checks. For a 60 to 120 app, a wrong result is the absence of a product, not a wrong button.
- Filled by: Agent 3, by work out by code: cut the package into areas by its screens' families and `FLW` paths, one backbone (things, routes, names, looks) for all areas, one book per area, one check of names across areas. No question to the user, except one: whether an area is a separate build or one run.
- Simplest fix: the comment in `sorting.py:19-20` describes it. Smallest step: two areas of up to 60 screens, sharing the names book from the first area's `names`.
- Cost: no questions; model calls about the sum of two books plus the shared backbone once; run time roughly the sum of the two books (GUESS); context: each area's worker reads the shared start page.
- My decision: MUST for 120, not for 20 or 60. Ask the lead whether 120 is needed in the first release. If yes, this is the largest item in the report.

### G-1203 · No agreed reading path between Spec and agent 5

| Level | Agent | Needed by | Kind | Size | Proof |
|---|---|---|---|---|---|
| MUST | 3 and 5 | every app | AGENT 5 DECIDES | S | SEEN |

- Missing: a decision on what agent 5 reads. Today the harness reads `records.json` and renders its own context per group and per screen (`harness/src/context/group-block.ts:39,70,75`, `harness/src/intake/read-book.ts:18,26`). Spec writes a plan (`build/plan.json`) with each worker's reads and token count, and 2.1 MB of portions. The harness code does not read them (no hit for `portions`, `plan.json` or `chosen.json` in `harness/src`).
- Proof: `harness/src/intake/read-book.ts:18,26`; `harness/src/context/group-block.ts:70,75`; `harness/src/context/app-block.ts:59`; `agents/spec/.../build/plan.json` in the sample (30 workers, each with `read`, `tokens`, `left_out`); `packages/spec-core/src/mde_spec_core/book/print_start.py:39` (START.md tells the builder to write `build/chosen.json`, and no code in the harness does).
- Harm: the token guarantee (28,000 per worker, `plan.py`) is not enforced where the harness builds its context. A group context at 60 screens may be larger than the plan says. The look choice in `build/chosen.json` may never be read, so the builder may not keep one look across screens. Both are INFERRED from the code paths, not measured.
- Filled by: Agent 5 decides; agent 3 then prints only what agent 5 reads.
- Simplest fix: agent 5 states in its design either (a) "I read records.json and build my own context, with a budget", and Spec drops the portions and the plan (C-1202), or (b) "I read the portions", and the harness reads `build/plan.json`. Then one of the two paths is kept.
- Cost: none in questions or calls; one decision; a change in the harness or in Spec's print step.
- My decision: MUST, decide before the test. My own recommendation: (a), because the harness already renders from records, and it is the one path that is tested in code.

### G-1204 · Verify is not in the book path; the design says it is

| Level | Agent | Needed by | Kind | Size | Proof |
|---|---|---|---|---|---|
| WORTH IT | 4 (and 3) | every app | FIXED | S | SEEN |

- Missing: a decision on whether Verify checks the book. The book checks itself (20 checks, the critic, the judge: `docs/packages/spec-agent.md`, "What agent 4 has to check in the new book"). Verify (agent 4) is not called. The design page says it is (`docs/frontend-engine/AGENT-3-DESIGN.md`, section 9). The old pack did run Verify in its "Thorough with Verify" live run (`docs/spec-agent/README.md`).
- Proof: `run/pipeline.py:75-89` (no verify in BOOK_LAYOUT); `service.py:1049-1050`; `service.py:1122` (the old path's "not run" message); no import of `mde_verify_agent` in `agents/spec/src` (grep finds nothing, SEEN).
- Harm: a book with a hole that its own checks miss goes to agent 5 with no second reader. The screens are then built with that hole. Example: a button whose server call is in no `contract.yaml` entry; the book's check catches most, not all.
- Filled by: agent 4 decides; agent 3 wires it or not.
- Simplest fix: say in the design that Verify does not read the book (and keep the book's 20 checks), or add one call after `book_print` that reads `records.json` and returns exact gaps for one repair round.
- Cost: with the second option, one extra model call that reads the whole book (its size is not measured; the 60-screen book is probably too big for one call, GUESS), plus one repair round.
- My decision: WORTH IT. Decide in the report. I would drop Verify for the book, not wire it, until the book has run with a real model once.

### G-1205 · The cost and time of a 60-screen book are not known

| Level | Agent | Needed by | Kind | Size | Proof |
|---|---|---|---|---|---|
| WORTH IT | 3 | apps above 20 screens | FIXED | S | INFERRED |

- Missing: a measured number for one real book of 20, 60 screens, with a real model. The owner's cap is USD 5.00 and the tripwire is USD 4.50 (`config.py:32-33`), and a tripwire stop ends the run `partial` (`orchestrator.py:171-187`).
- Proof: `config.py:32-33`; the offline trace of 84 calls (section 5.3): 834,509 input tokens for 12 screens. The gateway prices (`packages/llm-gateway/src/mde_llm_gateway/pricing.yaml`, Haiku 5.5 row: input 0.10 and output 0.50 USD per million tokens, above 100,000 prompt tokens 0.50 and 2.50) are the only price evidence. Calls in the offline trace reach 24,188 input tokens, so none reaches the long-context rate.
- Harm: a 60-screen run may stop at the tripwire with the last waves missing, and the owner learns it after the money is spent. The design's own estimate (USD 2 to 3 for 60 screens, `AGENT-3-DESIGN.md` section 11) is not measured.
- Filled by: work out by code. A module `agents/spec/src/mde_spec_agent/views/book_estimate.py` exists that estimates a book's calls and tokens; I did not open its output or run it.
- Simplest fix: run that estimate for 20 and 60 screens before the test, and compare it with a real run of the 20-screen case.
- Cost: no model calls for the estimate; for the real run on 20 screens, see 09-morning-test.md.
- My decision: WORTH IT. GUESS: 170 to 270 calls and about USD 0.5 to 1 at Haiku list prices for 60 screens, if the routes are Haiku. The number is a guess.

### B-1201 · The sheet limit measures prose, not the file

| Level | Agent | Needed by | Kind | Size | Proof |
|---|---|---|---|---|---|
| WORTH IT | 3 | apps with large main screens | FIXED | S | SEEN |

- Missing: a check on the size of what the worker reads.
- Proof: `lanes/book/maker.py:47-58` (`told`), `packages/spec-core/src/mde_spec_core/data/book-limits.yaml:48-52`, `works/screens/SCR-001.md` 68,340 characters.
- Harm: a main sheet passes the check at 26,000 prose characters while the file is 68,340 characters. G-1201 follows. Level note: I first wrote this as MUST and downgraded it: the fix is cheap and G-1201 is the MUST that it enables.
- Filled by: agent 3, by work out by code.
- Simplest fix: count the characters of the whole sheet's text, or the portion tokens of what the worker reads, against the limit; set the limit so that the main sheet fits with its look.
- Cost: no questions or calls; a sheet is shorter, so output tokens drop.
- My decision: WORTH IT, as the prerequisite for G-1201.

### B-1202 · The headless run writes "approved" and acknowledges blockers

| Level | Agent | Needed by | Kind | Size | Proof |
|---|---|---|---|---|---|
| WORTH IT | 3 | the morning test | FIXED | S | SEEN |

- Missing: a visible marker in the summary that the gate was not a person's yes.
- Proof: `service.py:1652-1668`; the offline run printed `gates: g2 approved (headless), look 2 taken as recommended`.
- Harm: someone reads "approved" in the test log, and the book is taken as approved, though no person looked at the looks or the blockers.
- Filled by: agent 3, by work out by code.
- Simplest fix: print `WITHOUT A PERSON'S YES` on the summary line for the headless path.
- Cost: none.
- My decision: WORTH IT. Small.

### P-1201 · Make the second-writing rules of screen_layouts simpler

| Level | Agent | Needed by | Kind | Size | Proof |
|---|---|---|---|---|---|
| WORTH IT | 3 | every app with a second writing (most, GUESS) | FIXED | S | SEEN (prompt) / GUESS (behaviour) |

- Missing: nothing. Too much in one prompt.
- Proof: `lanes/book/screen_layouts/system.jinja:1-16` (the patch protocol: single rows, whole layouts, "mend only this", row placement rules).
- Harm: a small model may mix the patch rules and return a layout with a piece in two places or with no place. Validator `layouts_fit` asks again; after the re-ask the layout is flagged or replaced by the fallback (the `fallback` of `maker.py`, `engine.py` docstring line 10: "a flagged baseline from the package lines").
- Filled by: agent 3, by changing the prompt.
- Simplest fix: in the second writing, always return the whole layout for each letter asked (no single rows). The output is longer (cap 32,000 already), and the patch protocol goes away.
- Cost: more output tokens for the second writing (the reason for the cap); no questions; no calls.
- My decision: WORTH IT. Test first with Haiku on one screen, then decide.

### C-1201 · Keep lines and not_needed out of the handoff copy

| Level | Agent | Needed by | Kind | Size | Proof |
|---|---|---|---|---|---|
| WORTH IT | 3 | every app | FIXED | S | SEEN |

- Missing: nothing. `records.json` carries 16 percent (`lines`, 339 KB) and 2 percent (`not_needed`, 44 KB) that agent 5 does not read (`harness/src/intake/book-schema.ts:99` types them as loose rows, and no harness code reads them).
- Proof: `packages/spec-core/src/mde_spec_core/book/book.py:82-83`; `harness/src/intake/book-schema.ts:99`; `lanes/book/why.py:72` (the `book why` command reads `lines`, so it must stay in the run folder).
- Harm: none for agent 5 today. Cost: a larger file to read and to hash. This is a cut, not a gap.
- Filled by: agent 3.
- Simplest fix: write `lines` and `not_needed` to a sidecar file `trace/lines.json` in the run folder, and keep `records.json` for the handoff. `book why` reads the sidecar.
- Cost: none.
- My decision: WORTH IT. Cut.

### C-1202 · Drop the portions if agent 5 reads records

| Level | Agent | Needed by | Kind | Size | Proof |
|---|---|---|---|---|---|
| WORTH IT | 3 | every app | AGENT 5 DECIDES | S | SEEN |

- Missing: nothing. `build/portions/` (2.1 MB, 30 files) and `build/plan.json` are copies of the printed files, and no harness code reads them. Keep them only if G-1203 chooses option (b).
- Proof: sizes in section 1; `grep` for `portions` in `harness/src` finds nothing (SEEN).
- Harm: none for agent 5 today. Cost: the disk and the time to print them.
- Filled by: agent 3, after G-1203.
- Simplest fix: if G-1203 chooses (a), stop writing `build/`. The printed `works/`, `looks/` and `words/` can stay as the owner's reading copy, not the handoff.
- Cost: none.
- My decision: WORTH IT, after G-1203.

### C-1203 · tests.md duplicates records.works[].tests

| Level | Agent | Needed by | Kind | Size | Proof |
|---|---|---|---|---|---|
| WORTH IT | 3 | every app | FIXED | S | SEEN |

- Missing: nothing. `tests.md` (88 KB) holds the same "given, when, then" as `works[].tests` and the paths. No harness code reads `tests.md`.
- Proof: `harness/src` has no hit for `tests.md` (SEEN); `records.works[].tests` in the sample (`book-schema.ts`, `tests` field).
- Harm: none for agent 5. Cost: 88 KB of duplicate text, one more file to keep in step.
- Filled by: agent 3.
- Simplest fix: print `tests.md` only for the owner, or drop it.
- Cost: none.
- My decision: WORTH IT. Cut.

### I-1201 · One file per screen instead of two workers per screen

| Level | Agent | Needed by | Kind | Size | Proof |
|---|---|---|---|---|---|
| IDEA | 3 and 5 | apps of 40 screens and more | AGENT 5 DECIDES | M | GUESS |

- Missing: today a screen is read by two workers (`shows` and `does`, `plan.json` W16 to W29). One file per screen with its sheet, its layouts and its touches, and one path file, would give one worker per screen.
- Proof: `build/plan.json` (two workers per screen in the sample).
- Harm if not done: none that we can see. Cost: more workers, more repeated reads of the global start page (START.md, behaviour, look-1: about 9,000 tokens each worker in W00 to W02).
- Filled by: agent 3.
- Simplest fix: print `build/screen-SCR-###.md` with the parts a worker needs, once, from the same records.
- Cost: more disk; no calls.
- My decision: IDEA. Find out: count tokens per screen file for the 7-screen sample, and compare.

### I-1202 · Look memory across books

| Level | Agent | Needed by | Kind | Size | Proof |
|---|---|---|---|---|---|
| IDEA | 3 | every app | FIXED | S | SEEN |

- Missing: nothing known. The run folder keeps `looks-memory.jsonl`, so later books avoid the same look (`config.py:42-44`). Whether it helps is unknown.
- Proof: `config.py:42-44`; `looks-memory.jsonl` in the offline run folder.
- Harm if not done: apps look alike across users (GUESS).
- Filled by: work out by code.
- Simplest fix: measure how often two books in a row pick the same look, from the memory file.
- Cost: none.
- My decision: IDEA. Find out after a few real runs.

---

## 9. Not checked

- The real model's answers: nothing here runs a real model.
- A run with research: the samples and the offline run had none.
- A 20-screen or 60-screen book: I did not make an input of that size. The offline run used 12 screens, the sample 7 written of 30.
- Whether the harness's own group contexts fit the 28,000 budget: I read the code, not a run of the harness.
- The output size of a real `screen_layouts` call: the mock output is not real.
- The 35 record keys' schemas beyond the checks I opened.
- Look memory across runs.
- Old pack path (`SPEC_BOOK=off`) quality: not in scope.
