# Agent 5: proposed system design

**Proposal only. Nothing is decided or built.** It assumes my pick on the [five choices](README.md#your-choices). The order of work is in [pipeline.md](pipeline.md). The evidence is in [sweep/](sweep/README.md) and `research/`. This page replaces [blueprint.md](blueprint.md).

## 1. The idea in five lines

1. **Half of agent 5 is a compiler, not an agent.** Plain code turns the build book into types, server calls, demo data, routes, words, theme and checks.
2. **Models write only what code cannot:** the component kit, the screens, the rule logic, and fixes.
3. **A worker never writes into the running app.** It writes in its own copy. Code checks the work, then moves it in.
4. **One working description of the app** (the "app model") feeds the generators, the prompts and the checks. A change wish changes it first.
5. **Plain code decides** who works, what counts as done, and when to stop. Guards **fail closed**: a check that did not run is not a pass.

## 2. The parts

```mermaid
flowchart LR
  BOOK[build book] --> INTAKE[intake] --> AM[(app model)]
  AM --> GEN[generators] --> LIVE[live app]
  AM --> CTX[context builder] --> RUN[worker runner]
  COND[conductor] --> RUN
  RUN --> PORT[model port]
  RUN --> TOOLS[tools] --> COPY[worker's copy]
  COPY --> GATE[publish gate] --> LIVE
  LIVE --> PROC[preview and API] --> CHECK[checkers] --> COND
  COND --> STORE[(tasks, ledger, logs)] --> WEB[progress page and chat]
```

| Part | Does | Built from |
| --- | --- | --- |
| **intake** | checks the book, refuses a partial one, lists its open holes, builds the app model | new |
| **app model** | one versioned JSON: screens, routes, things, calls, words, look, rules, journeys. The approved book stays untouched in `/spec` | new, from `records.json` |
| **generators** | write every file that follows mechanically from the model | new |
| **conductor** | task table, queue, worker cap, phases, gates, budgets, resume. Writes no code | new; task design from Pi durable |
| **worker runner** | one worker: loop, limits, watchdog, context, its tool list | Pi loop, copied |
| **context builder** | the shared, journey and screen blocks, the same bytes every time | new |
| **model port** | the only importer of the model library: per-job settings, retry, backup, rate limit, pictures, cost log | `pi-ai` package plus ours |
| **tools** | the few actions a worker has, each with its own guard | Pi editing code, the rest ours |
| **publish gate** | checks a worker's files on the newest app and moves them in, one at a time | new |
| **process manager** | the only thing that starts servers: ports, health, restart, logs, kill | rules from Pi Roam and Cline |
| **checkers** | types, lint, house rules, book rules, open every route, press every button, collect runtime errors | new |
| **ledger** | every ID in the book with a state: passed, failed, blocked or not run | idea from OpenHands' own verify kit |
| **web layer** | state, events, user actions, chat | new; protocol ideas from Cline |
| **skills and MCP** | a folder for each skill, saying which worker gets it and when; a worker sees only the name until it asks. Named MCP servers plug in the same way | Pi's skill loader; the official MCP library |

## 3. What the generated app gives every screen

This part is what keeps parallel work consistent, so it is built by code before any screen.

- **One door to data.** A screen calls `server.<call>()`, `useShared`, `say` and the other names the build book already promises to builders. It never reads data any other way.
- **A demo server inside the app.** Every call of the book, on demo data that is really saved (in `localStorage`, which Expo also provides on the phone; the preview keeps one fixed port, because saved data belongs to the address), with the app's rules. What a call does is only prose in the book, so a model writes it, with a test for each error it can give. **The rules are written once, in `/shared`, as plain functions that touch no storage.** The real backend later runs the same code. The demo server can also send its saved data out.
- **Test switches** in the demo server: which data set (usual, full, empty), make one call fail, no internet, slow, which demo user. This is how "opens empty" and "shows an error" are checked. They are read before the sign-in guard, or a link to a screen lands somewhere else. The kit has its own large-text switch, because the web ignores the system setting.
- **A log of calls**, so "this button calls that operation" is checked while the app runs.
- **Typed jumps.** Screens move only through generated `go.<screen>(values)`, which also turns values into the strings a route can carry. A path written by hand is a lint error. Expo's own typed routes are left off.
- **Narrow imports.** A screen imports the kit, `/shared` and its own folder, nothing else. One screen cannot break another.
- **Every element has a `testID`** equal to its ID in the book, plus the row's key in a list.
- **Every outside service is faked behind one file** that can be swapped: login, OTP, session, payment, push, email. Live features refresh at regular times. A visible switch changes the demo user.
- **One request ID** follows a tap through the calls, and the app writes a log line for each call.

## 4. Folders

```
builds/<app>/
  live/         the live app (a git repository): the only thing the preview runs
    app/        generated route files only, where Expo expects them
    spec/       the approved book: read only
    shared/     model/ (the app model), generated/, rules/, demo/, the change log
    frontend/   theme, kit/, screens/SCR-006/ ...
    backend/    (second phase)
  inputs/       your reference pictures, taste rules and assets, each with its licence
  work/<task>/  a fresh git copy for one task, thrown away after use
  staging/      the gate's own copy, where checks run
  state/        tasks, ledger, events, transcripts, the lock
  logs/         build.jsonl, app.jsonl, faults/
  shots/        screenshots by screen ID
```

| Owner | May write |
| --- | --- |
| generators (code) | `shared/generated/`, route files, layouts, theme values |
| shared-logic worker | `shared/rules/`, `shared/demo/` |
| kit worker | `frontend/kit/` |
| journey worker | `frontend/screens/<its screen IDs>/` |
| shared fixer, one request at a time | `shared/` (not the generated part), `frontend/kit/` |
| fixer | only what its task names |
| backend workers | their own area of `backend/` |
| editor, working alone | `shared/`, `frontend/`, `backend/` |
| nobody | `spec/` |

Where `/shared` and the book disagree, `/shared` wins: it holds what you approved.

A route file is a few generated lines that show `screens/SCR-006/Screen.tsx` inside an error boundary. Workers never touch routing. Libraries are installed once and linked into every copy; the bundler has to be told about the link.

## 5. Copies and the publish gate

One broken or half-written file fails the whole Metro build and, likely, holds back everyone's updates ([research](research/expo-and-checks.md)). So the preview only ever shows checked code.

`check` is the gate. It takes the worker's **own** files, lays them on the **newest** app in `staging/`, and asks:

1. Are all changed files inside the worker's folders?
2. Does each file parse, and does every import and imported name exist? (This catches invented component names; the type check catches more.)
3. House rules: theme values only, no unknown style class (they fail silently), no local header or tab bar, texts through `say`, allowed imports and jumps, `testID`s.
4. Type check (one queued, incremental run) and lint of the changed files.
5. Book rules: every part, field and button is there; each button calls its call and handles its errors.

All pass: commit in `staging/` with the screen ID, and build the bundle from `staging/`. **Only a commit that builds reaches the live app**, which then moves forward to it, so nothing has to be taken back. While the files switch, the preview may flash an error for a moment. Do not learn whether it built by just asking a running dev server: right after a change it can hand back the old bundle and pass falsely. Use a one-off export, or make the server prove it saw this commit; which is fast enough is experiment 1. The answer is **pass, fail or did-not-run**; fail lists the first errors, grouped by file.

`write` and `edit` already return step 2's errors at once, so the worker rarely waits for the gate to learn of a typo.

**The gate is a single queue**, so its speed limits how much parallel workers help. If it proves to be the slow point, it takes everything waiting and builds once, going one by one only when that build fails.

**Published is not done.** The worker calls `done` while it is still there. The conductor then opens the screen (with hot reload blocked in that browser, so other publishes cannot disturb it) and runs the screen checks. Failures come back as the answer to `done`; only a pass marks the screen done. What code cannot check (a button that needs a filled form first, a state described only in words) is written as **not checked** in the ledger, is not counted as a try, and is walked again with the whole app.

## 6. Tasks, state, resume

One record per task: `id, kind, versions (harness, book), allowed paths, input, status, tries per fault, restarts, outcome`.

**Status:** `pending, running, needs_user, done, placeholder, failed, blocked, cancelled`.

| Rule | Behaviour |
| --- | --- |
| One conductor per build | an operating-system lock; no lock, no start |
| Done | save the record first, announce after |
| Crash | the live app and `staging/` are reset to their last commit; a running task goes back to `pending`; 5 restarts with no progress, then `blocked` |
| Resume of a screen | a **new** conversation over the files already written; the old task text is not replayed |
| Resume of fixer or editor | replay the saved transcript; give each unanswered tool call an "interrupted" result |
| Unknown outcome (paid call, commit, install) | look first; never send again by itself |
| Stop | a folder is reused only after its processes and writes have really ended |
| Pause | no new task starts; running screens finish or stop cleanly |
| Changed harness or book | mark `blocked`; do not resume blindly |
| Damaged state file | stop; never overwrite what could not be read |

## 7. How a worker ends, and what stops it

A screen worker ends by calling `done` (what it did, what it could not do, questions) or by hitting a limit. A reply with no tool call is nudged at most twice. The result is `done, failed, cancelled` or `timed out`, decided by code, never read from the model's words.

**Three tries for one fault.** Fault = screen + check + error code, not the wording of the message. The count is saved before the try. Tries 1 and 2 are the worker's; try 3 is a strong fixer with a fault report. Then a working placeholder screen, one plain sentence, and the rest go on. Cancels, provider outages and faults of the harness itself are not counted.

**A shared fault is paid once.** The same fault on two screens stops new screens until the shared part is fixed. Each screen has caps on turns, checks and money, and more than a few placeholders stops the phase and tells you.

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

## 8. Models

One settings file gives each job: model, reasoning level, backup, output limit, thinking budget, needs pictures or not, cache warm rule, how many at once, price, endpoint switches.

| Job | Model class (proposal) |
| --- | --- |
| art direction, shared logic, kit, example screens, editor, third try | strong |
| screen builders, backend | middle |
| demo data, small fixes | cheap |
| reviewer | strong, sees pictures, another vendor if possible |

- Before a build, each model gets one tiny call, with a picture for jobs that look. A used-up quota shows here and not at screen 14.
- A job that needs pictures **fails loudly** on a model that cannot see; libraries otherwise drop the picture in silence.
- When pictures must be dropped for size, drop the **oldest**. Keep them as files; show the newest few.
- Set the output and thinking limits yourself; defaults can leave no room for the answer.
- "Reasoning level" means different things per vendor: log the level actually used.
- Chinese and other compatible endpoints need their switches written in the settings.
- Pin the model library; keep our own model and price records.

## 9. Context and cache

| Block | Holds | Size on the 20-screen sample |
| --- | --- | --- |
| Shared (system prompt) | app facts, rules, routes and call signatures, types, kit names, look, house rules | about 18,000 tokens (21,000 on the other sample) |
| Journey (first message) | its paths, routes, call behaviour, shared values, rules; notes from its earlier screens | 8,000 to 19,000 |
| Screen (second message) | the screen's sheet, one layout, its words | about 7,000, at most 10,000 |

- **One fresh conversation per screen.** A journey worker is a queue of screens with a shared journey block and short handover notes, so screen work needs no compaction. Test this against one long conversation.
- The shared block and the tool list are frozen for the whole phase: no paths, dates or worker names in them. Changes are sent as messages.
- **Cache marks** (where a vendor has them): end of the shared block, end of the tool list, end of the journey block, last message. Pi's library sets three of these; we add the journey mark, or every screen pays for that block again.
- **Warm, then fan out:** one worker starts first; the others start at its first words (Claude) or after its first answer (others).
- Long sessions (fixer, editor) clear old tool output in rare big steps, keep the start **and end** of command output (errors sit at the end), and take the list of changed files from git, never from the chat.

## 10. Tools

| Worker | Tools |
| --- | --- |
| kit and screen builder | `read, grep, glob, edit, write, check, look, request, find_image, done` |
| fixer, editor, backend | the above, plus `bash, tap, logs` (editor also `ask_user`) |
| reviewer | `read, look, tap, report`; no write, no shell |

`request` asks for a change in the kit or `/shared`, and also reports "this rule or spec looks wrong". The call **waits for the answer**: one reserved shared fixer, outside the worker cap, does the change, refuses it, or times out and names what to use instead. So no screen is parked and nothing can deadlock. While screens are built in parallel a shared change may only **add** or correct behaviour, never rename. Before each screen, and after each answered request, the worker's copy is brought up to date, and its screen message lists what changed in shared parts since the phase began. `look` and `tap` are our own names over a driver we can swap ([research](research/look-and-tap.md)).

The fixer may also get web search. A new library is never installed during a build: it is a request to you, then added to the template.

**Guards, in our own code:**

- Real path inside the worker's folders, compared part by part, links checked.
- Refuse if the file changed since it was read; exact-match edits only.
- Shell and servers get a short list of environment variables and a private home; no keys.
- We enforce time limits and the number of parallel calls ourselves; libraries declare them and do not apply them.
- Each command runs in its own process group at low priority and is killed as a group.
- Our git commands run with hooks and file watchers off; workers cannot reach `.git`.
- **Nothing in the app folder is loaded as instructions, skills or hooks.** A worker writes that folder.

## 11. Processes

The process manager alone starts the bundler, the API and the phone queue. It picks ports, waits until each is ready, checks health, restarts with backoff, keeps logs read from a position (first errors first), and notes what it started so a later run can kill leftovers. A worker's `server &` dies with its command.

## 12. The web layer

- On connect, the whole state with a sequence number, then changes. Events carry state and file paths, never transcripts or pictures.
- The backend says the phase; the page draws its buttons from that.
- One click per decision. `pause`, `resume`, `approve` and `stop` are separate actions: resuming never approves.
- Messages typed during a build are queued.
- Never wait for the page: a hidden tab must not hang a build.
- Check `Host` and `Origin`. The preview runs on its own origin, and text from it is data, not instructions.
- A user can tap an element and type what is wrong; it reaches the editor as screen ID, element, file and note. The file comes from the generator's own list of IDs (React no longer says where an element was written); a small script in the preview passes the tap to the page.

## 13. Logs

Plain files, no outside service. `build.jsonl`, one line per step: time, screen, worker, model and level used, tool, files, result, error kind, try number, input, output and cached tokens, context size, cost. `app.jsonl`: one line per server call or error. A fault report holds the error, screen, file and line, last log lines, screenshot, last change and earlier tries. Transcripts are append-only, one row per model attempt, so a run can be replayed. The request ID ties a tap in the app to its server lines; the backend keeps an activity table (who did what, before and after) and a `/debug` page; tapping an element gives its file.

## 14. Testing the harness itself

- A fake model that answers, errors and hangs, so scheduling and limits are tested free.
- Kill it mid-build and start again: same result.
- Break each guard on purpose and see its test fail.
- Test each tool on the exact text the model receives.
- Later, since you do not want evals now: a few fixed build books with traps, compared screen by screen.

## 15. Size

The screen limit is a setting (60 now). The shared block is about 18,000 tokens at 20 screens and grows with every route and call. Above some size it must be cut by area of the app, which agent 3 cannot do yet.

## 16. Later: a server with many customers

One build folder and one conductor per build, in its own container. Everything runs on Linux x86-64 except iOS builds and iOS screenshots. State moves from files to Postgres. None of this changes the parts above.
