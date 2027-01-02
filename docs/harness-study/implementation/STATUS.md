# Status of the coding harness

## Phase 6: the first real app, 2027-01-02 (cloud, Meta's models)

**App generation works up to a tapped and working app of 6 screens.** The whole account, item by item, with the cost and the owner's commands: [PHASE-6-REPORT.md](PHASE-6-REPORT.md).

| | Seen with a real model |
| --- | --- |
| Book to screens, nobody helping | 6 of 6, no placeholder, 33 minutes, USD 0.63; with review and journeys 57 minutes, USD 1.03 |
| The app in a browser | 25 of 25 screens and states, light and dark; 8 of 8 journeys |
| Preview, database, restart, going back a version, three wishes | on the run before it, which was repaired while it ran |
| **Not seen** | one untouched run to the very end; a text, a colour and a new field by chat; an app with a sign-in; more than 8 screens; a phone |

## Phase 1 of five: context, 2027-01-01 (Mac, Claude)

No model call was made. 1107 unit tests passed, 31 skipped, 1 failed (a gate test that waits 8 seconds, on a busy machine; passed 3 of 3 alone). Types and layers clean.

| Change | Proof |
| --- | --- |
| A screen worker opens with about 14% less: 51,100 tokens on Box by Box, 65,800 on Morning Bread (was 59,600 and 75,300) | measured, [context-strategy](../analysis/context-strategy.md) |
| A kit of 30 or more components is no longer cut off in what workers see; it is read by the TypeScript compiler | unit tests |
| Workers are told not to read the whole book; one read of a file is at most 24 KB, of the book 6 KB; rules, calls and data workers are shown their files | unit tests |
| A fresh conversation is told what the earlier one read and searched | unit tests |
| Each job's opening size has a limit a test holds | unit test |

**Not seen:** whether workers now re-read less, and whether quality holds. Only a real model shows that (Phase 5).

**Weak spot:** a screen worker opens at 58,000 to 73,000 tokens with its tools, and Haiku's price is five times higher once a request passes 100,000. A rich screen may pass it.

## The five phases (owner, 2027-01-01)

1. **Context:** done, above.
2. **The whole flow, with the practice model:** book, screens, preview, change requests, Build backend, database. Done when one 20-screen build runs to the end and changes land.
3. **Premium look:** kit on HeroUI Native, motion, transitions and gestures, chart, map and drawing parts, pictures and fonts, the Expo and Callstack skills and a short anti-slop list. Done when the owner calls one sample screen premium.
4. **Plug-ins and watching:** MCP tools, libraries and skills added by settings, tracing and quality checks. Done when a worker uses an MCP tool in a test.
5. **Real testing:** the gym app end to end, then a 10-screen golden app with test data and a pass list (the harness is fixed, not the app), then a phone.

Phase 5 needs real model money beyond the repository's USD 8 ceiling (a guess: about USD 30), which only the owner raises.

## Before the phases: what blocked a real run, 2027-01-01

No model call was made. 1099 unit tests passed, 31 skipped, 1 failed (the memory limit on a busy machine; passed alone). Types and layers clean.

| Blocker | Now | Proof |
| --- | --- | --- |
| Haiku ran out of room | its conversation may grow to 200,000; Haiku writes most jobs, Sonnet the consistency work (D-499) | unit tests; not yet run live |
| Design decisions were lost | every later worker reads them | on the stopped gym build: 7 decisions, about 2,000 tokens |
| The browser preview was flat | gradients and blur are drawn, also in the screenshots | seen in a headless browser on a test screen; not on a phone |
| Keys in the repository's `.env` were not found | read after `harness/.env` | `models` shows the Anthropic and picture keys |

## First run with a real model, 2027-01-01 (Mac, Claude)

**Today's measure (estimates):** about 90% written, about 40% seen working, 0 of the 6 "version one is done" points.

- Offline on the Mac: types and layers clean, 1095 unit tests passed, 31 skipped, 1 failed (the memory limit, on a loaded machine; it passed when run again).
- **Mac bug fixed:** the safety box allowed a local socket only in the first of its folders, so the app server never started and no live build got past phase 1.
- Gym classes, with the three job levels set to Sonnet, Sonnet and Haiku: look, rules, demo data, server calls with their tests, and the component kit were written and published. 199 model calls, none failed, USD 4.43. Stopped at the money cap while improving the kit. **All 8 screens are still placeholders.**
- With Haiku in every job the rules worker never wrote: its room (100,000 tokens) filled while it read, and each handover ended as a failed try.
- Not tried: screen writing, review, changes, database switch, phone.

## Night run in the cloud, from 2026-12-30 (Linux, no key)

**Today's measure:** the written part is nearly complete (what is still missing is listed at the end of [LANE-2](LANE-2.md)). Seen working with the practice model: from the book to the first preview, on one app, with 2 of 20 screens real and 18 placeholders. The 12 build steps of the estimate below were not recounted: no list of them was found. No real model, no Mac, no phone.

| Phase (START-HERE) | State |
| --- | --- |
| 1 Green ground | **passed**: types, layers, 1094 unit tests, 33 skipped |
| 2 One app opens | **passed**: the reference app builds, serves, 14 browser tests pass; screens in `shots/reference-app/` |
| 3 Every screen opens | **passed**: all 35 routes of the three books open with a clean console (placeholder pages) |
| 4 One whole build | **reached, not fully proven**: a clean Box by Box build got to the first preview (one resume after a memory kill). `practice-build.test.ts` has not run to its end |
| 5 Changes land | not tried |
| A One key is enough | **passed offline**: unit tests with a fake env; no real call |
| C Second sample app (gym classes, 8 screens) | book passes `check` and phase 3; the practice build stops at the shared parts (the practice script skips the sign-in call tests) |
| 6 Database switch | **passed**: 6 of 6; the store also passes on PostgreSQL 16 (80 tests). The backend step of a build is fixed; no whole build has gone through it |
| D (unwritten items) | written by the second session: `LANE-2.md` |

Everything below is older: the state at the 02:30 stop of 2026-12-27, and the note of 2026-12-31.

## At the start of the night run (2026-12-27 to 2026-12-31)

**In one line:** every part of the harness is written and pushed, most parts pass their own offline tests, but no screen of a generated app has been seen working in a browser yet, no app has been built from start to end, and no real model has ever answered.

## Measured on 2026-12-31, on a quiet Mac

Type check clean, layer check 0 problems. Unit tests: 678 pass, 3 fail, 7 skipped (`changes/wishes` failed gate and undo; `generators-data` upgrade steps use `structuredClone`; `intake` B17). Database switch (`tests/integration/backend-join`): 2 pass, 2 fail (moving the data, same answers from both stores). The other whole-pipeline tests were stopped on the owner's word and have not run.

About 85% of the fourth design is written and about a quarter of its 12 build steps has been seen working (an estimate). None of the five "version one is done when" points is met. The tables below are from the 02:30 stop.

Later the same day: practice mode no longer needs the macOS box on a system that has none (D-453; not run on Linux). **What to do next is [START-HERE.md](START-HERE.md)**, which replaces the list at the end of this page.

## At the 02:30 stop

Branch: `claude/harness-study-implementation-33189d` (not merged to `main`). Code: `harness/`. Plan and folder map: [PLAN.md](PLAN.md). How to run it: `harness/README.md`.

The type check of the whole harness project passed at 02:27, and the layer check has 0 problems.

## What was seen working

| Part | What ran | Result |
| --- | --- | --- |
| Intake (reads the book) | both sample books | Box by Box: 20 screens, 46 calls, 0 unresolved references. Morning Bread: 7 of 30 screens written in the book, 68 lines listed as not built |
| App model | check, operations | 0 findings on both books, 99 tests; every one of the 40 operations has a yes case, a refusal and a repeat, and 250 random calls keep the model clean |
| Generators | both books, twice | same bytes each time; Box by Box 165 files generated and 103 starter files, Morning Bread 135 and 98; 37 tests; all book formulas give their example's result |
| Type check of a generated app | both books | down to 4 errors at 02:13, all waiting for server files that were still being written |
| Web export of a generated app | Box by Box | builds, 4,258 modules, 4.6 s in Metro, in a scratch copy with two patches that have since gone into the template |
| Runtime, app side | plain logic | 42 tests (calls, repeat lock, late answers, shared state, session) |
| Runtime, shell | plain logic | 23 tests (moving, words, links) |
| Database store | PGlite | 20 tests on generated tables |
| Trials (build, open, photograph) | small fixture app, real Chromium | 8 tests |
| Models and runner | practice model, both real vendor adapters behind a fake transport | runner 45 tests (endless loops, budgets, stops, broken answers), models passed on their own |
| Roles, sheets, skills | both books | 13 role texts, 19 skills, 15 tests |

## Found by the first real runs

- **No generated screen has been seen working.** Box by Box was exported, served and opened in Chromium at 02:27: all four addresses tried showed the app's own error page. That export was older than the fix below.
- Every screen of a real build showed the error page: the React Compiler did not recognise a store method called `use()` as a hook. The fix (`useValue`) is in the template since 02:26 and its unit tests pass, but no screen has been seen opening with it yet.
- The web player for Lottie animations was missing, so no app could be exported. Added. Its engine is served from the app itself, not from a public server.
- Metro's shared cache can carry one copy's screens into another copy's export. Every app folder needs its own `MDE_METRO_CACHE`.

## Not proven, and nobody should assume it

1. **No real model.** Prompts, sheets, costs, cache use and vendor error texts are untested against a real answer.
2. **No complete build.** The conductor, gate, checks, tools and practice answers have not taken one book from start to finished app together.
3. **No phone.** Nothing ran on an iPhone or Android device or simulator. The phone build always answers "did not run".
4. **No Postgres server.** The database store opens PGlite only.
5. **The whole unit suite in one run.** The Mac was at a load of 36 to 171 with everyone working; the parts' tests ran one by one.
6. **Production bundle.** A whole export of Box by Box with no mode set holds no demo panel or test switch; one with the mode exactly `production` was only checked in four files.

## Known gaps

- **Fonts:** a look's font without a font file is drawn with the phone's own letters, with a warning (3 families in Box by Box, 2 in Morning Bread).
- **Example data:** the "full" set is thinner than the design wanted; recipes in the book are prose.
- **Partial books** are accepted with a warning. Design 2.4 says they block. The owner has to choose.
- **Intake checks** B21, M6, M8, font licences, free memory and the build lock answer "did not run".
- **Intake tests are not green:** the last full run on the overloaded Mac gave 29 passed and 8 failed; 4 were time limits, the cause of the other 4 is unknown. Run them first: `node_modules/.bin/vitest run --project unit --testTimeout 90000 tests/unit/intake`.
- **Generators and app model** were changed after their last full test run. Run `MDE_SAMPLE_MODELS=<two model files> node_modules/.bin/vitest run --project unit tests/unit/generators-data tests/unit/app-model`.
- **Generated rule tests** load, but all are skipped as waiting until a worker writes the rules.
- **Generated kit tests** have never run under Jest; the base components have never been drawn in a browser or on a phone.
- **Phone abilities** calendar, biometrics and keep-awake have no library and answer "not available".
- **Base components** use React Native's own Modal for sheets; TrueSheet, sonner and HeroUI Native are not used.
- **Sheet size:** a Morning Bread screen starts at up to 73,500 tokens; the design guessed 50,000 to 65,000.
- **`hono`** is 5.0.6 in `harness/` and 5.0.5 in `harness/template/`: pnpm's 24-hour release-age rule refused 5.0.6 in the template. Bring `harness/` to 5.0.5 or wait a day.
- **`harness/tests/unit/base`** is left out of the harness type check, because it pulls in the phone app's types.

## State of the joining parts, from the builders' last messages (02:22 to 02:26)

| Part | Works | Not proven or missing |
| --- | --- | --- |
| Compose | starts in practice mode with all real parts, serves the page, closes cleanly; 18 tests | a real practice build reached phase 1 (skeleton) after 33 seconds and was still there at 86 seconds, when its time limit ended it: hanging or only slow is not known; no task, publication or preview seen; the phase 7 join has never run |
| Conductor | a pretend build of 8 screens (fake neighbours) finishes through phase 7; killed after each of saves 1 to 133 it recovered | the failure at save 134 is fixed; on the final code only a sample of about 24 save points was run (`KILL_STEP=1` runs all); never run with the real gate, tools and runner; not built: gallery review of the kit, holding off Mac sleep, a block when harness or book versions change; no test for cancel, restore and "change the look" |
| Gate | 23 tests on the real workspace with real git, all 7 crash points | state, trials, checks and generators are fakes in those tests; preview server is not restarted when it dies |
| Checks | parse, types, house and book rules ran on a real app; 45 tests | **no complete check has passed yet**: lint and unit steps never finished on the overloaded Mac (load or a real hang, not known), and the gate needs them |
| Tools | all 18 exist, 49 tests; the sandbox stopped a forbidden write | most ran only against fakes, `try`, `tap`, `logs` have no test; picture search was never called for real; the runner does not call the tools' `prepareArguments` yet (`src/runner/tools.ts:30`), so small slips in a model's edit call are refused instead of repaired; a Pexels key that is only in `.env` may be missed |
| App server | 35 tests; starts on both generated sample apps and loads all four demo sets | real handlers, file upload, payment and push stand-ins; no tunnel key |
| Trials | exported and served a real app; found the useLook crash | no route has been seen opening cleanly after the fix |
| Test kit and reference app | server tests pass, types clean | of its 14 browser tests 2 failed on an export older than the crash fix, the others did not run |
| Practice answers | write a parsing file for every task of 13 roles | cannot judge, and cannot repair a fault in their own files |
| User changes, phone | 42 tests with fakes; a change that removes stored data always asks | nothing with the real gate |
| State, workspace, config | 31 tests; `kill -9` lost nothing promised; the sandbox refused outside writes, `.env` reads and outside connections | the Linux lock; the web export inside the sandbox |
| Page and commands | page seen in Chromium at two widths, light and dark; `check` runs on a real book | `build`, `resume`, `wish`, `restore` against the real conductor; "point at something" has no other side in the app |
| Database join (phase 7) | the store itself; three `kill -9` in the middle of writing lost nothing confirmed; the same key sent twice gives one row | four proofs have no runner (contract_memory, contract_pg, calls_pg, restart_killed), so the switch refuses. The store passes all 18 shared contract cases and 3 migration tests on PGlite. Not proven: `tests/integration/backend-join.test.ts` (moving the data, comparing answers, switching) |

More known faults: `template/runtime/shell/screenRoute.tsx:44` fails the type check (TS2352) once a worker has written `shared/rules/index.ts`, so a practice build will probably stop there; `say('x.count')` with plurals is a type error, because `WordKey` lacks the plain key; picture addresses in an exported app contain this Mac's folder names, so do not put a preview online yet.

## Decisions waiting for the owner

1. **Partial books:** accept with a warning (as built) or block (design 2.4)?
2. **Same key sent twice with different values:** the server answers `not_valid`; design 3.5 says to repeat the first answer.

## What to do next, in this order

1. On a quiet machine: `cd harness && pnpm install && (cd template && pnpm install)`, then `pnpm typecheck` and the unit tests; fix what is red.
2. Find out why phase 1 of a practice build does not end: `node src/cli/main.ts build <book> --allow-unverified-hash`, then `logs/build.jsonl`. First suspect: the lint and unit steps above.
3. Make one complete check pass on the reference app (lint and unit steps inside their time limits).
4. Make a new export of Box by Box (the crash fix is newer than the last export), open it in the browser and go through its 20 screens.
5. One complete build of Box by Box in practice mode (`LLM_MODE` not set).
6. Only then one small live run with a key and `LLM_MODE=live`.
