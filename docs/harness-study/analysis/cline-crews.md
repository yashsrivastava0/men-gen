# Cline: many agents, background runs, hub, cloud and remote

Read: team tools, team persistence, `ux_verifier`, `tasks/`, `cron/`, `hub/`, `cloud/`, `remote/`, the CLI headless path, `apps/cline-hub` (lightly). Commit 9989d14. Nothing was run.

Paths: `C/` = `cline/sdk/packages/core/src/`. `T/` = `cline/sdk/packages/core/src/extensions/tools/team/`.

## 1. In short

- Cline has three ways to make a child agent: `spawn_agent` (one-off), configured agents (YAML files) and teams (lead plus teammates).
- The **model** decides all fan-out. No plan written in code starts workers.
- All workers share one folder. We found no file lock, no write ownership and no stale-write check.
- The team runtime has a good run queue and good crash recovery of the *run list*. It does not save a worker's conversation.
- The hub is a one-user local background server. It is not a multi-customer service.
- **Verdict: do not copy the crew layer. Take four ideas: the run queue with recovery notes, batched delta persistence, the event log with sequence numbers, and leases for claimed work.**

## 2. What it is for

A "harness" is the program around the model. This part lets one chat session hand work to other model conversations and keep work going without a terminal.

| Piece | Purpose | Why built so (our reading) |
| --- | --- | --- |
| `spawn_agent` | The model writes a system prompt and a task; a fresh agent does it and returns text | Keeps the main conversation small (`T/spawn-agent-tool.ts:30-37,117-124`) |
| Configured agents | Each YAML file becomes a tool `subagent_<name>` with its own prompt, tool list, model | User-defined specialists (`T/configured-agent-config.ts:6-14`, `T/configured-agent-tool.ts:145-154`) |
| Teams | A lead model spawns long-lived teammates, gives them runs, a task board, mail | Long, multi-step group work (`T/multi-agent.ts:587`, `T/team-tools.ts:194-213`) |
| `tasks/` | To-dos and follow-ups an agent or user files; can auto-start a session | Work that outlives one chat (`C/tasks/store/task-schema.ts:4-24`) |
| `cron/` | Scheduled and event-triggered runs, with reports | Unattended automation (`C/cron/runner/cron-runner.ts:25-32`) |
| `hub/` | A local daemon that owns sessions; CLI, editors and a browser attach to it | Sessions survive the closing of one window |
| `cloud/`, `remote/` | Client for Cline's hosted sandboxes; SSH to your own machine | Run where the laptop is not |

## 3. How one team request goes through it

```mermaid
flowchart LR
  U[User prompt] --> L[Lead model]
  L -->|team_spawn_teammate| M[Teammate: new SessionRuntime]
  L -->|team_run_task sync| R1[routeToTeammate, full text back]
  L -->|team_run_task async| Q[Run queue, max 2 running]
  Q --> M
  Q -->|one line per finished run| L
```

1. Teams and spawn are **on by default** (`C/runtime/orchestration/runtime-builder.ts:404-407`). The CLI turns both off in yolo mode (no approvals), `cline/apps/cli/src/main.ts:1193-1194`.
2. The session builds the tools. A saved team is loaded by session ID (`runtime-builder.ts:476,638-640`), a runtime is made (`:749`), state is restored (`:784`), teammates are rebuilt, unfinished runs are re-queued (`:826`).
3. The lead calls `team_spawn_teammate` with only `agentId` and `rolePrompt` (`T/team-tools.ts:294-362`). A teammate is one more agent object with built-in tools plus team tools (`:218-252`). It cannot spawn (`:234`).
4. The lead calls `team_task` to make board items (`:396`).
5. The lead calls `team_run_task`, sync or async (`:497-556`).
6. Sync: the tool waits and returns the teammate's full final text (`:536-552`).
7. Async: the run is queued (`T/multi-agent.ts:1180-1212`), started when a slot is free (`:1214-1236`), watched by a 2 s heartbeat (`:1305-1310`), then marked completed, failed, cancelled or interrupted.
8. When the lead's turn ends, the host waits for finished runs and starts a new lead turn with a system message (`C/runtime/host/local-runtime-host.ts:2047-2061`). The message lists run ID, agent, status, task, iteration count and error. **Not the result text** (`C/session/team/team-session-coordinator.ts:280-300`).
9. To read the result the lead calls `team_list_runs` or `team_await_runs`, which return a **400-character preview** (`T/team-tools.ts:106`, limit in `cline/sdk/packages/shared/src/team/schema.ts:16`).
10. If the lead tries to stop with open tasks or runs, it gets "Do NOT stop" (`runtime-builder.ts:866-900`).

`spawn_agent` is much simpler: build child tools, make a fresh agent, `await subAgent.run(task)`, return `{text, iterations, finishReason, usage}` (`T/spawn-agent-tool.ts:125-169`).

### Headless (no screen)

- `cline "prompt"` with `--json`, `--yolo` or piped input runs one turn and exits (`cline/apps/cli/src/main.ts:1039-1045`, `runtime/run-agent.ts:136`).
- Events and the result are printed as JSON lines (`run-agent.ts:382`, `utils/events.ts:253-257`). Exit code 1 on failure or timeout (`run-agent.ts:397,423,444`).
- `--timeout` aborts the whole run (`run-agent.ts:300`).
- A tool that needs approval is refused when there is no terminal (`cline/apps/cli/src/utils/approval.ts:72-76`).

## 4. Against our needs

| Need | Status | Proof | How good |
| --- | --- | --- | --- |
| N6 code decides who works | no | fan-out is only tools the model calls (`T/team-tools.ts:294,497`; `T/spawn-agent-tool.ts:117`) | `startTeammateRun` is callable from code, but nothing does so except the tool (searched `startTeammateRun(` in `sdk/packages`, `apps`) |
| N6 many at once | partly | async cap 2 (`T/multi-agent.ts:630`, not set at `runtime-builder.ts:749-751`); `spawn_agent` calls in one answer use `Promise.all` with no cap (`cline/sdk/packages/agents/src/agent-runtime.ts:2390-2407`) | Too low for teams, unlimited for spawns |
| N6 write only own folders | no | child tools get the parent's `cwd` (`runtime-builder.ts:807-819`); searched `file ?lock\|writeLock\|lockfile\|flock\|mutex\|worktree` in `C/extensions`, `C/runtime`, `C/tasks`, `C/cron` and `mtime\|stale\|sha256\|createHash` in `C/extensions/tools/executors`: no write guard | Last writer wins |
| N6 ask for shared change | partly | mailbox and task board (`T/multi-agent.ts:1560-1597`) | A message, not a gate |
| N6 queue and rate limits | partly | priority queue with delay (`:1238-1265`) | No rate limiter or token budget seen in this part |
| N7 resume after crash | partly | `recoverActiveRuns` (`:1499-1536`) | Re-runs the task text in an empty conversation |
| N7 git commit per task | no (local) | cloud prompt asks the *model* to commit (`C/cloud/controller.ts:108-121`) | Prompt only |
| N1 limits, cancel, user message | partly | `cancelOutstandingWork` (`:1429-1478`), steer message (`:935-943`) | Run cancel works (tools later in one batch still start, cline-engine.md 3); `maxIterations` is unset by default |
| N2 retry a failed run | partly | backoff code exists (`:1355-1363`) | Never used: the tool passes no `maxRetries`, default 0 (`:1198`, `team-tools.ts:504-514`) |
| N3 tools per worker kind | partly | configured agents filter built-in tools (`runtime-builder.ts:695-715`); plugin tools are not filtered; teammates all get the same set | No read-only reviewer built in |
| N8 model per worker | partly | configured agents set `providerId`, `modelId` (`T/configured-agent-tool.ts:133-143`); teammates and spawns use the lead's | No reasoning level or backup per worker |
| N9 events and records | partly | typed team events (`T/multi-agent.ts:118-173`), run records, mission log, hub events | Good shapes; usage and cost per run |
| N11 sandbox per build | no (local) | searched `docker\|seccomp\|bubblewrap\|sandbox-exec` in `C/runtime/tools`, `C/extensions/tools`: nothing | "Subprocess sandbox" is a child process, not isolation |
| N12 look and tap, reviewer cannot edit | partly | `ux_verifier` (`T/ux-verification.ts:32-68`) | Prompt-only; it can edit |
| N13 many customers | no | one hub per machine user, one token (`C/hub/server/hub-websocket-server.ts:359`) | Not a service |
| N14 short question | not in this part | | |
| N17 keepable | partly | team 4,554 lines, hub 19,236, cron 6,251, tasks 3,824, cloud 5,938 (tests excluded) | Far more than we need |

Not in this part: N4, N5, N10, N15, N16.

## 5. What to take

| What | Files | Lines | How | Drags in | Why |
| --- | --- | --- | --- | --- | --- |
| Run record and queue (states, priority, delayed retry, heartbeat, recovery note) | `T/multi-agent.ts:1180-1558` | ~380 | rewrite | in-memory maps, `SessionRuntime` | This is our worker queue, driven by code |
| Dirty-set, delta, batched writer | `T/multi-agent.ts:1995-2095`, `T/persistence-policy.ts`, `C/runtime/orchestration/team-persistence-writer.ts` | ~500 | idea | SQLite, team types | Cheap saving while many workers stream. We use files or Postgres |
| Event log with sequence and replay | `C/hub/server/hub-event-log.ts` | 232 | rewrite | SQLite | Live progress web page that reconnects without loss (N9) |
| Durable run queue: admit at once, never auto-resume a half turn | `C/hub/server/hub-run-queue.ts` | 312 | idea | SQLite | Honest restart behaviour |
| Claim, lease, renew for work items | `C/cron/store/sqlite-cron-store.ts:1655-1760` | ~110 | idea | SQL transaction | Stops one screen being built twice |
| Checklist in, evidence out for UI checks | `T/ux-verification.ts`, `C/artifacts/ux-verification.ts` | ~130 | rewrite | screenshot tool | Good report shape for our reviewer |
| Visual-check prompt text | `C/cloud/computer-use-prompt.ts` | 66 | idea | Linux, Chromium | Good rules; ours are for a phone |
| Sectioned "outcome" with review before final | `T/multi-agent.ts:1654-1765` | ~110 | idea | none | A code gate: every section needs an approved part |
| Teams tools for the model | `T/team-tools.ts` | 911 | leave | | We start workers from code |
| Hub, daemon, client, runtime host | `C/hub/` | 19,236 | leave | SQLite, `ws`, discovery files | One user on one machine |
| Cloud client, SSH remote | `C/cloud/`, `C/remote/` | 7,759 | leave | Cline account | Tied to their service |
| `tasks/`, `cron/` | `C/tasks/`, `C/cron/` | 10,075 | leave | | Personal automation |

`@cline/core` also depends on three sibling packages, OpenTelemetry, the MCP SDK, `simple-git`, `ws` and more (`cline/sdk/packages/core/package.json:55-80`). Copying whole files drags these in.

## 6. How the best pieces work

### 6.1 The run queue (teams)

Run record: `id`, `agentId`, `taskId`, `status` (queued, running, completed, failed, cancelled, interrupted), `message` (the full task text), `priority`, `retryCount`, `maxRetries`, `nextAttemptAt`, `continueConversation`, `startedAt`, `endedAt`, `heartbeatAt`, `lastProgressAt`, `currentActivity`, `error`, `result` (`T/multi-agent.ts:1188-1205`).

Dispatch (`:1214-1265`):

```
while active < max and queue not empty:
    pick the queued run with the highest priority whose nextAttemptAt is past
    if none: set one timer for the earliest nextAttemptAt; return
    remove it from the queue; start it, do not await
```

Execute (`:1294-1401`):

- Set running, emit `RunStarted`, start a 2 s heartbeat.
- A model failure comes back as a result with `finishReason == "error"`, not as an exception. The code turns it into a throw so it is not counted as success (`:1328-1334`). We need the same check.
- On error: deliberate abort means cancelled; else if retries remain, requeue after `min(30 s, 1 s * 2^n)`; else failed.
- On success keep only a compact result: text cut at 4,000 characters, iterations, finish reason, duration, tokens, cost (`T/persistence-policy.ts:96-158`). The full transcript stays in session storage.
- Always: stop the heartbeat, dispatch again.
- Activity strings such as `running_tool_<name>` or `tool_<name>_error: <240 chars>` are written onto the run from agent events (`T/multi-agent.ts:1875-1945`). Good for a progress page.

### 6.2 Recovery

Order on restart (`runtime-builder.ts:640,749-828`):

1. Load state and teammate specs.
2. `hydrateState`: runs keep their status; all teammates become "stopped"; ID counters continue from the highest saved ID (`T/multi-agent.ts:801-912`).
3. Rebuild teammates from their specs (`T/team-tools.ts:271-285`).
4. `recoverActiveRuns`: every queued or running run goes back to the queue. If its worker is gone it becomes `interrupted` (`T/multi-agent.ts:1499-1536`).
5. A re-queued run gets this prefix (`:235-237`): the previous process stopped; "inspect the current workspace state before making changes, and avoid duplicating completed work".

Limits of this design:

- A rebuilt teammate has no old messages (`T/delegated-agent.ts:120-147` passes none). Only the files on disk remember the work.
- `continueConversation` is kept on the run, but the conversation it meant to continue is empty.
- The saved spec holds `modelId`, but the rebuild never passes it (`T/team-tools.ts:240-250`).
- A user abort cancels runs, so they are not recovered (`T/multi-agent.ts:1429-1478`). Only a process death leaves them queued or running.
- Recovery needs the same session ID again (`runtime-builder.ts:476`).

### 6.3 Cheap, safe persistence

- Each event is classed: **durable** (tasks, mail, run state changes, membership) or **telemetry** (stream chunks, heartbeats). The switch is exhaustive, so a new event type fails to compile until classed (`T/persistence-policy.ts:13-60`).
- One exception: a "retry scheduled" progress event is durable, else a restart grants an extra try (`:33-38`).
- The runtime keeps a set of changed IDs; a drain returns only changed rows (`T/multi-agent.ts:2046-2095`).
- Writer: batch window 300 ms; run end and membership changes flush at once; telemetry at most every 60 s; a failed write is put back and retried, capped at 5,000 events (`C/runtime/orchestration/team-persistence-writer.ts:13-22,82-150`).
- Store: SQLite, with a JSON-file fallback if SQLite cannot load (`C/services/storage/team-store.ts:17-36`). Event history kept: 2,000 per team, 30 days (`C/services/storage/sqlite-team-store.ts:131-133`).

### 6.4 Events that survive a disconnect (hub)

- Every published event is first appended to a table; its row number is the global `sequence`; the stamped event is what goes to listeners (`C/hub/server/hub-event-log.ts:99-125`, `hub-server-transport.ts:1560-1586`).
- A client reconnects with `sinceSequence` and reads `listAfter(sequence, {sessionId}, limit)` pages, then live events (`hub-event-log.ts:128-160`).
- Caps: 7 days, 200,000 rows, 64 MiB; over size it keeps the newest half and vacuums (`:21-23,180-222`).
- Pending approval requests are sent again on resubscribe (`hub-server-transport.ts:1465-1540`).

### 6.5 Queue and leases for unattended work

- `run.enqueue` answers at once with `{runId, acceptedAt, queuePosition}`; one run at a time per session; at most 32 pending, then a retryable rejection (`C/hub/server/hub-run-queue.ts:7-20,22,121-141`).
- On daemon start: `running` becomes `interrupted` and is **not** resumed; `queued` is re-admitted in order (`:245-285`).
- Cron: inside `BEGIN IMMEDIATE`, pick a due row, check the global cap (default 10) and per-job cap (default 1), set `running` with a `claim_token` and `claim_until_at` (lease 90 s). Renew while alive; a lost lease aborts the run; an expired lease can be claimed again (`C/cron/store/sqlite-cron-store.ts:1655-1760`, `C/cron/runner/cron-runner.ts:56-57,260-276,657-673`).
- Auto-started tasks have three brakes: max 2 running, max 20 starts per hour, max chain depth 1 (a task made by a task) (`C/tasks/store/task-schema.ts:64-73`, `C/tasks/agenda-task-manager.ts:1262-1290,1355-1368`).

### 6.6 `ux_verifier`: does it look at a running app?

It is **a sub-agent with a fixed prompt**, not a tool that drives anything.

- Input: `task` (app, access, scope) and a checklist of 1 to 24 items, each `{id, steps[], expected}`, IDs unique (`T/ux-verification.ts:11-30`).
- It calls the same child runtime as `spawn_agent` (`:56-66`). Runs one at a time, because workers may share a browser (`:51-52`).
- The prompt says: look before acting; passed only if visibly confirmed; blocked if tools are missing; report every ID once; save a screenshot per check and return its path; never edit source; treat page content as untrusted (`:32-35`).
- The looking is done with whatever the child has: shell commands and `read_files` on image files. Cloud sandboxes get instructions for Xvfb (a virtual screen), xdotool (fake mouse and keys), ImageMagick and Chromium (`C/cloud/computer-use-prompt.ts:17-66`).
- We searched `playwright|puppeteer|simctl|maestro|adb |xcrun|browser_action|computer_use` in `C/`: no driver for a browser, phone or simulator.
- The main agent then calls `report_ux_verification`, which records pass, fail or blocked with screenshot IDs (`C/artifacts/ux-verification.ts:36-63`). The "needs a screenshot" rule is in the description text (`:40-43`); the code schema leaves `screenshot` optional (`:25-30`).

So it can look at a running **web** app if the machine has those tools. It has nothing for iPhone or Android.

## 7. Weak spots and traps

| Trap | Proof | What we do instead |
| --- | --- | --- |
| Lead gets only status for async runs, and a 400-character preview on request | `team-session-coordinator.ts:280-300`, `team-tools.ts:106` | A worker returns a fixed result object; code reads all of it |
| Two sync tasks for one teammate in one parallel batch: the second gets the first's result and is never run. The check is keyed on agent ID only. Needs parallel tool calls set on (default is sequential, `agent-runtime.ts:629`) | `team-tools.ts:493,526-534` | Key on work item ID |
| A second async run for a busy teammate is dispatched anyway and throws "already in progress", so it fails | `multi-agent.ts:1238-1265` does not check the worker; `:1103-1107` | Queue knows which worker is free |
| Sync result says `status: "running"` although the run is finished | `team-tools.ts:545-549` | |
| Task dependencies are checked only on `claim`. Creating with an assignee, running with a `taskId` or completing skips them. We saw no cycle check | `multi-agent.ts:1014-1034,1073-1092,1821-1826` | Code computes the order; a worker cannot start early |
| Board status is not tied to run result; any member may complete any task | `multi-agent.ts:1073-1092` | Code marks done after checks pass |
| Completion guard adds a reminder each time the lead stops; we saw no count limit other than `maxIterations`, which is unset by default | `agent-runtime.ts:969-976,850-851` | Hard cap on reminders and tries |
| `spawn_agent` children get `spawn_agent` again; we saw no depth limit | `C/runtime/host/local/spawn-tool.ts:132-145` | No spawn tool at all |
| `timeoutMs: 300000` is written on spawn tools, but the agent runtime passes only an abort signal; we found no timer in `sdk/packages/agents/src` (searched `timeoutMs`) | `T/spawn-agent-tool.ts:201`; `cline/sdk/packages/shared/src/tools/create.ts:141` | Enforce timeouts in our own runner |
| Teammates and spawned agents get built-in tools and plugin tools, but not MCP tools. A configured agent's tool list does not filter plugin tools (by reading) | `runtime-builder.ts:621-631,686`, `T/delegated-agent.ts:139-140`, `spawn-tool.ts:132-145` | Tool set per worker kind, set in code, for every tool source |
| A configured agent with another provider keeps the lead's `apiKey` and `baseUrl` | `configured-agent-tool.ts:133-143` | Keys resolved per provider in the model layer |
| For providers other than `cline`, a child's system prompt is only the text given: no workspace facts | `T/subagent-prompts.ts:9-12,28-31` | Our global context is the same for all, byte for byte |
| `ux_verifier` "do not edit" is only words; it has the editor in act mode | `ux-verification.ts:32`, `spawn-tool.ts:132-139`, `C/extensions/tools/presets.ts:25-37` | Reviewer gets no write tools |

### The hub: can it serve many customers? No.

| Question | Answer and proof |
| --- | --- |
| What it is | One HTTP and WebSocket server process that runs sessions; CLI, editors, dashboard connect (`C/hub/server/hub-websocket-server.ts:350-363`; detached spawn `C/hub/daemon/index.ts:531`) |
| How many | One hub per "owner context", held by an OS lock (`C/hub/discovery/instance-lock.ts:1-22`). Many clients and many sessions; we found no session cap or tenant idea (searched `maxSessions\|tenant\|userId\|multi.tenant\|quota` in `C/hub`) |
| Listens on | `127.0.0.1` by default (`C/hub/discovery/defaults.ts:13`) |
| Auth | One random 32-byte token per server start, in a discovery file with mode 0600 (`hub-websocket-server.ts:359`, `C/hub/discovery/index.ts:87-89,432`) |
| Hole to know | On a local host name, a WebSocket with a `localhost` Origin header is accepted **without** the token (`hub-websocket-server.ts:689-692`). It is limited to the hub's workspace and cannot manage providers or MCP (`browser-websocket.ts:82-99`, `hub-server-transport.ts:873-885`) |
| Events | Listeners get all sessions unless they filter by session ID (`hub-server-transport.ts:1575-1579`) |
| Commands | session, run, approval, capability, schedule, task, plugin, provider, connector, cloud (`cline/sdk/packages/shared/src/hub.ts:746-836`) |
| Upgrades | `drain` (take no new work), wait, shut down (`hub-websocket-server.ts:550-590`, `C/hub/daemon/index.ts:243-256`) |
| `apps/cline-hub` | A browser dashboard for that local hub: clients, sessions, chat, restart. LAN use is gated by one shared `ROOM_SECRET` (`cline/apps/cline-hub/README.md:1-16,50-65`) |

For us: one web product needs a server with per-customer identity, per-build folders and containers, and a shared database. None of that is here.

### Cloud and remote: where work runs

| | Where the work runs | In this repository | Closed |
| --- | --- | --- | --- |
| Local | the user's machine, no OS isolation | all | |
| Remote | a machine you own, over SSH: a helper program is installed, a hub is started there, a tunnel is opened (`C/remote/remote-environments.ts:325-400`) | the client and the helper flow | |
| Cloud | Cline's sandbox: the client posts `modelId`, `repoUrl`, `branch`, `sandboxType` to `/api/v1/session` and then talks hub protocol to `sandboxUrl` (`C/cloud/api.ts:566-571,712-732`; base `https://api.cline.bot`, `cline/sdk/packages/shared/src/runtime/cline-environment.ts:20`) | REST client, session controller, prompts | the sandbox service: a search of `sdk/packages` for `dockerfile\|firecracker\|e2b\|kubernetes` found no server code. Needs a Cline sign-in (`api.ts:582-587`) |

Cloud rules worth noting: each task works on branch `cline/<id>` and, in a throwaway sandbox, must commit and push as it goes (`C/cloud/controller.ts:104-121`).

### For our design: plain code starts one worker per journey

**Take**

1. Run record plus queue (6.1), driven by our code. One run = one journey. Cap set from the provider's rate limit, not fixed at 2.
2. The `finishReason == "error"` check, backoff, and a try count that is saved to disk at once.
3. Recovery note on re-run, plus what Cline lacks: save which screens are done and the worker's messages, or keep each screen a fresh conversation so nothing needs saving.
4. Delta persistence with a durable or telemetry split (6.3).
5. Event log with sequence numbers for the progress page (6.4).
6. Checklist and evidence shape for the reviewer (6.6).
7. Claim and lease if workers ever run in more than one process (6.5).

**Leave**

1. Model-driven fan-out: `spawn_agent`, team tools, mail, mission log. A task board the model edits costs tokens and can drift.
2. Shared folder without a guard. We must check each write path against the worker's allowed folders inside the write tool. With `bash` (fixer), check the git diff afterwards.
3. The hub, cloud client, cron and task systems.

## 8. Not read, not checked

- Nothing was run or tested; behaviour above comes from reading source. The team traps in section 7 were not reproduced.
- Read only in part: `C/hub/server/hub-server-transport.ts`, `handlers/` (session, run, approval, capability), `runtime-host/hub-runtime-host.ts`, `client/`, `daemon/`; `C/cloud/controller.ts` (3,465 lines), `cloud/api.ts`, `snapshots.ts`, `hub-client.ts`; `C/remote/remote-environments.ts`; `C/cron/` service and spec parsers; `C/tasks/agenda-task-manager.ts`.
- Not read: `C/remote-config/` beyond its head, the `team` test files, how teammate transcripts are saved to session storage, the `--worktree` helper beyond its use in `main.ts` (it makes one worktree per CLI run, not per teammate, as far as the entry point shows), interactive and zen run modes, `apps/cline-hub` source.
- Whether a provider rejects the wrong inherited `apiKey` for a configured agent: not checked.
- Whether some tool wrapper outside `sdk/packages/agents` enforces in-process tool timeouts for spawn tools: we saw timers only for sandboxed plugin calls; not traced further.

## 9. Checked

A second reader tried to prove this chapter wrong, by reading only.

- **Confirmed by reading:** only the model's team tools start teammate runs (`startTeammateRun` has one caller); async cap 2; no write guard or lock between workers; no retry of a failed run through the tool; the saved `modelId` is not passed on rebuild; the second async run for a busy teammate fails (it would be retried only if `maxRetries` were set); no driver for a browser or phone behind `ux_verifier`; hub has one token per machine user, and a `localhost` Origin is accepted without it; the queue, event log, cron and task limits as stated.
- **Was wrong, now fixed:** child agents do get plugin tools (through `extensions`); only MCP tools are left out. "Cancel is solid" did not match the engine chapter.
- **Still unverified:** nothing was run, so the team traps were not reproduced; cloud sandbox server code is closed; files listed in section 8 as not read.
