# pi: the durable runtime, remote environments, telemetry and evals

Read `pi/packages/durable`, `env`, `telemetry`, `evals` at commit 9980760. Entry and core files read; the rest searched (see section 8).

## 1. In short

- `pi-durable` is a second agent harness in the same repository, built so that a run survives a crash. Every step is saved before anything is shown.
- It is not the CLI's loop. It has its own loop, written as saved "tasks". The server app `apps/roam` runs on it; the `coding-agent` CLI does not.
- The crash design is the best thing here: record the intent, run the effect, record the outcome; a tool says whether it may be run again.
- It is young. It calls itself experimental and breaks its API often.
- It has no limit on parallel work, no rate limit, no cost limit, no folder guard, no file versions.
- Verdict: **rewrite** a small version of the design for our harness. Do not build on the package yet. Telemetry: **idea**. Env: **leave** for now. Evals: **idea**.

## 2. What it is for

A normal agent loop keeps its state in memory. If the process dies, the run is lost, or the log must be replayed and guessed at.
Durable keeps the whole state in storage, so that a new process opens the same storage and goes on. It was built for hosts that can be stopped at any time, such as Cloudflare Durable Objects (`pi/packages/durable/README.md:1070`).

| Word | Meaning here |
| --- | --- |
| Harness | one open storage plus the code that runs agents on it |
| Conversation | one transcript with its own model, tools and folder |
| Entry | one record of the transcript; never changed after writing |
| Task | a saved state machine; it writes a checkpoint (where it is) at each step |
| Document | saved JSON state next to the transcript (queue, running tools, spend) |
| Commit | one atomic write of entries, documents and tasks together |
| Extension | a named bundle of tools, prompt sections, hooks and task types |

Relation to the other loop:

| | `packages/agent` | `packages/durable` |
| --- | --- | --- |
| State | memory; the host saves | storage; saved before shown |
| Turn | a function loop | tasks `pi.generation`, `pi.tool`, `pi.compaction` |
| Sub-agents | not in this part | conversations owned by a task |
| Used by | coding-agent | `apps/roam` |

- The agent package removed its own experimental harness and tells users to use `pi-durable` for saved sessions (`pi/packages/agent/CHANGELOG.md:86`).
- Searched `pi-durable` in all of `packages/` and `apps/`. Users: `apps/roam` (dependency at `pi/apps/roam/package.json:148`; it opens the harness at `pi/apps/roam/plugins/harness/runtime.ts:479`) and `packages/env`. In `coding-agent` the only hit is an examples `tsconfig.json`; none in its `src` or `package.json`.
- Durable has its own copy of read, write, edit and bash (`pi/packages/durable/src/tools`).

### How mature

| Fact | Proof |
| --- | --- |
| "Experimental. The API changes without notice" | `pi/packages/durable/README.md:3` |
| Version 1.12.0 | `pi/packages/durable/package.json:3` |
| 1.0.0 on 2026-10-01, 1.12.0 on 2026-12-25 | `pi/packages/durable/CHANGELOG.md:542`, `:5` |
| 10 "Breaking Changes" headings in that file | `grep -c Breaking CHANGELOG.md` |
| Saved task format of `pi.tool` is already at version 5 | `pi/packages/durable/src/harness/tool.ts:174` |
| 118 test files, about 62,000 lines, for about 34,500 lines of source (testing kit not counted) | `git ls-files` plus `wc -l` |
| A normative spec of 7,761 lines | `pi/packages/durable/docs/spec.md` |
| No TODO or FIXME in `src` | `grep -rn "TODO\|FIXME\|XXX\|HACK" src` found nothing |

The git clone is shallow (one commit), so history and number of authors are **not checked**.

## 3. How one request goes through it

```mermaid
flowchart TD
  S[submit: user entry + generation task, one commit] --> P[prepare: system entry, check size]
  P --> R[request: stream the model]
  R -->|tool calls| T[one tool task per call]
  T --> E[intent commit -> execute -> result commit]
  E --> P
  R -->|answer| D[answer entry; submission done]
```

1. `submit()` writes the input and a generation task. A repeated `requestId` in the same conversation returns the first submission, so a retried HTTP call does not start two runs (`pi/packages/durable/README.md`, "Persist and Resume").
2. A scheduler reserves every task that can run and starts it (`pi/packages/durable/src/harness/scheduler.ts:1968-1976`).
3. `prepare`: render prompt sections, compare with what the model has already seen, append only the difference, compact if too big, then save the `request` checkpoint with the last entry to send (`src/harness/generation.ts:204-290`, `src/harness/prompt.ts:70`).
4. `request`: stream. Partial text is committed at most every 100 ms and reaches storage within about 1 s (`src/harness/agent.ts:37-41`). Errors are classified: retry, compact, or fail (`src/harness/generation.ts:840-940`).
5. Tool calls: one commit writes the assistant entry, one tool task per call, and puts the generation to `waiting` on them (`src/harness/generation.ts:1204-1255`).
6. Each tool task: check arguments, run `beforeTool` hooks, commit the intent, run, run `afterTool`, commit the result (`src/harness/tool.ts:186-235`, `:406-424`).
7. When all tool tasks ended, the generation starts the next generation. When the model answers with no tool call, the input is marked done.

## 4. Against our needs

| Need | Level | Proof | How good |
| --- | --- | --- | --- |
| N1 loop | has | `generation.ts:204`, `:1204`; `maxTurns` at `:1319-1347` | Streams, steers, follow-ups, abort; `maxTurns` is unset by default; no limit on tokens or time of a run |
| N2 repair | partly | retry `generation.ts:908-913`, `agent.ts:23-28`; crash counter `scheduler.ts:2030` | 3 retries for model errors; tool errors go back to the model; no repeat detector (searched `repetition`, `doom loop`, `same tool call`) |
| N3 tools | partly | `src/tools/`, `README.md` "Extensions" | read, write, edit, bash, tool search, code mode; tools chosen per conversation; no grep or glob tool in `src/tools` |
| N4 editing | has | `src/tools/edit.ts:55`, `src/tools/file-mutation-queue.ts:31-33` | Exact-text edits with repair of bad argument shapes; the lock is one process only |
| N5 context | partly | `prompt.ts:70`, `compaction.ts:303` | Prompt changes are appended, so the cache survives; each conversation gets its own cache key (`provider.ts`, `ai/src/api/openai-responses.ts:364`); no warm-first step in durable |
| N6 parallel | partly | `scheduler.ts:1968-1976`, `README.md:1093` | Many conversations at once, but **no concurrency cap, no queue, no rate limit** (searched `maxConcurren`, `semaphore`, `rateLimit`, `maxParallel`; the only cap found is 4 classify or image calls at once from code mode, `codemode/models.ts:44`) and **no folder guard** |
| N7 pause, resume | partly | `scheduler.ts:487-531`, `README.md` "Signals" | Crash resume is very good; pause is close-and-reopen or abort-and-continue; **no file versions or git** (searched `git commit`, `git add`, `git stash`) |
| N8 models | partly | `README.md` "Per-Conversation Agent", `usage.ts` | Model per conversation, stored; **no backup model** (searched `fallbackModel`, `backupModel`) |
| N9 seeing | partly | `harness/telemetry.ts:50`, `task-graph.ts`, `view.ts` | Live views and task graph are good; no ready-made log line; telemetry has IDs only |
| N10 skills, MCP | partly | `tool-search/tool-search.ts:35` | Deferred tools loaded by search; no skills and no MCP client here (searched `skill`, `mcp`) |
| N11 running apps | partly | `env/index.ts:458`, `packages/env` | Environment is an interface, one per conversation; remote over SSH; no sandbox |
| N13 web product | partly | example `28-sandbox-per-conversation.ts` | One process per storage; isolation between customers is our job |
| N16 testing | has | `ai/src/providers/faux.ts:713`, `durable/src/testing/runner.ts:13` | Fake model, fake clock (`now`, `setTimer`), storage test suite any backend can run |
| N17 one person | partly | section 7 | Clear spec, but large and fast-moving |

Not in this part: N12 (only that `read` can return an image), N14, N15.

## 5. What to take

Lines are `wc -l` of the source file. Paths start at `pi/packages/`.

| What | Files | Lines | Verdict | Drags in | Why |
| --- | --- | --- | --- | --- | --- |
| Intent, effect, outcome; `replay: safe/unsafe` | `durable/src/harness/tool.ts` | 1,708 | rewrite | task engine, Chord | The core of safe resume |
| Task record: checkpoint, status, restart counter, sleep, signals, wait-on-children | `durable/src/harness/scheduler.ts`, spec 5.1-5.7 | 3,412 | rewrite (a much smaller one) | Session, Chord | Our orchestrator needs exactly this |
| Charging a crashed model request as a failed attempt | `durable/src/harness/generation.ts:582-628` | 47 | copy the logic | none | Stops crash loops |
| Prompt and tool changes as appended deltas | `durable/src/harness/prompt.ts` | 125 | rewrite | a transcript that can hold system messages | Keeps the prompt cache |
| Idempotency key on submit (per conversation) | `durable/src/harness/submissions.ts` | 320 | idea | none | Web retries |
| Per-file write queue | `durable/src/tools/file-mutation-queue.ts` | 55 | copy | an `ExecutionEnv`-like path resolver | Small and correct |
| `ExecutionEnv` interface (files + shell) | `durable/src/env/index.ts` | 461 | idea | - | The seam for sandbox and folder guard |
| Storage conformance tests | `durable/src/testing/storage-conformance.ts` | 2,045 | idea | - | If we write a Postgres backend of our own |
| Telemetry schema (typed span names, content-free) | `durable/src/harness/telemetry.ts`, `telemetry/src` | 139 + about 1,200 | idea | - | Good naming discipline |
| Remote environment daemon | `env/` | about 3,900 TS + 19,900 Rust | leave | Rust, SSH | A container per build is enough for us |
| Paired evals with "blocked" pairs | `evals/src/report.ts` | 484 | idea | paid model, Docker | Honest comparison of two harness versions |

Note: for edit matching, take the CLI's version, not durable's. The CLI keeps the bytes outside the changed ranges, including mixed line endings (`pi/packages/coding-agent/src/core/tools/edit-diff.ts:21`); durable restores one line ending for the whole file. Durable's edit has the same fuzzy rewrite of touched lines into plain characters (`pi/packages/durable/src/tools/edit-diff.ts:30`, `:128`).

Cost of using the package as it is: `pi-durable` needs `pi-ai`, `chord`, `pi-codemode`, `pi-images`, `pi-schema`, `pi-telemetry`, `photon`, `diff` and Node 22.19 or newer (`pi/packages/durable/package.json`).

## 6. How the best pieces work

### 6.1 Three-part step: intent, effect, outcome

Rule (`durable/docs/spec.md:2435`): commit the intent phase; do the outside effect; commit the outcome or the next phase.

A tool task's checkpoint is one of:

```ts
{ phase: "call" }                                  // nothing has happened
{ phase: "execute"; arguments; replay: "safe" | "unsafe" }  // it may have happened
{ phase: "parked"; arguments; replay; checkpoint? }  // waiting on the outside world
```

- `execute()` runs in the same call that committed `execute`. So the handler for phase `execute` is reached **only by recovery** (`tool.ts:275`).
- On recovery it runs again only if the saved policy **and** today's tool both say `safe` (`tool.ts:281`).
- Otherwise the model gets an error result made of the partial output already saved, plus "Tool X was interrupted and may have partially run" (`tool.ts:302-305`). The run goes on; the model decides what to check.
- What the model reads: the saved output, then a harness block (the test at `durable/test/harness-tools-recovery.test.ts:130`):

```text
run 1
<harness>
[error] Tool work was interrupted and may have partially run
</harness>
```

- A crash before the intent reruns the `beforeTool` hooks. Their side effects must be safe to repeat.
- The default is `unsafe` (`tool.ts:231`). Only `tool_search` and code mode say `safe` (searched `replay:` in `src/tools`, `codemode`, `tool-search`). So even the built-in `read` is not rerun.

What this means:

| Thing | Guarantee across a process crash |
| --- | --- |
| Unsafe tool | at most once. It may also be zero times while the model is told "may have run" |
| Safe tool | at least once |
| Model request | at least once; a resend may be billed twice |
| Saved entries and tasks | exactly once (atomic commit) |
| Power or host failure on SQLite | weaker: `synchronous = NORMAL`, the newest commits can be lost (`durable/README.md:1068`), so an effect may run with no record of intent |

There is no exactly-once for outside effects. A tool that needs it must make its own key first with `api.memo(name, value)` (first writer wins, saved) and pass it to the outside service (`README.md`, "Tools that park").

### 6.2 What is saved after each step

| Moment | Saved |
| --- | --- |
| Input accepted | user entry, submission, generation task |
| Before the request | system entry (if changed), checkpoint `request` with `cutoff`, model, thinking level, options |
| While streaming | partial answer in the live document, deferred, at most about 1 s late |
| Answer with tool calls | assistant entry, tool tasks, generation `waiting` |
| Before a tool runs | checkpoint `execute` with final arguments and replay policy |
| While a tool runs | partial output, throttled |
| Tool ends | result entry, task terminal |
| Retry wait | `sleeping` with `until` |

The model, thinking level and options are fixed in the checkpoint, so a resume sends the same request.

### 6.3 Coming back after a crash

`open()` reads every live task (`scheduler.ts:487-531`):

1. A task still `running` becomes `pending` and its `restarts` count goes up by one (`:512-515`).
2. `resume()` starts the scheduler (`:533`). Nothing runs before that, so a viewer can open safely.
3. Any new checkpoint resets `restarts` to zero (`:3314-3318`).
4. At `restartLimit` (default 5, `agent.ts:61`) the task is ended instead of run again, so a task that kills the process cannot loop forever.
5. A generation that was mid-request records the partial answer as an aborted entry, waits a backoff, and counts one retry attempt (`generation.ts:295`, `:582-628`). With no retry left the run ends with reason `interrupted`.
6. A phase that returns without changing its checkpoint is a fault: "returned without durable progress" (`scheduler.ts:2450-2455`). This one rule prevents silent spin loops.

A normal `close()` does not count as a restart. The same request is simply sent again.

A saved task whose code is missing or has a newer format is "blocked", not lost; each task type has a `version` and a `migrate()` (`scheduler.ts:2178-2212`).

### 6.4 The task tree

States: `pending`, `running`, `waiting` (on other tasks), `sleeping` (until a time or a signal), `completing` (result decided, children still running), `terminal` with outcome `completed`, `failed`, `aborted`, `orphaned` or `faulted` (`docs/spec.md:2103-2175`).

- A task waits on children with a policy: `allSettled`, `failFast` (first failure stops the others), or `any`.
- Abort flows down and runs from the bottom up, so each task undoes its own work.
- A waiting or sleeping task uses no process. It is woken by time or by `harness.signal(taskId, ...)` (a person's answer, a webhook). Each signal key is used once.
- A conversation can be owned by a task. That is a sub-agent. A safe sub-agent tool finds its existing child after a restart and reuses it (`README.md`, "Abort and Subagents").
- `background: true` marks work that survives the parent's Stop. Roam starts its subagents this way (`pi/apps/roam/plugins/subagents/tool.ts:386`), so there the parent's Stop does not reach them.

This maps well to us: build task → `/shared` task → kit task → journey tasks (`allSettled`) → checks → wait for the user's **Build backend** signal.

### 6.5 Prompt changes without breaking the cache

- Each prompt section has a key. Before a request, durable replays what the model has seen and appends only changed, new or removed sections and tools as one system entry (`prompt.ts:70-95`).
- A section keeps its place when its text changes. Nothing earlier in the transcript is rewritten.
- After a compaction or reset a full fresh baseline is written.
- The first system message is moved to the front of the context; without that, a later tool change would rewrite the request's tool list (`docs/spec.md`, section 2.1 rule 10).
- How each provider renders a system message in the middle of a chat is the model layer's job: **not checked**.

### 6.6 Compaction and tool handling: only the differences

- Two thresholds: above `window - 16,384` tokens the request waits for a summary; 32,768 tokens earlier a summary starts in the background while work goes on. About 20,000 recent tokens are kept (`agent.ts:30-35`; `docs/spec.md:5687` onward, section 8.3).
- Old entries stay in storage; the summary is one entry that says where the context now starts.
- A tool can park (sleep holding no process) and later run again with a saved checkpoint; `beforeTool` can park too, which gives a durable approval gate.
- A tool can end the run (`terminate`), clear the context with a note (`handoff`), or load more tools (`addTools`).
- Output limits are 2,000 lines or 50 KB (`src/truncate.ts:12-13`).
- One tool marked `sequential` makes the whole round sequential; the default is parallel (`generation.ts:1217`).

### 6.7 Environment and remote machines

- All file and process access goes through `ExecutionEnv` = `FileSystem` + `Shell` (`durable/src/env/index.ts:458`). The host gives one per conversation: `env: ({ conversationId }) => ...`.
- `pi-env` is the remote version: a Rust program copied over SSH, named and checked by its SHA-256 (`env/README.md:20`).
- Protocol: frames on stdin and stdout: `u32 length, u8 type, u32 request id, u32 jsonLength, JSON, bytes`; types request, result, error, event, cancel, ping; max 16 MiB (`env/docs/protocol.md:21-52`).
- Both sides ping every 5 s; after 30 s of silence the daemon kills the process groups it started (`protocol.md:74`). "Kept terminals" are the exception.
- It offers file operations, `exec`, a plain-pipe `process`, a terminal, file watching, and `fetch` from that machine.
- What a sandbox would need: nothing special. Start the daemon inside the container and give the `Connection` a command or a byte stream (`env/README.md`, last part). The daemon itself adds **no isolation**: it has the full rights of its user (searched `jail`, `chroot`, `landlock`, `seccomp`, `confine` in `env/src`, `env/daemon/src`, `env/docs`; only one comment about Android seccomp).

### 6.8 Telemetry and evals

Traced:

| Name | What |
| --- | --- |
| span `pi.durable.submit` | admission of one input |
| span `pi.durable.phase` | one phase of one task: `task.id`, `task.name`, `phase`, `attempt`, `resumed`, `outcome`, `tool.name`, `tool.call_id` |
| events | `entry`, `submission`, `checkpoint`, `replay`, `report` |
| metrics | `pi.durable.phase.duration`, `pi.durable.tasks.active`, `pi.durable.reports` |
| model layer | spans `pi.ai.request`, `pi.ai.poll`; counters `pi.ai.tokens` (input, output, cache read, cache write), `pi.ai.cost` (`ai/src/telemetry.ts:64`) |

- No prompts, arguments or results in attributes; IDs point into the transcript (`harness/telemetry.ts:50`). One exception: a failure message, cut to 500 characters.
- `pi-telemetry` has no exporter, only an in-memory adapter (`telemetry/README.md`). Chord ships a SQLite store (`chord/src/telemetry-sqlite/store.ts`); a use of it in `apps/roam/src` or `plugins` was not found.
- The trace ID is saved with the task, so a resumed task continues the same trace.

Evals:

- The `evals` package tests the coding-agent CLI, not durable. It **needs a real paid model**: `PI_PROVIDER` and `PI_MODEL` are required (`evals/README.md`).
- Its method: run each case with and without a change, in fresh containers, in alternating order. A missing run blocks the pair and hides the headline number (`evals/src/report.ts:380`). Missing numbers are not counted as zero.
- The "lab" has tool lists of 42 MCP servers as a fake world with a checked answer, but still real models.
- Tests without paid calls are in durable itself: a fake model with scripted answers (`ai/src/providers/faux.ts:713`), a settable clock, memory storage, close-and-reopen recovery tests, and a few tests that kill a child process (`durable/test/codemode-park-kill.test.ts`).

## 7. Weak spots and traps

Storage:

| Backend | Note |
| --- | --- |
| Memory | nothing kept |
| SQLite (Node) | one file, WAL mode |
| JSONL | append-only files; holds all history in memory (`README.md:1069` table) |
| IndexedDB, Cloudflare Durable Object, Chord store | browser and Cloudflare hosts |

- **No Postgres.** Our project allows Postgres only. We would write a backend against a `commit()` contract with cursors and ordering rules (`docs/spec.md:7031`).
- **One writer process, no cross-process lock** (`README.md:1093`). Many workers means many conversations inside one Node process. A second writing process is not supported: its `open()` would treat the first one's running tasks as crashed (`scheduler.ts:512`).
- **One storage error ends the whole harness** (`docs/spec.md:7276`). Retries are the backend's job. One bad write stops every worker.
- **One line of commits.** All conversations share it. Fine for tens of workers; load at our size is **not checked**.
- **Crash counts hit the innocent.** Every task running at a crash is counted, not only the one that caused it (`docs/spec.md:2632`). With 8 workers, one poisonous task can end the others after 5 crashes with no progress.
- **No folder guard.** Paths are resolved against `cwd` and absolute paths pass (`durable/src/env/node.ts:73-86`). For N6 we can wrap the env per worker and refuse writes outside its folders, but `bash` gets around that. A real guard needs the sandbox or the OS.
- **No scheduling policy.** Every ready task starts at once. Our queue, worker cap and rate-limit handling must be on top.
- **No budget.** Spend is counted per conversation (`usage.ts`), never used to stop. No per-step cost line; we must join entry, task and usage.
- **The repeat loop is open.** `maxTurns` does not stop after-run fix loops; each follow-up gets a fresh turn budget (spec section 12, "Fix loops").
- **bash, as in the CLI:** no default timeout (`src/tools/bash.ts:22`) and the whole environment of the process is inherited unless `inheritEnv` is turned off (`src/env/node.ts:316-326`, `src/tools/bash.ts:121`).
- **Sharp API rules.** Inside a commit all reads must come before the first write (`ReadAfterWrite`). A coding agent writing our code would trip on this.
- **Model lock-in is small** (it goes through `pi-ai`), but the whole package assumes TypeScript and Node, which fits agent 5 and not the Python Context Engine.
- **Size.** `session` plus `storage` plus `harness` is a database layer of its own: scheduler 3,412 lines, session and transaction about 3,500, and Chord beside it.

Answer for our build (stop at screen 40, many workers, a build log):

| Choice | For | Against |
| --- | --- | --- |
| **Use the package** | crash resume, approval waits, sub-agents and live views on day one; a real server app (`apps/roam`) is built on it | experimental, breaking changes in 10 releases in 12 weeks, SQLite or our own Postgres backend, one process per build, large to debug |
| **Copy the design** (recommended) | small: our flow is fixed and controlled by plain code, so we need far fewer features; Postgres from the start | we must write and test recovery ourselves |
| **Ignore it** | least code now | "stop at screen 40 and go on" would be rebuilt badly later |

A small version needs: (1) a `tasks` table with `status`, `checkpoint`, `version`, `restarts`, `wake_at`; (2) one transaction per step; (3) intent before every outside effect and a `replay` flag per tool; (4) a saved transcript per worker; (5) a restart limit; (6) a git commit per finished journey task, which durable does not give. Pause at screen 40 then means: stop handing out new tasks, let running ones finish or abort them, and resume from the table.

If the owner prefers to use the package: pin one exact version, one SQLite file and one process per build, and keep all our rules in extensions and our own tasks.

## 8. Not read, not checked

- Not read line by line: `session/session.ts` and `transaction.ts`, all storage backends, `storage/store`, most of `scheduler.ts` (read: open, resume, reserve, run, rules), `view.ts`, `live.ts`, `codemode/`, `images/`, `env/node-watch.ts`.
- Not read: the Rust daemon source (only its docs and README), `env/docs/agent.md`, `http.md`, `durable/docs/suspendable/` and `group-commit.md`.
- Not run: any test or benchmark. Speed, memory and behavior under many workers are **not checked**.
- Not checked: how providers handle mid-transcript system messages; whether separate cache keys lower cache hits across workers; whether `retryDelayMs` honors a server's "retry after" (model layer).
- `apps/roam` was only searched, not studied (another reader covers it).
- Git history is shallow: age of the code and number of authors not checked.

## 9. Checked

A second reader tried to disprove this chapter against the code at commit 9980760.

**Verified.**

- The coding agent does not depend on durable: only `apps/roam` and `packages/env` do.
- Replay policy: default `unsafe`; only tool search and code mode say `safe`.
- Restart count and limit of 5, the progress rule, retry of a cut-off request.
- `maxTurns` unset by default and reset by each new run. No concurrency cap on tasks. No rate limit, no cost stop, no folder guard, no backup model for errors.
- Compaction 16,384, 32,768 and 20,000. SQLite, JSONL and others; no Postgres backend found.
- 10 "Breaking Changes" headings, the 1.0.0 and 1.12.0 dates, spec and source line counts.

**Fixed.**

- Partial text: commits every 100 ms, stored within about 1 s.
- Added: the one cap that exists (4 model-helper calls in code mode); durable's edit has the same fuzzy rewrite; its bash has no default timeout and inherits the environment; Roam's subagents ignore the parent's Stop.

**Worth reading, not used above.** `packages/durable/test/examples/` has `32-tests-after-edits.ts` (run tests after edits, start a fix run), `33-turn-limit-and-continue.ts`, `27-reviewer.ts` and `39-ask-a-person.ts`.

**Still unverified.**

- All behavior under load or crash; nothing was run.
- The guarantee table in 6.1 rests on the spec and code paths read, not on a test run.
- Most of the spec was not reread.
