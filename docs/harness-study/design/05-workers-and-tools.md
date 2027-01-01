# 5. Workers and tools

Names and fixed decisions: [00-decisions.md](00-decisions.md). Chapter map: [01-system-overview.md](01-system-overview.md). **A proposal; nothing is built.**

A **worker** is one model conversation with one role. It reads, it calls tools, it ends. Code decides if the work counts.

Numbers on this page are starting settings **(to be measured)**, unless marked as Pi's own default. Things not checked are marked **guess** or **not verified**.

## 5.1 The worker runner

`src/runner/` wraps Pi's `Agent` class (`pi-agent-core`, pinned). One `Agent` object for each conversation. One harness process holds all workers. Heavy work (type check, tests, builds) always runs in child processes, so one worker never freezes another.

### Which Pi hook does what

| Pi option or hook | Our use |
| --- | --- |
| `initialState` | system prompt, model, `thinkingLevel` (always set), the role's tool list, frozen for the phase |
| `streamFn` | our model port. It adds `maxTokens`, `cacheRetention`, `disableContinuation: true`, `timeoutMs`, `maxRetries: 0`, and waits for the rate limiter. `Agent` has no options for these |
| `sessionId`, `onPayload` | cache key and the fourth Claude mark ([chapter 6](06-context-cache-models.md)) |
| `onProviderStreamEvent`, `message_update` event | heartbeat for the silence watchdog. Not every adapter calls the first, so we use both |
| `beforeToolCall` | block calls after `done` or `cannot`; role rules; stop repeated calls |
| `afterToolCall` | hide secrets, cut long output, add one reminder, count |
| `missingToolError` | "this role has no `bash`; use `check`" |
| `finishTurn` | apply shared changes, count, nudge, budget, decide to end |
| `prepareRequest` | last check of the context budget. It never changes history |
| `steer()`, `steeringMode: "all"` | shared-change notes and nudges |
| `executionMode` on each tool | call order ([5.4](#54-order-of-calls)) |
| `identity: { attribution: null }` | Pi otherwise sends its own attribution headers to vendors |
| `subscribe()` | transcript, build log, ledger. Listeners are awaited, so a call is on disk before it runs |
| not used | `transformContext`, `prepareNextTurn`, `followUp()`: history only grows; model and tools never change inside a conversation |

### The life of one worker

```mermaid
flowchart TD
  A[task from the conductor] --> B[make copy, take lease, build context]
  B --> D[model request]
  D -->|error or silence| E[drop the failed reply, then retry, backup or pause]
  E --> D
  D --> F{any tool call?}
  F -->|no| G[nudge, at most 2]
  G --> D
  F -->|yes| H[run the calls]
  H -->|done, and check passes| Q[gate queue: the worker waits, no model]
  Q -->|the verdict is the result of done| I
  H --> I[end of turn: shared changes, counts, budget]
  I -->|go on, or the gate failed it| D
  I -->|context low| M[handover from code, new conversation]
  M --> D
  I -->|done passed the gate| J[task done]
  I -->|cannot accepted| K[placeholder or question to user]
  I -->|stuck or capped| L[code runs check once]
  L -->|pass| Q
  L -->|fail| N[one try counted: new conversation]
```

| Outcome | Means | Next |
| --- | --- | --- |
| `done` | `check` passed, then the gate passed the task | recorded |
| `cannot` | accepted impossibility | placeholder, or `needs_user` |
| `tries_used` | a fault failed `done` twice | try 3: the same task, copy and lease; a new conversation with a strong model ([chapter 7](07-verification-and-repair.md)) |
| `stalled` | no tool call, loop, no progress, or cut twice | code runs `check` itself (screens) |
| `capped` | turns, time or money of the task | the same |
| `handover` | context low, or model change | same task, new conversation |
| `provider` | retries and backup used up, or a key or billing error with no backup of another vendor | build pauses once, keeps everything |
| `cancelled` | user stopped | kill processes, drop the copy |
| `harness_fault` | our own bug | `blocked`, never counted as a try |

At any limit without `done` (turns, time, money, nudges, repeats, cuts), code runs `check` **once** for a screen task and, if it passes, puts the screen in the gate queue as if `done` had been called, with a code-written note and empty decisions. Kit, rules, calls and data tasks are done only when code finds no stub left and every listed item changed, whether or not the model said `done`; code writes the kit's render tests. So "code decides" holds even if the model never says `done`.

### Limits and trouble

| Trouble | How it is seen | Response |
| --- | --- | --- |
| Slow first token | no event `stream.first_event_s` (120) after the request is sent | abort, retry |
| Stream goes silent | no event for the limit of the reasoning level: `stream.silence_s` (90), `stream.silence_s_high_effort` (300). A long tool argument streams, so it is not silence | abort, retry |
| No progress of any kind | no words and no tool output for `task.stall_s` (360), always above the longest silence limit; a wait for an answer or the gate does not count | abort, retry |
| Silent tool | the tool's own timer (Pi has none) | abort, kill the process group, result `error timeout` |
| Turn cap | `task.turns_max`, per role (5.2) | warn at 80 percent, then `capped` |
| Time cap | `task.minutes_max`, active time only: not waiting for a request, a queue, the gate or the user. A shared fixer's limit grows with the number of requests | `capped` |
| Money cap | `task.cost_max`, per role, against the ledger | `capped`. Build or phase budget: a new task first waits for calls in flight to settle, then pause |
| Reply with no tool call | `finishTurn` | nudge twice ("call a tool, or end with `done` or `cannot`"), then `stalled` |
| Reply cut at length limit | `stopReason: "length"`. Pi runs none of its calls and loops with no cap | tell it to write smaller parts; 2 in a row is `stalled` |
| Same call, same result | key = tool + arguments + result + **copy number** (rises on each change) | warn at 3, stop at 5. `check` after an edit is a new key |
| Two calls taking turns (A B A B) | the last 12 keys (guess) | the same |
| No progress | 8 turns (guess) with no file change and no new check result | one reminder; at 16, `stalled` |
| Edit keeps failing | counted per file | 1st: show the nearest lines. 2nd: read again, smaller anchor. 3rd: `write` the file or split it |
| Refusal or safety stop | `stopReason: "error"` | backup model once, then `needs_user` |
| "Too long" from vendor | `isContextOverflow` in `pi-ai` | harness fault; handover |
| Rate limit, server error | `isRetryableAssistantError` in `pi-ai` | wait, retry in our one layer |
| Key or billing error | the vendor's own code | the backup if it is another vendor, else pause once |
| Laptop slept | wall clock jumped far | restart all timers; do not fail anyone |

Rules for the runner:

1. A retry removes the failed assistant message, then calls `agent.continue()`. Nothing earlier changes.
2. Calls that are blocked or have bad arguments never reach `afterToolCall`. They are counted in `finishTurn` from the error results.
3. A reminder is added to a new tool result, never to an old one. At most one a turn.
4. A copy is deleted and a lease freed only after every tool promise has ended and every child process is dead. Every final state frees the lease: done, placeholder, failed, blocked, cancelled.
5. Pause lets the current turn finish, then stops. Stop aborts.
6. The result of a task is never read from the model's words.
7. After a restart, screen and other fresh roles start a new conversation over their files; fixer and editor replay their saved transcript with the same system prompt and tools. A crash or harness fault never costs a try.

## 5.2 Roles

| Role | Purpose | Model | Reads |
| --- | --- | --- | --- |
| art-director | this app's look, motion and picture style | strong | book's audience and look, reference pictures and taste rules (the harness's default set unless the owner gave one), what recent apps used |
| rules | the book's rules as plain functions | strong | book rules and shapes, app model, generated types |
| calls | one handler for each call of one area | middle | that area's calls, rules, store contract |
| data | demo data and starting sets | cheap | app model, shapes, picture style |
| kit | components and frame, then locked | strong, sees pictures | look, book's component list, library API sheet |
| example | 2 or 3 screens that set the bar | strong | shared, group and screen blocks |
| screen | one screen | middle | the same ([chapter 6](06-context-cache-models.md)) |
| test-writer | starting states and necessary tests, also for every button with no server call, every value a rule works out on screen and every condition written only as a sentence | strong | screen sheet and signatures. **Never the screen's code** |
| reviewer | judge the running app; last, one look at all screens side by side | strong, sees pictures, other vendor if possible | pictures, the app, book, taste rules. **No screen code** |
| shared-fixer | two of them: **look** and **behaviour**. Each takes all waiting requests of its area and commits one change for each | strong | requests, shared code, change log, who uses it |
| fixer | repair a named fault | cheap for small; strong for try 3, in the same task, copy and lease | fault report, the failed task's changes |
| editor | apply a user's wish: edits up to `change.editor_screens` screens itself, hands more to screen workers | strong | wish, impact report, whole app |
| backend | database and files for one area. Sign-in stays the demo login: pick or create a demo user, only the user ID is sent | middle | frontend, `shared/`; book only where silent (requirements 13) |

Tool groups: **R** = `read, grep`, and `glob` for the roles that look over the whole app (art-director, shared-fixer, editor, backend). **W** = `edit, write`. **END** = `done, cannot`. **SEE** = `try, look`. **DEEP** = `bash, tap, logs`.

| Role | Tools | Lease (may write) | Ends with | Turn cap | Money cap, USD |
| --- | --- | --- | --- | --- | --- |
| art-director | R `check model_op request find_image` END | the look part of the app model, by `model_op` only | `done` | 30 | 2 |
| rules | R W `check request model_op` END | `shared/rules/`; the model's store facts by `model_op` | `done` | 80 | 5 |
| calls | R W `check request` END | `shared/calls/<area>/` | `done` | 60 | 3 |
| data | R W `check find_image` END | `shared/demo/` | `done` | 40 | 1 |
| kit | `read grep` W `check request find_image` SEE END | `frontend/kit/` | `done`, then gallery review | 120 | 8 |
| example | R W `check request find_image` SEE END | `frontend/screens/<its IDs>/` | `done`, then the user's yes and one run on a real phone | 80 | 5 |
| screen | R W `check request find_image` SEE END | `frontend/screens/<one ID>/` | `done` or `cannot` | 40 | 2 |
| test-writer | R W `check` END | `tests/<screen, journey, rules or calls area>/` | `done` | 25 | 2 |
| reviewer | `read look tap report done` | nothing | `done` | 30 | 2 |
| shared-fixer | R W `check model_op` SEE DEEP END | look: `frontend/kit/`, `frontend/theme/`. Behaviour: `shared/calls/`, `rules/`, `demo/` | `done` for the batch | 40 | 4 |
| fixer | R W `check request` SEE `tap logs` END (web tools optional) | only what its task names | `done` or `cannot` | 40 | 2 |
| editor | R W `check request model_op find_image ask_user` SEE DEEP END | `shared/` except `generated/`, `model/`, `changes/`; `frontend/`; `backend/`; the model by `model_op`. The test writer writes the tests | `done` | 100 | 8 |
| backend | R W `check request` SEE DEEP END | `backend/<area>/` | `done` | 80 | 3 |

Turn and money caps are per role (`task.turns_max`, `task.cost_max`); the figures are guesses.

**No file tool or shell change is accepted in:** `shared/model/**` (named operations only: `model_op`, or a `request` that code turns into one), `spec/`, `runtime/`, `shared/generated/`, `shared/changes/`, `app/` routes, `global.css`, build and tool config (`package.json`, `tsconfig`, lint, test, bundler config), `.git`, `node_modules`. A worker cannot weaken its own checks, because checkers use the template's config.

**Read scope is per role**, not only write scope. All may read their copy, their skills, their spill folder, and library type files (read only). `inputs/` (the owner's pictures, taste rules, assets and content) is readable, read only, by the workers that need it: art director, kit, example, screen, data, editor and reviewer. Verify's report is in `spec/`. A screen worker's copy holds **no tests and no starting states**: it gets the book's lines and the failure output. The test-writer cannot read `frontend/screens/`. The reviewer reads only sheets and reference pictures.

**No `bash` for parallel screen builders** (requirements 17): installs and builds by many workers break each other. Left out on purpose: `list_directory`, `view_image`, `spawn_agent`, `todo_write`.

## 5.3 Tools

### Rules for every tool

1. Paths are inside the copy. Results show relative paths only.
2. A judging result starts with `pass`, `fail` or `did-not-run`. A check that did not run is not a pass.
3. An error is `error <code>: <what>. <how to fix>`. Lint messages also say the fix.
4. Same input, same text: sorted lists, no ports, no absolute paths, no colour codes, no progress bars. This helps the cache and loop detection.
5. Long output keeps the start and end. The full text goes to `.out/` in the copy (ignored by git, never published) and the path is given.
6. Declared schemas stay simple. We repair common mistakes in `prepareArguments` (Pi does this for `edit`). Pi's validation error repeats all arguments back, which is costly after a big `write`.
7. Shared machine resources have queues: trial slots (`trials.max`), the phone (one), `checks.max` (every `check` and every `bash` command takes one slot) and the gate. Queue wait does not count against the tool's time limit.

| Code | Meaning | Code | Meaning |
| --- | --- | --- | --- |
| `outside_lease` | not your path | `too_large` | over the size limit |
| `read_only` | nobody writes it | `binary` | not a text file |
| `stale_file` | changed since you read it | `secret_path` | refused name |
| `no_match` | `oldText` not found | `timeout` | tool ran too long |
| `many_matches` | `oldText` not unique | `busy` | queue or outside service full |
| `not_found` | no such file | `not_run` | blocked after `done` or `cannot` |
| `bad_args` | schema or value wrong | `harness` | our fault, not counted |

### All tools at a glance

| Tool | Run | Time limit | Output cap | Usual errors |
| --- | --- | --- | --- | --- |
| `read` | parallel | 30 s | 2,000 lines or 24 KB; the whole book or app model 6 KB (D-500); pictures downscaled | `not_found`, `secret_path` |
| `grep` | parallel | 30 s | 100 matches, 500 characters a line (Pi default) | `bad_args`, `timeout` |
| `glob` | parallel | 30 s | 1,000 paths (Pi default) | `bad_args` |
| `edit` | in order | 30 s | changed line ranges, import errors | `outside_lease`, `stale_file`, `no_match`, `many_matches` |
| `write` | in order | 30 s | the same | `outside_lease`, `read_only`, `too_large` |
| `check` | in order | 180 s | first 10 errors a file, 40 in all | `did-not-run` |
| `try` | in order | 600 s | failed tests, console errors | `did-not-run`, `busy` |
| `look` | in order | 180 s | one picture, a short element list | `did-not-run`, `not_found` (state) |
| `tap` | in order | 60 s | what changed | `not_found` (element), covered |
| `request` | in order, alone | wait `request.timeout_min` (15 min) | one answer for each item | `bad_args`, `timeout` |
| `model_op` | in order | 60 s | applied, or refused with why | `bad_args`, `refused` |
| `find_image` | in order | 60 s | up to 6 lines | `busy`, nothing found |
| `done` | in order, ends | 900 s for `check`; the wait for the gate is not timed | the gate's verdict | `did-not-run`, `not_run` |
| `cannot` | in order, ends | 10 s | accepted or refused | `bad_args` (no book line) |
| `bash` | in order | 120 s, max 600 s | head and tail, 16 KB | `timeout`, exit code |
| `logs` | in order | 10 s | 100 lines | `not_found` (no trial yet) |
| `ask_user` | in order, waits | none; saved | the answer | `bad_args` |
| `report` | in order | 10 s | a finding number | `bad_args` |

"In order" means Pi's `sequential` mode. It also works as a barrier: the call starts after the changes listed before it are finished.

### File tools

**`read`** `{ path, offset?, limit? }`. Text, or a picture for png and jpg (reference pictures). It records the file's hash for the stale check.

```text
frontend/screens/SCR-006/Screen.tsx  lines 1-120 of 212
...
[92 more lines. Use offset=121]
```

**`grep`** `{ pattern, path?, glob?, ignoreCase?, literal?, context?, limit? }`. Ripgrep. Skips ignored folders, so libraries and `.out/` are not searched. Result: `path:line: text`.

**`glob`** `{ pattern, path?, limit? }`. Result: sorted paths, one a line (`frontend/kit/Button.tsx`).

**`edit`** `{ path, edits: [{ oldText, newText }] }`. Pi's code, copied. All edits match the file as it was before the call; they may not overlap. Exact first; else whole lines whose spaces, quotes or dashes differ, put in with the file's own indent. What fits is done, what does not is named with the nearest lines. Line endings and byte-order mark are kept. **Since Phase 6 arguments are repaired when their meaning is clear** (`src/tools/lib/repair.ts`): other tools' names (`old_string`, `file_path`), one value for a list, JSON sent as text, code fences round a file, a folder in front of the app's path. A refused write or edit of an unread file brings the file along.

```text
edited frontend/screens/SCR-006/Screen.tsx: 2 places (lines 14-19, 40)
imports: fail  line 3: 'Steper' is not exported by frontend/kit
```

`no_match` shows the closest lines. `many_matches` gives the count and line numbers.

**`write`** `{ path, content, delete? }`. New file, or full rewrite of a file you have read. Creates folders. Refuses placeholder lines such as `// ... rest unchanged` (proposal). Result: line count plus parse and import errors. A starting state (`tests/<screen>/states/*.json`) whose `delay`, `fail`, `rows` or `route` is clear but in another form is put in order as it is written, by `edit` too, and the answer says so (`src/tools/lib/state-file.ts`).

`delete: true` removes a file in your lease: this is the only way to delete, since screen builders have no `bash`. Rename is write new, delete old.

### Judging tools

**`check`** `{ paths? }`. The copy only, in seconds. Empty means all the task touched. Its steps are in [chapter 7](07-verification-and-repair.md). It **never edits a file**; it says what to do. A test for something not built yet shows as *waiting*: it neither passes nor fails.

```text
check: fail  rules fail, types fail, lint did-not-run
frontend/screens/SCR-006/Screen.tsx
  HR-04 line 12: "#FF5500" is not a theme value. Use a theme colour.
  TS2339 line 40: 'totl' does not exist on 'Order'. Did you mean 'total'?
book: part SCR-006:tip from the sheet is missing
```

**`try`** `{ tests?: "all" | "none", only? }`. Builds and serves this copy by itself, opens its routes and runs the tests of its screens. Code takes those tests from live (inside a change: the change copy). A screen worker's copy holds no test files; it sees each failure's book line, what was expected and what was got. Refused if parsing fails.

```text
try: fail  build ok, 7 tests: 6 passed, 1 failed. 2 book lines not run
FAIL SCR-006.t4 "total includes the tip"
  expected "23.50" in SCR-006:total, got "22.00"
console: TypeError: cannot read 'price' of undefined (Screen.tsx:88)
```

**`done`** `{ summary, decisions[], assumptions[], exceptions[{rule, request_id}], states{loading, empty, error, offline}, questions[] }`. Runs `check` on the copy; a failure comes back at once. If it passes, the task joins the gate queue and the call stays open: the worker uses no model and holds no seat. The gate builds the newest live with the task's recorded files and runs the screen's checks and necessary tests, with tests, starting states and tool settings from live. **`done` returns when the gate has judged that screen**, and the verdict is its result. Inside a change the same judging runs on a build of the change copy, in a trial slot. An exception counts only if it names an approved `exception` request; a worker cannot approve itself. The try count is saved before the run, released on a pass, and given back after a crash or harness fault: those never cost a try.

```text
done: fail in the gate. 1 try counted
fault: SCR-006 | test order.total | Screen.tsx | total | assert   try 1 of 3
  expected "23.50", got "22.00"
```

A `did-not-run` step is retried twice, then the task is `blocked`. It is not a try. A missing starting state goes back to the test writer instead.

By kind of task:

- **Test writer:** passes when the tests compile and **fail** on the placeholder and on the shell (every part drawn, nothing working).
- **Kit, rules, calls, data:** no stub left and every listed item changed.
- **A wish about looks:** code must also show that the pointed element's size or pixels **changed**. The user sees before and after, is told it is not proven by a test, and can Keep or Undo.

**`cannot`** `{ reason: "book_contradiction" | "book_impossible" | "missing_input" | "other", book_ref, explanation, suggestion? }`. Code refuses it if `request` could solve it, or if a book reason has no book line. Accepted: placeholder screen, one plain sentence for the user. Not a try.

### Seeing and using the app

**`look`** `{ screen, state?, device?: "web-small" | "web-large" | "phone", dark?, large_text?, full_page?, words_only? }`. Rebuilds the trial if files changed, opens the route in a named starting state (a worker names it; a screen worker cannot read it), waits for motion to settle, returns picture plus element list. Playwright for the web; agent-device for the phone ([research](../analysis/research/look-and-tap.md)).

```text
look: SCR-006, state typical, web-small (browser picture, not a phone)
[picture]
elements: SCR-006:title "Your order"; SCR-006:pay button "Pay 8.40"
measured: text cut in SCR-006:note; contrast ok; not blank
console: none
not shown in a browser: blur, haptics
```

- Pictures are downscaled **before** they enter history and are never removed. `pictures.max` per conversation; after it, `words_only`.
- A close look at one part of the gallery lists that part's elements only; a long list identical to the last one is not sent again (`words_only` lists it).
- A picture identical to the last one is replaced by "same as before".
- The browser cannot show liquid glass, mesh gradient, maps, keyboard handling or shared transitions; `Alert.alert` does nothing there. The result names what it cannot show.
- No simulator on the machine: `did-not-run`. On a model that cannot see, a job that needs pictures fails loudly.
- Screen builders may look only at their own screens.

**`tap`** `{ action: "press" | "type" | "swipe" | "scroll" | "back" | "wait", id?, text?, direction?, screen?, state?, device? }`. A session keeps the app's state between calls; a new `state` resets it.

```text
tap: press SCR-006:pay
route: /order -> /order/done
calls: placeOrder(items=2) ok
console: none
```

It says **"nothing changed"** plainly: a button that does nothing is the commonest fake. It checks that the target is not covered, because a press can pass through an overlay (an open agent-device bug).

### Asking

**`request`** `{ items: [{ kind, what, why, book_ref?, detail? }] }`. One call carries several needs, so a worker waits once.

| Kind | `detail` | Answered by |
| --- | --- | --- |
| `component` | name, props sketch, why kit pieces do not do | look fixer |
| `field` | thing, field, type | code, as a named operation |
| `call` | name, input, output, failures | code adds the signature, then the behaviour fixer writes the handler; one answer |
| `text` | key, words | code, as a named operation |
| `rule_wrong` | rule, quote from book, expected | behaviour fixer; the book wins |
| `test_wrong` | book line, what the failure says was expected, reason | a strong worker that did not write the screen; `task.disputes_max` ([chapter 7](07-verification-and-repair.md)) |
| `exception` | house rule ID, place, why | the shared fixer of that area; listed in the preview report |
| `library` | name, why (also a native module) | the **operator**, never the app's user; nothing is installed in a build |

**The app model changes only by named operations.** Code checks each and applies one at a time; no fixer holds the model, so the two fixers cannot block each other. While screens are built side by side, code refuses to rename or remove. A `field`, `call` or `text` request becomes an operation in code; the art director, rules worker, shared fixers and editor submit operations themselves with `model_op`.

```text
request: done, revision 14. Added Stepper to frontend/kit.
use: <Stepper value={n} onChange={setN} min={1} />
Your copy updates after this reply.
```

Other answers: `already_exists` (where), `refused` (why, what to use instead), `needs_user`, and `timeout` (use X; the screen is listed as degraded). The time limit is `request.timeout_min` (15), counted from the moment the request is made. A request that needs a folder another task holds is answered at once: go on with what exists; a follow-up task runs later. No request waits on a lease. A screen task has `request.max` (5, to be measured). Shared fixers have no `request`: what they need from the model they do with `model_op`. The editor files only `library` requests and meets other needs itself. **Inside a change every request goes to the editor**, into the change copy, never to a shared fixer.

**`model_op`** `{ op, ...values, why }`. One named operation on the app model ([chapter 2](02-book-app-model-generators.md), section 2.6). Only the art director, the rules worker, the shared fixers and the editor have it. Code checks who may use the operation and its values, applies it to this task's copy of `shared/model/`, and answers applied or refused with why. It runs in order, like `write`, and goes out with the task. Result: `model_op: look.set applied`. A look whose meaning is clear in another shape (fonts or motion as names with values, `size`, `ms`, a sentence for `character`) is taken and kept in the record's shape (`src/app-model/ops/look-shape.ts`).

**`ask_user`** `{ question, options[2..4] }`, the recommended option first; the user may type their own answer. Editor only ([chapter 8](08-user-experience-and-changes.md)). The question is saved; after a restart the answer becomes this call's result, so it is not asked twice. Result: `ask_user: user chose "Percent"`.

**`report`** `{ question, screen, where?, weight: "blocks" | "hurts" | "taste", note }`. Reviewer only; the harness attaches the last picture. Findings are a list for the fixer, not a veto. Result: `report: finding 3 saved (hurts, SCR-006)`.

### The rest

**`find_image`** `{ query, use: "hero" | "card" | "avatar" | "empty" | "background", orientation?, count? }`.

- Source: Pexels. Pixabay only as a backup (its rules forbid mass automated use; requirements 19).
- **One style per app:** the art director writes picture style words into the app model; the tool adds them to every query.
- **Never hotlinked:** the file is downloaded, resized, and saved with a licence record (source, author, link, licence, date). Attribution duties: **not verified**.
- Caching: the same query and style return the saved result; files are named by content hash and shared across builds. Obeys the source's rate limit.
- Where it goes: **code** saves it under `shared/demo/pictures/<hash>` with its record, and it goes out with the task. Add-only, never overwritten, so it cannot undo another change. The screen uses an ID, not a path.
- Search text from the source is untrusted: cut short, never followed.

Result: `img_a91f landscape "flat white on a wooden table" Pexels, licence saved. Use <Picture id="img_a91f" />`. If nothing is found or the source is busy, use the kit's stand-in and say so in `done`.

**`bash`** `{ command, timeout? }`. Fixer, shared-fixer, editor, backend. Runs in the copy under [5.6](#56-the-execution-boundary). Each command takes one of the `checks.max` slots. Background processes die with the command. No installs, and no git (`.git` is out of reach). After each command the harness adds the leased files it changed to the task's recorded list; anything outside the lease is reported and never published. Result: `exit 1 after 14 s`, first and last lines, `full: .out/bash-7.txt`.

**`logs`** `{ source: "server" | "console" | "app" | "bundler" | "build", contains?, request_id?, lines? }`. Only this task's trial. First errors first, read from where the last call stopped. Result: `server: req_8k2 placeOrder refused already_exists  shared/calls/orders/place.ts:31`.

### Optional tools

| Tool | Parameters | Rule |
| --- | --- | --- |
| `apply_patch` | `{ patch }` | replaces `edit` for models that do better with it. Chosen at conversation start, same guards |
| `web_search`, `web_fetch` | `{ query }`, `{ url }` | fixer only, off by default. Run by the harness, not the shell. A second model call **with no tools** reads the page; the fixer gets its summary. Listed domains only |
| `lsp` | `{ op: "definition" or "references" or "hover", path, line, symbol }` | later, for big apps |

## 5.4 Order of calls

| Reply holds | What happens |
| --- | --- |
| only `read, grep, glob` | run at once. Our wrapper allows 8 at a time (Pi has no limit) |
| any other tool | **the whole reply** runs one at a time, in the model's order (this is how Pi works) |

Marked `sequential`: `edit, write, find_image, model_op, check, try, look, tap, bash, logs, request, ask_user, report, done, cannot, apply_patch`.

```ts
beforeToolCall: async ({ assistantMessage, toolCall }) => {
  const calls = assistantMessage.content.filter(c => c.type === "toolCall");
  const at = calls.findIndex(c => c.id === toolCall.id);
  const end = calls.findIndex(c => c.name === "done" || c.name === "cannot");
  if (end !== -1 && at > end)
    return { block: true, reason: "not_run: done or cannot ends the task. Put this before it." };
  if (at === end && run.copyWillChange)
    return { block: true, reason: "not_run: your copy changes after this reply. Call it next turn." };
  return guards.before(toolCall);
}
finishTurn: async (turn) => {
  run.count(turn);                  // also blocked and invalid calls
  await run.applySharedChanges();   // update the copy, then agent.steer(note)
  return run.shouldEnd(turn) ? { action: "end" } : undefined;
}
```

A mixed reply is sequential, so Pi runs `beforeToolCall` **just before each call**: an earlier `request` has been answered by then, which the second test relies on. In an all-read reply it runs for all calls first.

| Around | Calls before it | Calls after it |
| --- | --- | --- |
| `done`, `cannot` | run first, in order | do not run, and are told so, even if `done` failed |
| `request` | run first | run after the answer, **on the old copy**. The result says so |
| `request` then `done` in one reply, and something changed | | `done` is refused once; call it next turn |

The copy is updated only in `finishTurn`: after every result, never while a tool runs. Hashes of changed shared files are dropped, so an old read cannot justify an edit. After `finishTurn` ends a run, queued notes are cleared.

## 5.5 Guards

All are our own code, with a test that breaks each one on purpose.

| Guard | Rule |
| --- | --- |
| Real path | resolve the deepest existing folder, then compare **part by part** (`SCR-00` is not `SCR-006`). macOS ignores letter case and has two accent forms: compare the name as stored on disk |
| Links | refuse a link that leads out; refuse to write a file with more than one hard link; the gate refuses new links |
| Lease | checked at each write **and again at the gate**. Only the task's recorded list is published (what its own tools wrote or deleted, `bash` included, and pictures saved by code), never a folder comparison: `bash` and test code can write anywhere the process can |
| Stale file | hash at read; differs at edit or write: refuse |
| Exact edits | no loose match (5.3) |
| Size and binary | `write.max_bytes` (200 KB, guess); NUL byte means binary; a long screen is told to split |
| Secrets | names such as `.env*`, `*.pem`, `id_*`, key stores are refused. Known key shapes and the harness's own key values are masked in every result, transcript and log **before** saving |
| Processes | each process that runs model code in its own process group, low priority, killed as a group (on macOS stop, then kill, as Pi does) |
| Environment | allow list only: `PATH`, private `HOME` and `TMPDIR`, locale, `CI=1`, the trial's address. No key, token, agent socket |
| Private home | new and empty per task: no `.ssh`, `.npmrc`, git settings |
| Network | every process that runs model code: this machine only (enforced only by the sandbox, 5.6). The web tools run in the harness |
| Git | only code runs git, in copies too. A worker has no git tool and cannot reach `.git` (the file tools refuse it, the sandbox denies it to shells). Code writes a copy's git settings afresh before each command, with hooks, watchers and filters off and global settings ignored |
| Own checks | tests, starting states and check settings come from live (inside a change: the change copy) and the template, never from the worker's copy. A screen worker's copy holds no tests |
| Test values | code refuses a screen that holds values taken from test data or starting states |
| App folder | **nothing in it is loaded as instructions, skills, hooks or config for the harness**. A worker writes that folder |

### Text that tries to give orders

App data, book text, web text, search titles, logs, test output and **words inside pictures** are data. The prompt says so. The real defence is not the prompt: tools and lease are fixed by code, keys are never in context, and no result can add a permission. The worst a fooled screen worker can do is write a bad file in its own folder, which checks and the gate then judge.

## 5.6 The execution boundary

The limits cover **every process that runs model-written code**, not only the shell: unit tests in `check`, trials (`try`, `look`, rechecks, journey tests), the gate's build, start test and screen tests, the preview and its server, and worker shells.

A **copy** is its own local git clone of live, not a worktree, so work in it cannot move live's history. Clone without hard links, or a shell could still damage the objects the two share. A screen worker's copy is checked out without `tests/`.

| Part (decisions 11) | Gives | Does not give |
| --- | --- | --- |
| Short environment list | a script cannot read keys from its environment | keys on disk are still readable |
| Private home | tools do not pick up your settings or logins | a full path to your real home still works |
| Work inside its own folder | relative writes stay there | a full path goes anywhere, `live/` included |
| Shared libraries read only (file permissions) | stops accidents | the same user can change the permission back |
| No network beyond this machine | the rule for every such process | **not enforced without a sandbox** |
| Time, memory, output limits | stops runaways | macOS has no solid memory limit per process (guess): the process manager watches and kills |
| Keys read into the harness's memory | never in its environment or a child's | the `.env` file can still be read |

**macOS `sandbox-exec`** could add: writes only in the process's own folder, `.out/` and temp; no reads of your home and keys; network to loopback only, listed ports only; no signals to other processes. It is marked deprecated, **not verified on macOS 26**, and does not nest, so it may fail if the harness itself runs inside a sandbox. Watch for: a file-watch daemon that lives outside the box (turn it off, guess), and the headless browser, which brings its own sandbox and should stay outside. Test this before relying on it.

**What stays unprotected,** honestly:

1. Without a sandbox or container, model-written code runs as you: it can read what you can, **the harness's `.env` included**, write anywhere you can, and use the internet. The path guards cover the file tools only.
2. That includes writing into `live/` by its full path. Before publishing, compare live's commit and files with the harness's record.
3. The harness's own web server listens on this machine, so a worker shell can reach it. The token of [chapter 8](08-user-experience-and-changes.md) is what stops an "approve": keep it out of files, and deny the port in the sandbox.
4. Other local servers on this machine stay reachable.

This is enough for one person building their own apps. It is not enough for customers. The server version puts each build in a container: only the copy mounted, no network, limits by the kernel, no keys inside.

## 5.7 Skills, packs, MCP and plugins

```text
skills/<name>/SKILL.md          ours
skills/<name>/reference/*.md    longer text, read when needed
skills/vendor/<pack>/<name>/    copied packs, with their licence file
```

```yaml
---
name: motion
description: Which of the app's 4 motion styles to use, where, and when not to move.
roles: [art-director, kit, example, screen]
load: full      # full = in the system prompt. listed = name and description; read on demand
version: 1
source: ours    # or pack name, commit, licence
---
```

Our own loader reads these (names lower case with hyphens, description under 1,024 characters, the common Agent Skills form). Core skills of a job are loaded in full and frozen for the phase, because a skill the model never opens does not help. The rest are listed by name (requirements 18).

| Skill | Teaches | Given to |
| --- | --- | --- |
| `art-direction` | choose palette, fonts, navigation and character, unlike the last apps | art-director; kit |
| `layout` | what comes first, spacing, position, one main action | kit, example, screen, reviewer |
| `depth` | turn a feature into all its steps, states and links | example, screen, editor, test-writer |
| `motion` | which of the 4 styles, where, when to stay still | art-director, kit, example, screen |
| `pictures` | what to search, one style, crop, stand-in | art-director, data, kit, screen |
| `demo-data` | believable people, prices, dates and texts | data, test-writer |
| `journeys` | routes, what is passed on, going back | example, screen, editor, test-writer, reviewer |
| `repair` | from fault report to smallest fix | fixer, shared-fixer |
| `edit` | find everything a change touches | editor |
| `backend` | from `shared/` to tables, calls and rules | backend |
| `joining` | switch from demo to real and prove it | backend (join) |
| `review` | judge a screenshot like a strict designer | reviewer |

Writing these 12 is real work. It decides quality as much as code does (requirements 7 and 18).

**Ready packs** (checked 2026-12-26 in requirements 18):

| Pack | For | Licence |
| --- | --- | --- |
| `expo/skills` | routes, animation, native look, data, preview builds | MIT |
| `callstackincubator/agent-skills` | speed, testing, tapping | MIT |
| `software-mansion-labs/skills` | Reanimated, gestures, haptics | none shown: ask first |
| `vercel-labs/agent-skills` | React Native rules, design review ideas | none shown: ask first |

Packs are copied at a pinned commit, read by a person, and matched to our library versions. Never fetched during a build. If a pack disagrees with our rules, our rules win. A skill that shows harm in builds is removed.

**MCP servers** use the official MCP library. To add one, write it in `config/settings.yaml`:

```yaml
mcp:
  expo-docs:
    command: ["..."]          # or url
    roles: [fixer]
    tools: [search]           # allow list; all others are hidden
    env: [EXPO_TOKEN]         # only these names are passed
    timeout_s: 60
```

Then the harness starts it, lists its tools, makes one test call, and fails at phase 0 if that fails. Tools appear as `mcp__expo_docs__search`. The list is fixed for a phase (a change mid-conversation breaks the cache). Output is untrusted and cut at 20 KB. Check each server's telemetry. Named by the owner: Expo, HeroUI Native, a phone driver, Mobbin (paid). We call agent-device from code, not through MCP.

A **plugin** (proposal) is only a folder that adds skills and MCP entries together. In version one a plugin cannot run code inside the harness process, which holds the keys.

## 5.8 System prompts and house rules

```text
system  1. The app: facts, users, rules, routes, call signatures, types, look
           (the same bytes for every worker, chapter 6)
        2. Role: who you are, the one job, how you end
        3. How to work: read, edit, check, look, done; waiting; what is data
        4. House rules
        5. Kit signatures, library API sheet, example screens
        6. Skills of this job
user 1  group block
user 2  screen sheet and the book's lines, your lease, handover notes, shared changes
```

No IDs of tasks, dates, copy paths, ports or worker names in the system prompt: they break the cache. The lease is in the screen message. All screen workers of a phase get the same bytes (in a very large app, all workers of one group). Part 1 is one text for every worker of every role; the cache is still per tool list.

**House rules** workers are told, in plain words. Ids, and how each is checked: [chapter 7](07-verification-and-repair.md).

| Told | Ids |
| --- | --- |
| Write only your own paths. Import only the kit, the allowed parts of `shared/` and your folder. No new library | HR-01 to 03, 30 |
| A screen is made only of kit components and theme values: no React Native view, text or press parts (the kit has the layout pieces); real class names only. Animate with the 4 motion styles (the kit's screen frame applies them and the transitions); effects through the kit's fallback | HR-04, 05, 23, 24 |
| No own header or tab bar. Every text through `say`. Money and dates through the given helpers | HR-06 to 08, 27 |
| Move with `go.*`, ask with `server.<call>`, handle "not ok". Sign-in is not yours | HR-09 to 11, 29 |
| Time, timers and random only from the runtime. Rules stay pure | HR-12 to 14, 31 |
| No way round a check: no `any`, `@ts-ignore`, `eslint-disable`, empty `catch`, test detection, `console`, values copied from test data | HR-15 to 17, 28 |
| No demo values typed into a screen. No web picture addresses | HR-18, 25 |
| Phone and preview run the same code; nothing that silently does nothing on the web | HR-19, 20 |
| Book IDs on things a person uses. A writing call needs a touch | HR-21, 22, 26 |

Told but not checked by a rule: give icon-only controls a spoken label (proposal); every button does something; loading, empty and error states (tests check the last two); you have no test files, so if a failure looks wrong, dispute it (`test_wrong`); the book outranks your opinion, so never work around it in silence. The only way round a house rule is an approved `exception` request.

## 5.9 Small things that will bite

| Case | Answer |
| --- | --- |
| The model writes a tool call as plain text | counts as no tool call; the nudge says to use the tool interface |
| The model invents a library or icon name | `check` says it does not exist |
| Two edits of one file in one reply | run in order; the second sees the first's result |
| Real path check against linked libraries | the shared library folder is a listed read-only root |
| `records.json` is one long line | grep output is cut at 500 characters. Give a pretty, read-only view beside it (guess that it is needed) |
| A crash between a tool and its result | screen and other fresh roles start a new conversation over their files. Fixer and editor replay their transcript; the unanswered call gets "interrupted". Nothing is re-run by itself, and no try is counted |
| Try 3, after `tries_used` | the same task, **the same copy** and lease; a new conversation with a strong model gets the fault report and the diff so far |
| A test for something not built yet | marked *waiting*: it neither passes nor blocks |
| Disk or memory low | no new worker starts; say which |
| Time zone, language, currency in trials | taken from the app model and the starting state, not from your machine |
| The Mac sleeps mid-build | keep it awake (guess: `caffeinate`); timers restart on wake |

## 5.10 To be measured or checked first

Every cap and timeout here. How many type checks and trials one 16 GB Mac can run at once. How long a gate batch takes, which is how long `done` stays open. `sandbox-exec` on macOS 26 with bundler, tests and browser inside. The cost of one `look` against `words_only`. Whether switching off loose edit matching raises edit failures.
