# Agent 5: proposed system design, third version

> **Replaced by [harness-design](../design/README.md)** (2026-12-27). Where the two differ, the new one holds.

**Proposal only. Nothing is decided or built.** It assumes my pick on the [choices](README.md#your-choices). The order of work is in [pipeline.md](pipeline.md). The first version was attacked ([flaws.md](flaws.md)); two outside reviews of the second were then checked ([reviews.md](../reviews/reviews.md)). The evidence is in [sweep/](sweep/README.md) and `research/`. This page replaces [blueprint.md](blueprint.md).

## 1. The idea in eight lines

1. **Much of agent 5 is ordinary code, not an agent.** What every app needs is written once. What the build book spells out exactly is generated.
2. **Models write only what code cannot:** the component kit, the screens, what calls and rules do, the tests, and fixes.
3. **Nothing reaches your preview until it has been built and run.**
4. **A screen is proven by checks and necessary tests from the book** that its writer cannot edit.
5. **The book outranks anything a model wrote.** Only your own change outranks the book.
6. **One server program from the first minute.** The demo and the real backend differ in where they store things.
7. One working description of the app (the "app model") feeds the generators, the prompts and the checks.
8. **Plain code decides** who works, what counts as done and when to stop. A check that did not run is not a pass.

## 2. The parts

```mermaid
flowchart LR
  BOOK[build book] --> INTAKE[intake] --> AM[(app model)]
  RT[runtime, written once] --> LIVE
  AM --> GEN[generators] --> LIVE[live app]
  AM --> CTX[context builder] --> RUN[worker runner]
  AM --> TW[test writer] --> TRIAL
  COND[conductor] --> RUN
  RUN --> PORT[model port]
  RUN --> TOOLS[tools] --> COPY[worker's copy]
  COPY --> TRIAL[trial build and checks] --> GATE[publish gate] --> LIVE
  TRIAL --> COND
  COND --> STORE[(tasks, ledger, logs)] --> WEB[progress page and chat]
  LIVE --> SRV[preview and server]
```

| Part | Does | Built from |
| --- | --- | --- |
| **runtime** | the foundation every app shares (section 3) | new, **written once by hand, no model at build time** |
| **intake** | checks the book, refuses a partial one, lists its open holes, builds the app model | new |
| **app model** | one versioned JSON: screens, routes, things, calls, words, look, rules, journeys. The approved book stays untouched in `/spec` | new, from `records.json` |
| **generators** | write every file that follows mechanically from the model | new |
| **conductor** | task table, queue, worker cap, phases, gates, budgets, resume. Writes no code | new; task design from Pi durable |
| **worker runner** | one worker: loop, limits, watchdog, context, its tool list | Pi's loop, installed at a pinned version, inside a thin wrapper of ours |
| **context builder** | the shared, journey and screen blocks, the same bytes every time | new |
| **model port** | the only importer of the model library: per-job settings, retry, backup, rate limit, pictures, cost log | `pi-ai` package plus ours |
| **tools** | the few actions a worker has, each with its own guard | Pi editing code, the rest ours |
| **test writer** | writes each screen's starting states, and the tests that code cannot write | new |
| **trial builds** | builds and serves a worker's copy by itself, so it can be looked at and tested | new |
| **publish gate** | moves finished work into the live app, one task at a time, all or nothing | new |
| **process manager** | the only thing that starts servers: ports, health, restart, logs, kill | rules from Pi Roam and Cline |
| **checkers** | types, lint, house rules, book rules, tests, open every route, press every button, collect errors | new |
| **ledger** | every ID in the book with a state: passed, failed, blocked or not run | idea from OpenHands' own verify kit |
| **web layer** | state, events, your actions, chat | new; protocol ideas from Cline |
| **skills and MCP** | a folder for each skill, **put into a worker's context by its job**. Named MCP servers plug in the same way | Pi's skill loader; the official MCP library |

## 3. The runtime: written once, used by every app

The book promises screens a fixed set of names and says "the foundation gives every screen these". The first design gave that foundation to nobody. It is the same for every app, so it is **ordinary code in the app template, written and tested before any model runs.**

| It provides | Detail |
| --- | --- |
| **Calls** | `server.<call>()` never throws; it ends as ok, a named error, or no answer. Sign-in is sent and renewed here |
| **Shared state** | `shared.<name>` and `useShared`, with each value's keep and empty rules from the book |
| **Freshness** | refresh at regular times (40 of 46 calls in the sample), `loadAgain`, the mark against sending twice, retry at next start |
| **Moving around** | typed jumps `go.<screen>(values)`, sign-in and "not allowed" redirects, links from outside, `openedFrom`, a guard on going back |
| **Phone and net** | internet on or off, time away, messages that arrive while open, each phone ability behind one file with a web stand-in |
| **The clock** | the only source of time. `new Date()` and `Date.now()` are lint errors anywhere else |
| **Test switches** | starting state, the clock, "make this call fail with this code", "save, then lose the answer", no internet, slow, which demo user |
| **A demo panel** | preview only: the codes, links and messages that would arrive, tap them with the app closed, open or signed out, refuse a permission, switch user, move the clock, reset |
| **Call log** | every call with its values, so tests can check what a button really sent |

The generators only configure it from the book. A screen imports the kit, the parts of `/shared` the app may use ([section 4](#4-one-server-program-from-the-first-minute)) and its own folder, nothing else. It may build its own parts in its folder out of kit pieces; only a change to the kit goes through `request`. Every element has a `testID` equal to its ID in the book. A path written by hand is a lint error, and Expo's own typed routes are left off. Outside services (login, OTP, payment, push, email) are faked behind one file each.

## 4. One server program, from the first minute

The demo is not a pretend server inside the app. It is the **real server program with a simple store**.

| | Preview | After "Build backend" |
| --- | --- | --- |
| Program | Hono, started by the process manager | the same |
| What a call does | handlers in `/shared/calls`, one for each call | **the same files** |
| Store | memory, saved to a file | a database (Drizzle on PGlite) |

- A handler holds the call's permissions, failures, rules, "all or nothing" and what happens when it is sent twice. It reads and writes only through a small store (get, list, add, change, delete, transaction). **Rules are plain functions that touch no storage.**
- **Two phones see each other,** because both talk to one program.
- Timed messages run in it, off the same clock.
- A test gets its own server, seeded from a file. Undo can restore data by copying a file.
- The app talks to it over HTTP from the start, so waiting, lost answers and data turned to text are real before the join.
- **The app may import the model, the generated files and the rules. Never the call handlers or the demo data:** they are server code. Test switches and the demo panel exist only in preview builds.
- **The price:** a phone preview needs the computer reachable (same Wi-Fi or a tunnel). This is [choice 6](README.md#your-choices).

## 5. Folders and owners

```
builds/<app>/
  live/         the live app (a git repository): the only thing the preview runs
    app/        generated route files only, where Expo expects them
    global.css  at the root, or styling is silently missing
    spec/       the approved book: read only
    shared/     model/ (the app model), generated/, calls/, rules/, demo/, the change log
    frontend/   theme, kit/, screens/SCR-006/ ...
    tests/      SCR-006/ ... : each screen's tests and starting states
    runtime/    from the template: nobody writes it during a build
    backend/    (second phase)
  inputs/       your reference pictures, taste rules and assets, each with its licence
  work/<task>/  a fresh git copy for one task, thrown away after use
  staging/      the gate's own copy
  data/         the preview's saved data, one copy for each version
  state/        tasks, ledger, events, transcripts, the lock
  logs/         build.jsonl, app.jsonl, faults/
  shots/        screenshots by screen ID
```

| Owner | May write |
| --- | --- |
| generators (code) | `shared/generated/`, route files, layouts, theme values |
| art direction worker | the look part of the app model |
| rules worker | `shared/rules/` |
| call workers | `shared/calls/<their area>/` |
| demo-data worker | `shared/demo/` |
| kit worker | `frontend/kit/` |
| test writer | `tests/`; **never the writer of the screen it tests** |
| journey worker | `frontend/screens/<its screen IDs>/` |
| shared fixer, one request at a time | the app model, `shared/` except generated, `frontend/kit/` |
| fixer | only what its task names |
| backend workers | their own area of `backend/` |
| editor, working alone | the app model, `shared/`, `frontend/`, `tests/`, `backend/` |
| nobody | `spec/`, `runtime/` |

**A change to the app model** (a new field, a text, a call, a colour, the navigation) is one operation: edit the model, generate, check, publish together. Nobody edits a generated file.

**The book wins over code a model wrote.** Only a change **you** asked for, written in the change log, outranks it. A worker that thinks a rule is wrong quotes the book or asks you; it does not quietly change it.

A route file is a few generated lines that show `screens/SCR-006/Screen.tsx` inside an error boundary. Libraries are installed once and linked into every copy; the bundler has to be told about the link.

## 6. From a worker's copy to your preview

| Step | Where | When | What it does |
| --- | --- | --- | --- |
| `check` | the worker's copy | often; seconds | folders, imports, house rules, types, lint, book rules, unit tests of what was touched |
| `try` | **a trial build of that copy**, on its own port with its own server | to look, and to run the screen's tests | the worker sees its own screen; nobody else is touched |
| `done` | a fresh trial build | when the worker thinks it has finished | all screen checks and tests. Only a pass goes on |
| publish | `staging/` | one task at a time | moves the work into the live app |

**`check` asks:**

1. Are all changed files inside the worker's folders?
2. Does each file parse, and does every import and imported name exist?
3. House rules: theme values only, no unknown style class, no local header or tab bar, texts through `say`, allowed imports and jumps, `testID`s. **No way round a check:** `as any`, `@ts-ignore`, `eslint-disable` and an empty `catch` are errors.
4. Type check and lint of the changed files.
5. Book rules: every part, field and button is there; each button calls its call.
6. The unit tests of the rules and calls the files touch.

**Publish, all or nothing:**

1. `staging/` is reset and cleaned to exactly what is live.
2. The task's changes since its starting point are applied, deletions and renames included. A conflict is refused and goes back.
3. If the app model changed, the generators run here.
4. Types, rule and call tests, a web build and a start test: some routes open and nothing throws. **If shared parts changed since the task began, this screen's tests run again here.**
5. Only then commit, with the task's ID in the message, and the live app moves to it. The preview must then report the new version. A failure leaves `staging/` and live as they were.
6. After a shared change, the screens that use it are checked again; one that fails becomes a new task with its own tries.

When all the screens of one of the book's journeys are published, that journey's test runs at once, not only at the end.

After each journey the Android and iOS bundles are built too, so a phone-only mistake shows early (I infer this needs no Android SDK; experiment 1 checks).

A trial build is a one-off export, so a dev server can never pass an old bundle by mistake. Trial builds cost memory and time: one or two run at once, from their own queue. **Publishing happens once per finished task, not once per try,** so the single publish queue is short.

`write` and `edit` return import and parsing errors at once. The answer of every step is **pass, fail or did-not-run**, with the first errors grouped by file.

## 7. How a screen is proven

The complete 20-screen sample has 652 tests in words (392 for screens, the rest for journeys and rules), 219 moments, 64 screen modes, 88 buttons and 106 failure codes. **They are not all turned into running tests:** your rule is "only the necessary ones" (section 14 of the [requirements](../requirements/OWNER-REQUIREMENTS.md)).

| Layer | Who | What |
| --- | --- | --- |
| Typed checks, every screen | code, no model | every part, input and button is there; a button calls its operation with the values in `sends`; each failure code shows its text; each jump lands; it opens with data, empty and with an error |
| Necessary tests | the **test writer**, a separate call, **before the screen exists** | only what code cannot check: the screen's main actions; rules about money, permissions and saved data; the main journeys. Also a starting state for each mode and moment, so every state can be seen |
| The rest of the book's lines | the reviewer, then you | listed as **not run**, never counted as passed |

- A **starting state** names the server data (the book's typical, full and broken sets, and its "empty" recipes), what the phone holds, the route values, the user, the clock and the network.
- A screen's button tests each start from fresh data. **A journey test does not:** what one step saves, the next step must find.
- A test must **fail on the empty placeholder** first, and names the line of the book it comes from. A test with no line is refused.
- Tests read the call log and the saved data, not only the screen. The demo data is changed and the screen must change with it.
- The builder gets a failing test back but cannot edit it, and may dispute it through `request`. Before a third try the fixer sorts the failure: **the app, the test, the starting state or the book is wrong.** If the test or the state was wrong, the tries spent on it are given back; an unclear book line goes to you. Every changed test is logged.
- A test that passes and fails with no change is marked unsteady and does not block. A starting state that cannot be built is not counted as a try.
- You see the count: **passed, failed, not run.** You set the minimum you accept for a preview.

## 8. Tasks, state, resume

One record per task: `id, kind, versions (harness, book, runtime), allowed paths, input, status, tries per fault, restarts, outcome`.

**Status:** `pending, running, needs_user, done, placeholder, failed, blocked, cancelled`.

| Rule | Behaviour |
| --- | --- |
| One conductor per build | an operating-system lock; no lock, no start |
| Done | save the record first, announce after |
| Crash | the live app and `staging/` are reset and cleaned to their last commit; a running task goes back to `pending`; 5 restarts with no progress, then `blocked` |
| Resume of a screen | a **new** conversation over the files already written |
| Resume of fixer or editor | replay the saved transcript with the same system prompt and tools; each unanswered tool call gets an "interrupted" result |
| Published, but the record was not saved | the commit carries the task ID; if it is there, the task is done |
| Unknown outcome (paid call, commit, install) | look first; never send again by itself |
| Stop | a folder is reused only after its processes and writes have really ended |
| Pause | no new task starts; running screens finish or stop cleanly |
| Changed harness, book or runtime | mark `blocked`; do not resume blindly |
| Damaged state file | stop; never overwrite what could not be read |

**Saved data** carries the app's ID and a shape version. After a change it is upgraded, or reset with a plain notice. Each change is tried against data saved by the version before it. Each version keeps its copy, so going back brings both.

## 9. How a worker ends, and what stops it

A screen worker ends by calling `done` (what it did, what it could not do, questions), `cannot` (the book asks for something impossible, and why) or by hitting a limit. A reply with no tool call is nudged at most twice. The result is decided by code, never read from the model's words.

**Three tries for one fault.** Fault = screen + check or test + file + symbol + error code, so two different type errors are not one. A try is a failed `done`, not every edit. The count is saved before the try. Tries 1 and 2 are the worker's; try 3 is a strong fixer with a fault report. Then a working placeholder screen, one plain sentence, and the rest go on. Cancels, provider outages, `cannot` and faults of the harness itself are not counted.

**A shared fault is paid once.** A fault that points into shared or kit files and shows on two screens stops new screens until it is fixed. Each screen has caps on turns, checks and money, and more than a few placeholders stops the phase and tells you.

| Trouble | Response |
| --- | --- |
| Model call fails | one layer retries, honours the server's wait, then the backup model |
| Key or billing error | pause the whole build **once**; 8 workers must not each retry |
| Answer cut off | never run a half tool call; ask for smaller pieces |
| The model's stream goes silent | abort and retry. Watch the stream itself: a large file arrives in pieces for a long time, which is not silence |
| Same call with the same result | warn at 3, stop at 5. A repeated `check` after an edit is not a repeat |
| An edit keeps failing | 1st: hints. 2nd: another way. 3rd: write it in parts |
| A server dies | restart after 1 s, doubling to 60 s; give up after 5 |
| Money or time limit | pause and keep everything |
| The backup model fails too | pause and keep everything; resume at the same screen |
| A check did not run | retry twice, then the task is `blocked` and named to you |
| A kit, rules or backend fault survives 3 tries | no placeholder can stand in: stop that phase and show you |
| A model dislikes a screen's look | its picture verdict is advice and never makes a placeholder. What code can measure (cut text, overlap, contrast, blank) does block |

## 10. Models

One settings file gives each job: model, reasoning level, backup, output limit, thinking budget, needs pictures or not, cache warm rule, how many at once, price, endpoint switches.

| Job | Model class (proposal) |
| --- | --- |
| art direction, rules, kit, example screens, **test writer**, editor, third try | strong |
| screen builders, call workers, backend | middle |
| demo data, small fixes | cheap |
| reviewer | strong, sees pictures, another vendor if possible |

- Before a build, each model gets one tiny call, with a picture for jobs that look. A used-up quota shows here and not at screen 14.
- **Before screens are built side by side, the screen model builds one hard screen alone.** It has to pass.
- A job that needs pictures **fails loudly** on a model that cannot see; libraries otherwise drop the picture in silence.
- Pictures are never removed from a conversation ([section 11](#11-what-a-worker-reads-and-the-cache)). Each conversation has a cap on how many it may take, a setting.
- **A change of model or reasoning level starts a new conversation** with a handover, where it can: the cache does not move, and another model may not read the earlier thinking.
- Set the output and thinking limits yourself; defaults can leave no room for the answer.
- "Reasoning level" means different things per vendor: log the level actually used.
- Chinese and other compatible endpoints need their switches written in the settings.
- Pin Pi's loop and model library to exact versions; keep our own model and price records.

## 11. What a worker reads, and the cache

| Block | Holds | Size |
| --- | --- | --- |
| Shared (system prompt) | app facts, rules, routes and call signatures, types, look, house rules, **the kit's signatures (taken from the type checker's output), one or two approved example screens in full, a short sheet of the exact library versions' APIs**, the skills for this job | estimate 28,000 to 33,000 tokens |
| Journey (first message) | its paths, routes, call behaviour, shared values, rules | 8,000 to 19,000 |
| Screen (second message) | the screen's sheet, one layout, its words, **handover notes** from the journey's earlier screens, **shared changes** since the shared block was built | median about 8,500, largest about 13,000, plus the notes; **no fixed cap** |

- **One fresh conversation per screen.** A journey worker is a queue of screens with a shared journey block. A big screen may take two passes (what shows, then what it does); measure both.
- **Handover notes are written by code:** files made, names exported, kit parts used, test IDs, placeholders, and the worker's `done` note.
- The examples show **how** to do things (spacing, states, motion, use of the kit). A screen's layout comes from its own sheet, or every screen looks like the examples.
- The shared block and the tool list are frozen for the whole phase: no paths, dates or worker names in them.

**History is only ever added to.** Nothing edits, moves or removes an earlier message, picture, tool result, the system prompt or the tool list. On current Claude models an edit can be refused with an error ([their rule](https://platform.claude.com/docs/en/build-with-claude/preserved-thinking/prefix-checks)), and with every vendor it costs the cache.

- A fixer or editor conversation that grows too long **ends, and a new one starts** from a handover built by code (task, changed files from git, open faults). A vendor's own clearing on its side may be used where it exists.
- Command output is shortened once, as it arrives (start and end kept), never later.
- Pi's library asks Claude to silently drop a thinking block that no longer fits. We log every such drop as a harness fault.

**A shared change in mid-phase** does not rebuild the shared block. Each change gets a number. A new conversation gets every change since the block was built. A running one gets each new change before its next turn, both in its copy and as a message; screen workers never edit shared files, so this cannot clash. The block is rebuilt at the next phase.

**The cache, by vendor:**

- Marks, where a vendor has them: end of the tool list, end of the shared block, end of the journey block, last message. Pi's library sets three of these; we add the journey mark.
- OpenAI: **one cache key for the whole build.** Pi uses the session ID as the key, which would give every screen its own key and no reuse.
- **Warm, then fan out:** one worker starts first; the others start at its first words (Claude) or after its first answer (others). After a pause or a long wait for your yes, warm again. On Claude, use the one-hour cache when the shared part may sit unused for over five minutes.
- On Claude the first picture in a conversation makes its cached messages be written again (tools and shared block are kept). [Experiment 4](pipeline.md#10-experiments-before-the-harness) measures what that costs.

## 12. Tools

| Worker | Tools |
| --- | --- |
| kit and screen builder | `read, grep, glob, edit, write, check, try, look, request, find_image, done, cannot` |
| fixer, editor, backend | the above, plus `bash, tap, logs` (editor also `ask_user`) |
| test writer | `read, grep, glob, write` (test folders only), `check, done` |
| reviewer | `read, look, tap, report`; no write, no shell |

`request` asks for a change in the kit, the app model or `/shared`, and reports "this rule, spec or test looks wrong". The call **waits for the answer**: one reserved shared fixer, outside the worker cap, does the change, refuses it, or times out and names what to use instead (the screen is then listed as `degraded`). While screens are built side by side a shared change may only **add** or correct, never rename. The fixer sees the earlier changes, so two workers asking for the same thing get one answer. After each answered request the worker's copy is brought up to date **and the answer names what changed**. `look` and `tap` are our own names over a driver we can swap ([research](research/look-and-tap.md)).

The fixer may also get web search. A new library is never installed during a build: it is a request to you, then added to the template.

**Guards, in our own code:**

- Real path inside the worker's folders, compared part by part, links checked.
- Refuse if the file changed since it was read; exact-match edits only.
- Shell and servers get a short list of environment variables and a private home; no keys.
- We enforce time limits and the number of parallel calls ourselves; libraries declare them and do not apply them.
- Each command runs in its own process group at low priority and is killed as a group.
- Our git commands run with hooks and file watchers off; workers cannot reach `.git`.
- **Nothing in the app folder is loaded as instructions, skills or hooks.** A worker writes that folder.

## 13. Processes

The process manager alone starts the preview, its server, trial builds, the database and the phone queue. It picks ports, waits until each is ready, checks health, restarts with backoff, keeps logs read from a position (first errors first), and notes what it started so a later run can kill leftovers. A worker's `server &` dies with its command.

## 14. The web layer

- On connect, the whole state with a sequence number, then changes. Events carry state and file paths, never transcripts or pictures.
- The backend says the phase; the page draws its buttons from that.
- One click per decision. `pause`, `resume`, `approve` and `stop` are separate actions: resuming never approves.
- Messages typed during a build are queued.
- Never wait for the page: a hidden tab must not hang a build.
- Check `Host` and `Origin`. The preview runs on its own origin, and text from it is data, not instructions.
- You can tap an element and type what is wrong; it reaches the editor as screen ID, element, file and note. The file comes from the generator's own list of IDs.

## 15. Logs

Plain files, no outside service. `build.jsonl`, one line per step: time, screen, worker, model and level used, tool, files, result, error kind, try number, input, output, cache read, cache write and reasoning tokens, context size, cost. `app.jsonl`: one line per server call or error. A fault report holds the error, screen, file and line, last log lines, screenshot, last change and earlier tries. Transcripts are append-only, one row per model attempt, so a run can be replayed. One request ID ties a tap in the app to its server lines; the backend keeps an activity table and a `/debug` page.

## 16. Testing the harness itself

- **The runtime has its own tests,** run without any model.
- A fake model that answers, errors and hangs, so scheduling and limits are tested free.
- Kill it mid-build and start again, also between publishing and saving the record: same result.
- Break each guard on purpose and see its test fail.
- Test each tool on the exact text the model receives.
- Later, since you do not want evals now: a few fixed build books with traps, compared screen by screen.

## 17. Size

The screen limit is a setting (60 now). The shared block grows with every route and call. Above some size it is cut by journey: code can read from the book which calls, rules and shared values each screen uses, so the shared block keeps a short index and the journey block gets the full signatures. Do this when measured size or test results call for it, not before.

## 18. Later: a server with many customers

One build folder and one conductor per build, in its own container. Everything runs on Linux x86-64 except iOS builds and iOS screenshots. State moves from files to Postgres; saved conversations go in as `json` or `text`, not `jsonb`, which reorders keys and so misses the cache. None of this changes the parts above.
