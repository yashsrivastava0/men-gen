# Decisions and names

Every chapter of this design follows this page. Where a chapter and this page disagree, this page wins, and the difference is a fault to fix. **All of it is a proposal; nothing is built.**

## 1. Words used everywhere

| Word | Meaning |
| --- | --- |
| harness | our program, in TypeScript, that turns a build book into an app |
| book | agent 3's build book: `records.json` and the pages around it |
| app model | `shared/model/`: one versioned working description of the app, `app.json` for app-wide parts and one file for each screen |
| template | the app skeleton every build starts from, with the **runtime** in it |
| runtime | the foundation every app shares, written once by hand; no model writes it during a build |
| build | one run that produces one app; it has a build ID |
| conductor | plain code that schedules all work. It writes no code |
| worker | one model conversation with one **role** |
| group | the 3 to 7 screens one screen worker takes; each screen is in exactly one group |
| journey | a path through screens in the book (`FLW-…`); it may cross groups. Journey tests follow journeys |
| task | one unit of work with a record |
| copy | its own local git clone of live, made for one task in `work/<task>/`, thrown away after. It has its own `.git`, so nothing run there can touch live's history |
| lease | the set of paths one task may write. No two running tasks hold the same path |
| trial | a copy built and served by itself, with its own server |
| gate | the serial step that moves finished work into the live app |
| live | the app the preview runs |
| shared revision | a whole number that rises with every publish that changes a shared part |
| fault | screen + check or test + file + symbol + error code |
| fault group | the same code, file and symbol, on any screen |

**Roles:** art-director, rules, calls, data, kit, example, screen, test-writer, reviewer, shared-fixer, fixer, editor, backend.

**Tools:** `read, grep, glob, edit, write, check, try, look, request, find_image, model_op, done, cannot, bash, tap, logs, ask_user, report`. `model_op` submits one named app-model operation; only the art director, the rules worker, the shared fixers and the editor have it. It runs in order, like `write`.

**Task statuses:** `pending, running, waiting, publishing, done, placeholder, failed, blocked, needs_user, cancelled`.

**Publication states:** `committed, activated, verified, recorded`, or `rolled_back` when activating or verifying fails: live moves back and the task returns.

**Shared parts:** `frontend/theme`, `frontend/kit`, `shared/**`.

## 2. Fixed shape

- **The base is Pi (the owner's choice, D-446).** Its own TypeScript project. Pi's loop (`@earendil-works/pi-agent-core`) and model library (`pi-ai`) installed at exact versions, inside a thin wrapper of ours. Pi's file-editing code is copied. Nothing else of Pi, Cline or OpenHands is taken as code.
- Plain files for harness state. No database for the harness yet.
- Generated app: Expo SDK 58, React Native 0.88, React 19.3, TypeScript strict, Expo Router, Uniwind, HeroUI Native as base (react-native-reusables if it fails on the web), Reanimated 4, Skia, TanStack Query, Zustand, React Hook Form, Zod. Server: Node 24, Hono 5, Zod; PGlite and Drizzle for the backend.
- Checks: TypeScript, ESLint, Jest with Testing Library (components, rules), Playwright (screens in the web preview), Vitest (server), Maestro (phone).
- **One server program from the first preview.** The demo and the backend differ only in the store.
- **The book outranks anything a model wrote.** Only a change the user asked for outranks the book. **For the look, the book only offers:** its chosen look is the start, and what the user approves at the example screens counts.
- **Code decides** what is done. A check that did not run is not a pass.
- **Nothing reaches the preview before it has been built and run.**

## 3. Scheduling and parallel work

- One task for each screen. A **group** has a shared group context. By the book's data, each screen is in exactly one group of 3 to 7 screens (fewer where the app or the leftovers do not allow 3; never more than 7).
- **Default: one screen of a group at a time**, so the number of screen workers is at most the number of groups. This keeps a group's screens consistent.
- **Up to 15 workers** is a setting (`workers.max`). It helps with many groups (40 to 120 screens), with test writers (which can run far ahead), call workers, reviewers and fixers. **Two lanes in one group** (two screens at once when neither opens the other nor reads what the other writes) is off until an experiment shows screens still fit together.
- Default `workers.max` is 6 for 20 to 25 screens.
- Every running task holds a **lease**. The conductor never starts a task whose lease overlaps a running one.
- A worker that is **waiting** on a request uses no model and does not count against `workers.max`; at most twice `workers.max` tasks are open.
- **Back-pressure:** no new screen starts while the trial queue or the shared-fixer queue is over its limit.
- One rate limiter for each vendor and model. On a "too many requests" answer the worker cap is halved; it rises by one after a calm period.
- **Warm, then fan out:** one worker first; the rest after its first words (Claude) or its first answer (others).
- Priority: a shared fault, then a request a worker waits on, then screens others wait for, then other screens, tests, reviews. Groups take turns.

- A user's change that still fails after its tries is **not published**: the working version stays, and the user is told in plain words. A working screen is never turned into a placeholder by a change.
- The editor never writes the tests of a screen it edits; the test writer does.
- A new library or native module is asked of the **operator** (the person who runs the platform), never of the app's user.

## 4. The shared fixer and shared changes

- Two **shared fixers**, one for each area at a time: **look** (kit and theme) and **behaviour** (calls, rules, demo data). Each takes **all** waiting requests of its area at once. It sees the earlier changes.
- The app model carries each call's store facts (unique keys, what deleting does, hard limits, what a second send does, refresh and time limit). Code fills what the book states; the rules worker fills the rest.
- **The app model is changed only by named operations** (add a field, add a call, change a colour …) that code checks and applies one at a time. Neither fixer holds it, so they cannot block each other.
- While screens are built side by side, a shared change may add or correct. It never renames or removes.
- Each shared change gets a **shared revision** and a note: what changed, what it **replaces** of what the worker was told before, and how to use it. A running worker hears it only when its job reads those folders, and never inside a change of the user.
- A worker's copy and its conversation are updated **only between turns, after every tool result of the last reply**, never while a tool runs. The note arrives as a system message where the model supports one there, else as a user message.
- Workers cannot write shared files, so an edit in flight cannot undo a shared change. The gate applies a task on top of the newest live app and checks again.

## 5. Tools and their order

- `read, grep, glob` from one reply may run at once.
- `edit, write, find_image, model_op` run one at a time, in the order the model gave them.
- `check, try, look, tap, bash, logs` start after the changes before them are finished.
- `request` runs alone. The copy is updated after the whole reply's calls have ended.
- `done` and `cannot` end the task. They run last; a call listed after them does not run and is told so.
- If Pi cannot do this for a mixed reply, the whole reply runs one at a time.

- **Deleting** a file is `write` with `delete: true`. Pi's copied `edit` has fuzzy matching; it is switched off.
- **Pictures** that `find_image` brings are saved by code, add-only, under `shared/demo/pictures/`, and go out with the task.
- At a limit without `done`, code runs `check` once and, if it passes, puts the screen in the gate queue as if `done` had been called.

## 6. Context and models

- One fresh conversation for each screen. **History is only added to.** Nothing earlier is edited, moved or removed.
- **Context budget:** before each request the harness estimates what is left: window, minus what the conversation holds, minus what the answer and its thinking need. Below the reserve, the conversation ends and a new one starts from a handover built by code. A provider's "too long" error is a harness fault, handled the same way.
- A change of model or reasoning level starts a new conversation, where it can.
- **One model capability record** for each model (cache kind and marks, lifetime, cache-key rule, system messages in the middle, reasoning levels, window, largest answer, pictures in tool results, prices). It starts from Pi's catalog; our overrides only where Pi lacks or errs.
- Handover notes are written by code; `done` has set fields: summary, decisions for later screens, assumptions, approved exceptions, state behaviour, questions.

## 7. Verification

- `check` (the copy, seconds), `try` (the trial, to look and test), `done` (runs `check`, then the screen is judged in the gate), the gate, journey tests, whole-app checks, review.
- **Necessary tests only** (the requirement): code writes the typed checks; the test writer writes tests for main actions, money, permissions, saved data and main journeys. Other book lines are listed as **not run**.
- A test fails on the empty placeholder first and names its book line.
- **Test IDs** only on things a person uses or a test must read. Repeated items carry the entity: `<spec ID>:<entity ID>`.
- Every result stores a **fingerprint**: the screen's files; the shared files it imports; the handlers, rules and demo data behind its calls; words and theme; tests and starting states; runtime and template version. A changed input makes the result **stale**; stale is never shown as passed.
- **`done` is judged in the gate, not by a build of its own** (section 9). What is built is **the newest live with the tasks' changed files applied**, not a copy as it stands. Tests, starting states and tool settings come **from live**.
- A task waiting for `done`, the gate or an answer uses no model and does not count against `workers.max`.
- An unsteady test **blocks** if it guards money, permissions, saved data or duplicates. Other unsteady tests are listed and do not block.
- A failure is sorted before try 3: app, test, starting state or book. Only an app fault keeps its counted tries.

## 8. Repair limits

- 3 tries for one fault. A try is a failed `done`.
- 5 repair attempts for one fault group, counted across all tasks in a phase.
- **Oscillation:** a shared part changed back, or a screen failing again after passing twice because of shared changes, freezes that part; the strong fixer then gets all affected screens at once; if that fails, the user is told.
- Caps for each task (turns, money, time), each phase and the whole build.

## 9. Publishing and recovery

- **`done` = `check`, then the gate queue.** The waiting worker uses no model. The gate builds the batch **once**, runs each screen's checks and necessary tests side by side, publishes the ones that pass and sends each failure back to its worker. A screen that failed is built alone before a try is counted, when another task in the batch could have caused it (a jump, a shared file, the build itself). Trial slots are then needed only for `try`, `look`, rechecks and journey tests.
- **One gate, one batch at a time.** A batch is every finished task whose leases do not overlap, up to `gate.batch_max` (proposed 5). A task that changes the app model or a shared part goes alone.
- Reset the staging copy to live; apply each task's changes as its own commit with `Task-ID`; run the generators if the model changed; types, rule and call tests, web build and start test **once for the batch**; every screen in the batch gets its checks and tests; then move live once. A batch is split only for a failure of the whole batch (it does not build or start); a screen's own failing test just leaves the batch.
- A batch that fails is split in two until the faulty task is found; the others are published.
- A task that changes a screen's tests and a task that changes that screen are never in one batch.
- Shared fixers do not use `request`; what they need from the app model they do with `model_op`. Add-only pictures do not count as a shared change.
- A shared fixer leases only folders that no running task holds; a request about a held folder is **answered at once** (go on with what exists; a follow-up task runs later). No request ever waits on a lease, and its time limit counts from the moment it is made.
- Then: **committed → activated** (the preview serves the new version) **→ verified** (start test on the new version, run on a **copy** of the saved data, so it can never write the user's) **→ recorded** (task done). Recovery reads which state was reached.

## 10. Data and stores

- A written **store contract** (ordering, paging, missing against empty values, unique keys, transactions, two writes at once, repeat after a lost answer). One contract test set runs against both stores.
- When a version changes the data's shape, publishing pauses writes, copies the data, upgrades the copy and switches to it.
- Demo data may be seeded again. **Data the user made in the preview is carried forward and never reset without asking.** A failed upgrade stops and keeps the old version.

## 11. Execution boundary (the least that is needed now)

**Every process that runs model-written code** (unit tests in `check`, trials, the gate's start test, the preview and its server, worker shells) gets a short list of environment variables and a private home, works inside its folder, cannot write the shared libraries, has time and memory limits, and is meant to have no network beyond this machine (only an operating-system sandbox can enforce that). Keys are read into the harness's memory and are not put in its environment or any child's.

**Honest limit:** without an operating-system sandbox or a container, code running as the same user can still read files that user can read, the harness's `.env` included. The sandbox is to be tried; a container for each build comes with the server version.

## 12. Folders, files and record names

```
builds/<app>/
  live/                  git repository: the only thing the preview runs
    app/                 generated route files only
    global.css
    spec/                the approved book, read only (records.json and the pages beside it)
    shared/model/app.json  app-wide parts; shared/model/screens/<SCR-ID>.json, one for each screen
    shared/generated/    written by code only
    shared/calls/<area>/ one handler for each call
    shared/rules/
    shared/demo/         demo data and starting sets
    shared/changes/      the change log, one file for each change (written by code)
    shared/upgrades/     saved-data upgrade steps: code writes the simple ones, the editor the others
    frontend/theme/  frontend/kit/  frontend/screens/SCR-006/
    tests/SCR-006/  tests/journeys/  tests/rules/  tests/calls/
    runtime/             from the template; nobody writes it in a build
    backend/             phase 7
  inputs/                reference pictures, taste rules, assets, each with its licence
  work/<task>/           one local clone for one task
  staging/               the gate's copy
  trial/<slot>/          the build and data of one trial
  data/<version>/        the preview's saved data
  state/                 lock, blocks/, build.json, intake-report.json, checklist.json, sheets/, tasks/<id>.json, events.jsonl, leases.json, revisions.jsonl,
                         verification.jsonl, publications.jsonl, ledger.jsonl, chat.jsonl, transcripts/<conversation>.jsonl
  logs/                  build.jsonl, app.jsonl, faults/<fault>.md
  shots/<screen>/
```

Harness project: `src/{cli,intake,generators,conductor,runner,tools,context,models,checks,trial,gate,processes,state,web,skills,mcp}`, `template/` (app skeleton and runtime), `skills/<name>/SKILL.md`, `config/settings.yaml` (what each job uses), `config/models.yaml` (capability records and prices), `tests/`.

IDs: builds `bld_`, tasks `tsk_`, conversations `cnv_`, changes `chg_`, faults `flt_`; app versions `v1, v2`; screens keep the book's IDs.

Settings names: `task.cost_max`, `workers.max`, `workers.lanes_per_group`, `checks.max`, `request.max`, `backpressure.trial_queue`, `backpressure.fixer_queue`, `gate.batch_wait_s`, `trials.max`, `gate.batch_max`, `tests.per_screen_max`, `tests.reruns`, `tests.min_pass_share`, `repair.placeholders_max`, `task.disputes_max`, `review.rounds`, `quality.look_axes_min`, `tries.per_fault` (3), `repairs.per_group` (5), `context.reserve`, `budget.build`, `budget.phase`, `task.turns_max`, `task.minutes_max`. Money is stored as whole micro-dollars.

## 13. Checked facts (web, 2026-12-27)

| Fact | Source |
| --- | --- |
| A `testID` on a React Native `View` turns off view flattening, in the New Architecture too | [docs](https://reactnative.dev/docs/view) |
| react-native-web renders `testID` as `data-testid`; our own components must pass it on | [code](https://github.com/necolas/react-native-web) |
| OpenAI: from GPT-6.2, top-level `instructions` are not cached; reusable text goes in the first `developer` message. From 5.6 a key is optional, and **another conversation reuses a shared front only if an explicit breakpoint marks its end**. Before 5.6, keep about 15 requests a minute on each key. At least 1,024 tokens to cache; kept 30 minutes by default | [docs](https://developers.openai.com/api/docs/guides/prompt-caching) |
| Claude: at most 4 cache marks; a mark looks back 20 positions; a run of tool calls counts as one, and a run of results as one; an entry is usable only after the first answer starts | [docs](https://platform.claude.com/docs/en/build-with-claude/prompt-caching) |
| Claude: a system message in the middle works on current Opus, Sonnet, Haiku 5.5 and Fable models and keeps the cache. The user's own typed words are better as user text | [docs](https://platform.claude.com/docs/en/build-with-claude/mid-conversation-system-messages) |
| PGlite: one connection, transactions run one at a time, a data folder can be dumped, loaded and cloned. No published startup or memory figures | [docs](https://pglite.dev/docs/api) |
| Metro follows linked `node_modules` only if the target is listed in `watchFolders`. No official word on several Metro servers at once | [docs](https://metrobundler.dev/docs/configuration/) |
| macOS `sandbox-exec` is marked deprecated but works on macOS 15; not confirmed on macOS 26; it does not nest | [report](https://github.com/apple/containerization/issues/737) |
| Playwright's `page.clock.install()` also fakes `requestAnimationFrame`, so tests move the app's own clock and use it only where timers need it | [docs](https://playwright.dev/docs/clock) |

**Consequence:** the cache-key rule is part of each model capability record: one key for the build where keys do not limit; where a key has a rate, `ceil(requests per minute / 15)` keys, split by group.

## 14. Pi behaviour (read from code, commit 9980760, version 1.12.0, nothing run) and what our wrapper sets

| Pi does | So our wrapper |
| --- | --- |
| runs a reply's tool calls in parallel; one `sequential` tool makes the whole reply run one at a time. `beforeToolCall` runs for all calls first in parallel mode, and just before each call in sequential mode. Results keep the model's order | marks `edit, write, find_image, model_op, check, try, look, tap, bash, logs, request, ask_user, report, done, cannot` sequential; blocks, in `beforeToolCall`, every call listed after `done` or `cannot` |
| has no "this tool ends the run" that survives other calls | ends the run in `finishTurn`, only when `done` passed or `cannot` was accepted |
| has no time limit for a tool; a tool that ignores the abort signal hangs the run | races every tool against its own timer and kills the process group |
| `steer()` messages are added after all tool results, before the next request, one per turn by default | delivers shared changes with `steer()`, `steeringMode: "all"` |
| sends a system message in the middle only for models that support it; for others it folds it into the system prompt, which breaks the cache | sends a system message only where the capability record says so, else a user message |
| OpenAI Responses: the prompt is a `developer` input message, no `instructions`; `prompt_cache_key` = the session ID; no explicit breakpoints | sets the session ID to the build's cache key for OpenAI, and adds explicit breakpoints after the system and group blocks with `onPayload` |
| Claude: 3 cache marks (tools, system, last message); 1 hour only with `cacheRetention: "long"` | moves the tool mark to the end of the app block (it covers the tools too) and adds the fourth mark, at the end of the group block, with `onPayload`; chooses 5 minutes or 1 hour **for each mark**, so ordinary turns do not pay the 1-hour write price |
| Claude: **server-side message threads are on by default** when a session ID is set, with state per session ID | sets `disableContinuation: true`; for Claude the session ID is the conversation ID |
| the default reasoning level is "off", which becomes `high` effort on models that cannot turn thinking off | sets a level for every job, always |
| retries 0 times by default | retries in one layer of our own, removing the failed reply first |
| estimates tokens (3.5 characters a token, 4800 characters a picture) and shrinks the answer limit to fit the window | checks the budget itself before each request, so the answer is never silently squeezed |
| copied file tools ask for strict schemas | turns that off: one refusal would change a session's tool list |
| drops Claude's keep-alive signals, so a long think looks like silence | sets the silence limit by reasoning level (to be measured) |
| never removes or downscales pictures | downscales before a picture enters history, and counts them |
| a reply cut at the length limit runs no tool call and loops again, with no cap | counts these and stops after 2 |
| reports input (without cached), output, cache read, cache write (and 1-hour write), reasoning (part of output), cost | copies them into the ledger; our price table is the authority |

## 15. Rules found by attacking the design (they win over any older sentence)

| # | Rule | Why |
| --- | --- | --- |
| A1 | A test for something **not built yet** is marked *waiting*: it neither passes nor blocks. The gate blocks only on failures that **plain live does not have** | call and rule tests exist before their code and would fail every batch |
| A2 | Inside a change (phase 6), the **change copy takes live's place**: workers sync from it, `done` is judged on a build of it, tests come from it. The finished change then passes the real gate once, alone | otherwise a change's screens are tested against the old app |
| A3 | A request made inside a change goes to the **editor**, into the change copy, never to a shared fixer | the fixer could lease nothing, or publish outside the change |
| A4 | A task publishes only **the files its own tools wrote or deleted** (a recorded list) and the pictures code saved for it. Never a folder comparison | a copy that is behind would delete newer files |
| A5 | **Every final state releases its lease**: done, placeholder, failed, blocked, cancelled | a failed task would hold a folder for ever |
| A6 | When a version changes the data's shape, writes stay paused **until `verified`** | a rollback would lose what the user just typed |
| A7 | If a publish was running when the process died, recovery restores `live/` to its recorded commit before anything else | a half-written live folder looks like someone else's edit |
| A8 | Workers are told only about commits that reached `recorded`. A rollback is written down before it is done | a worker could otherwise use a part that was taken back |
| A9 | A failing test in a batch is first **run again on the same build**, and the unsteady rule applied, before the batch is split | a flaky double-payment test would pass in both halves |
| A10 | Going back to a version first cancels, or waits for, every task that holds a lease | a running fixer would undo the restore |
| A11 | The fingerprint also covers the screen's route, layout and guard files | a sign-in or back change would not mark old passes stale |
| A12 | Every `bash` command takes one of the `checks.max` slots | type checks and builds through a shell would exhaust 16 GB |
| A13 | A shared fixer commits **one change for each request** and drops the one that fails; its time limit grows with the number of requests | one bad component would sink the other seven |
| A14 | When money reserved for calls in flight does not leave room, a new task **waits for them to settle**; the build pauses only if it still does not fit | reservations would stop a build with money unspent |
| B1 | Turn and money caps are **per role**. Running the `done` checks for a capped worker applies to screens only; kit, rules, calls and data tasks are done only when code finds no stub left and every listed item changed. Code writes the kit's render tests | a half-built kit could pass and be locked |
| B2 | The gate runs the checks and tests of **every screen in its batch**, not only of screens whose shared inputs changed | with no `done` build, a screen could publish untested |
| B3 | Code makes checks only from **structured** fields of the book. A condition written as a sentence goes to the test writer; agent 3 should structure them later | many conditions in the sample are sentences |
| B4 | Every button with **no server call**, and every value a rule works out on screen, has a necessary test | 46 of the sample's 88 buttons name no call, and "something changed" proves nothing |
| B5 | A gap in the book is **listed, never blocking**. A missing starting state goes back to the test writer. Every stop offers a way out the user can take: try again, leave this screen as a placeholder, or stop | the build could dead-end on something nobody can fix |
| B6 | For a wish about looks, code must show that the pointed element's size or pixels **changed**, shows before and after, says it is not proven by a test, and offers Keep or Undo | an edit that changed nothing would be reported as done |
| B7 | The kit and the example screens run on **one real phone** before the other screens are built; if that is not possible, the preview says "never run on a phone" | a native crash passes every browser check |
| B8 | Tests and starting states are **not in a screen worker's copy**. It gets the book's lines and the failure output. Code values from test data in a screen are refused | a model could write the test's own values into the screen |
| B9 | An action test must also **fail on a shell** (every part drawn, nothing working). A second model compares the money, permission and saved-data tests with their book lines | "fails on an empty screen" proves almost nothing, and a wrong expected value passes it |
| B10 | One journey of each group runs with **motion on**, and each special moment is recorded for the user to see | a screen stuck invisible passes checks that switch motion off |
| B11 | One review looks at **all screens side by side**; findings not fixed are listed in the preview report | groups drift apart and nobody sees it |
| B12 | A default set of reference pictures and taste rules lives with the harness; the owner's replace it | with no reference, "premium" has no measure |

## 16. The first slice

The design is complete; the first build is not all of it. **First:** the runtime; one screen at a time through the gate; then three workers. **Later, only when measured need says so:** gate batches, back-pressure, two lanes, the oscillation detector, more than 6 workers, MCP and plugins, a backup vendor, the web page, the backend.

## 17. Settled after the consistency check

| Question | Rule |
| --- | --- |
| How the gate judges a test-writer task | it passes when the tests compile and **fail** on the placeholder and on the shell |
| Who uses trial builds | `try`, `look`, rechecks and journey tests. A screen's `done` uses the gate's build |
| Tools that run in order | `edit, write, find_image, model_op, check, try, look, tap, bash, logs, request, ask_user, report, done, cannot` |
| App model files | `shared/model/app.json` and `shared/model/screens/<SCR-ID>.json`; nobody writes `shared/model/**` by hand |
| Extra state folders | `state/blocks/` (frozen context blocks) |
| Who counts against `workers.max` | every worker that is calling a model, except the shared fixers and the editor, so an answer can always start |
| Try 3 | the same task, copy and lease; a new conversation with a strong model |
| The editor | edits up to `change.editor_screens` screens itself and hands more to screen workers; inside a change each screen is judged on a build of the change copy |
| Git | only code runs git, in copies too; a worker cannot reach `.git` |
| A house-rule exception | a `request` of kind `exception`, answered by the shared fixer of that area, listed in the preview report |
| Request time limit | `request.timeout_min`, 15 |
| Stall limit | `task.stall_s` is always above the longest silence limit |
| Restart | every worker goes on in its saved conversation, with the system prompt it had (2027-01-01: a new one pays to read everything again). After `--move-over`, or when the conversation itself is the fault, a new one starts over the files with a handover: files that stand, last check, try and look, what is still to write |
| Pause | each worker finishes its turn; the gate finishes its batch |
| `shared/changes/` | each file has a `kind`: `user_wish` (outranks the book) or `shared_note` (does not) |
| A change's new tests | the test writer commits them into the change copy; they are published with the change |
| Settings, also | `intake.screens_max, intake.file_max, intake.ready_ttl, intake.allow_unverified_hash, tests.ahead, machine.builds_max, queue.age_step_min, disk.free_min_gb, fanout.warm_timeout_s, fanout.stagger_s, rate.calm_s, outage.max_min, backpressure.gate_queue, tries.per_task, task.stall_s, request.timeout_min, pictures.max, pictures.max_side_px, write.max_bytes, stream.first_event_s, stream.silence_s, stream.silence_s_high_effort, context.margin, context.handovers_per_task, cache.life_front, cache.life_turns, cache.anchor_picture, retry.per_request, retry.first_wait_s, retry.max_wait_s, budget.warn_at, preview.wait_for_examples, change.editor_screens`. The gate's two waits are `gate.batch_wait_s` (to fill a batch) and `gate.max_wait_s` (no screen waits longer) |

## 18. Put back to your requirements

| Requirement | Rule |
| --- | --- |
| §6 one global context for every worker | the app text block is the same bytes for every worker; role instructions come after it (the cache is still per tool list) |
| §7 screens use only kit components and theme values | no React Native view, text or press parts in a screen; the kit has the layout pieces |
| §7 motion and transitions | the kit's screen frame applies the app's motion styles and transitions |
| §9, §20 demo login | pick or create a demo user; only the user ID is sent. "Session ended" is a test switch, not a token system |
| §11 big features | agent 3 writes the spec first; no "small version" is offered |
| §12 errors while running | an error in `logs/app.jsonl` from the preview opens a fault |
| §15 logs | the app sends its log lines to the server; commits carry the screen ID |
| §16 backup on failure | on a key or billing error, try the backup if it is another vendor, then pause |
| §7 layouts, app details | all the book's layouts are kept; code draws a plain icon and splash image |
| §19 your material | workers that need it can read `inputs/`; Verify's report goes into `/spec` |
| §21 cost is not a concern now | the first slice has one build cap; money reservations and web-page checks come later |
| §20 the stack | the template pins every library you listed, Victory Native at the version that fits |

## 19. Gaps the walkthrough found

| Question | Rule |
| --- | --- |
| Phase 2a | two tasks side by side: art direction; rules |
| Country and currency | asked once, at phase 0 |
| When `done` returns | when the gate has judged that screen; a crash or harness fault never costs a try |
| `done` inside a change | judged on a build of the change copy, in a trial slot |
| The first hard screen | code picks the screen, outside the examples, with the most parts, buttons and calls |
| Order between groups | screens that others wait for, then the main journey's group, then the book's order |
| The hand test | uses a thin hand-written stand-in for the few runtime names its three screens need |
| A wait longer than the cache life | if gate waits are usually over 5 minutes, a screen worker's last cache mark lasts 1 hour (to be measured) |
| A very large app | the shared block is cut by group above a size, so phase 0 never fails on size |

