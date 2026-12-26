# pi: the server (Pi Roam, `apps/roam`) and what it stands on (`packages/chord`)

Read: Roam's README and `docs/`, the plugins `subagents`, `runner`, `harness` (core), `sessions`, `environments`, `context`, `agent-to-agent`, `tools`; a small part of `packages/chord`. Commit 9980760, reading only.

"Roam" = `apps/roam`. "Durable" = `packages/durable`, the crash-safe agent loop under Roam. Paths that start with `apps/` or `packages/` are from `pi/`. All shorter paths are under `apps/roam/`, or under `apps/roam/plugins/` when they start with a plugin name (`subagents/tool.ts`, `runner/worker.ts`).

## 1. In short

- Pi Roam is a self-hosted server: one per person, one worker process per chat session, a web page on top, everything else as plugins.
- Its authors call it experimental (`apps/roam/docs/pi-roam.md:6`). It is large, well documented and heavily tested, and still moving.
- It has good answers for: subagent messaging, crash recovery, idle workers, live updates to a page.
- It has no answer for: parallel workers editing one project safely, isolation between customers' code, a plain-code scheduler, spend limits. (The coding agent's docs give container recipes, `packages/coding-agent/docs/containerization.md`; no use of them was found in the Roam code searched.)
- **Verdict: do not build on it. Do not import Chord. Rewrite a few patterns in our own small code.** The most valuable: the subagent "carrier" task and the worker supervisor.

## 2. What it is for

A Pi is "one installation" on the owner's own machine, used from a browser by the owner, invited people and agents (`apps/roam/docs/pi-roam.md:6`, `:15`). Words used in the code:

| Word | Meaning |
| --- | --- |
| thing | one item of a plugin's kind (a document, an SSH host, a tool switch set), living in a place |
| session | a place with its own agents: a main agent plus the subagents it starts, each in its own conversation (`apps/roam/docs/pi-roam.md:39`) |
| facet | the part of a plugin that runs on one host: `server.ts` (once per Pi, trusted), `worker.ts` (per session), `web.tsx` (per browser tab) (`apps/roam/docs/plugins.md:28`) |
| Chord | the object runtime: typed objects across processes, live state, a store, links, plugin hot reload |
| Durable | the agent loop: every turn, tool call and task is committed to storage before it is shown |

The design idea: the server holds what people choose (which model, which folder, which agents). The session worker does the work and reports back. A page never starts a worker just to show a list (`apps/roam/docs/sessions.md`, "The agent thing").

**Is it the future of Pi?** The code shares the version number 1.12.0 with Chord and Durable (`apps/roam/package.json:3`) and the docs say "Pi Roam is the product and platform" (`apps/roam/docs/pi-roam.md`, "A Pi"). Internal rules talk about a "Pi first release" (`apps/roam/docs/process.md`). So it looks like the company's next product, not a side experiment. That is my reading; no document I read says "this replaces the terminal Pi". Durable's README says "Experimental. The API changes without notice between releases" (`packages/durable/README.md:3`).

**Maturity facts**

| Fact | Value |
| --- | --- |
| Roam source, `plugins/` + `src/`, without tests and translations | about 340,000 lines of TS/TSX |
| Roam tests | about 434,000 lines |
| Chord `src/` | about 87,000 lines |
| Durable `src/` | about 38,000 lines |
| Node needed by Roam | 26.15.1 or newer (`apps/roam/package.json:130`); Chord and Durable alone need 22.19 |
| Windows | every command prints "in progress" (`apps/roam/README.md:135`) |
| Git history | shallow clone, one commit; age and churn not checked |
| Who may change Chord/Durable | only with one named maintainer's yes (`apps/roam/docs/process.md:19`) |

## 3. How one request goes through it

```mermaid
flowchart LR
  P[browser page] <-- WebSocket /chord --> S[server process]
  S <-- IPC --> W[session worker process]
  W --> D[Durable: turns, tools, tasks, SQLite file]
  W --> M[main agent] --> C[subagent conversations, same process]
```

1. The page opens a WebSocket to `/chord` with its sign-in token (`apps/roam/src/web/page.tsx:190`; server side `apps/roam/src/server.ts:505`).
2. It holds the session. The server admits a person only if they have access to that session; a worker is never admitted to another session's worker (`apps/roam/src/server.ts:1290-1301`).
3. No worker yet: the local runner forks one (`apps/roam/plugins/runner/local-runner.ts:252`, `worker-process.ts:154-160`).
4. The worker takes a lock on the session folder, then opens its store `store.sqlite` (`apps/roam/src/worker.ts:125`, `:217`).
5. The harness opens Durable on that store, installs tools and prompt sections, and resumes unfinished work (`apps/roam/plugins/harness/runtime.ts:479`, `:535`).
6. The user's message is a `submit` call on the conversation (`apps/roam/plugins/sessions/agent-conversation.ts:126`). Durable runs the model and tools.
7. The page gets the conversation view live (section 6.5).
8. With nothing held and no runnable task for 5 minutes, the worker closes itself (`apps/roam/plugins/runner/worker.ts:16-25`, `apps/roam/src/server.ts:318`).

### Subagents, from start to answer

1. The main model writes a short JavaScript script (**code mode**: tools are called from code run in a small sandbox) that calls `tools.pi__subagents__tools__spawn(...)`. So **the model decides** who starts, when and with what. No plain-code scheduler.
2. One database commit creates an "anchor" task, a new or forked conversation, and a "carrier" task (`apps/roam/plugins/subagents/tool.ts:381-403`).
3. The server records the row: name, model, folder, tool list (`tool.ts:408`). If it refuses, the anchor is aborted and everything goes with it (`tool.ts:424`).
4. The task text is submitted once, under a fixed request id (`tool.ts:448`).
5. When the subagent's run ends, the carrier sends its answer back to the main agent as a message, or returns it to the waiting script (`apps/roam/plugins/subagents/tasks.ts:181`).

All subagents are conversations **inside the same worker process**. They are not processes, not containers, not git worktrees.

## 4. Against our needs

| Need | Has | Proof | How good |
| --- | --- | --- | --- |
| N1 Agent loop | partly (Durable's; Roam adds) | steer/queued messages `sessions/agent-conversation.ts:126`; Stop `sessions/stop.ts`; `maxTurns` exists `packages/durable/src/harness/agent.ts:164` | Stop and mid-run messages are careful; Roam never sets `maxTurns` (grep `maxTurns` in `apps/roam/plugins`, `src`: only the debug view) |
| N2 Error repair | partly | model retries `maxRetries: 3` `packages/durable/src/harness/agent.ts:25`; interrupted tool `packages/durable/src/harness/tool.ts:319`; one extra "call reply" ask `subagents/tasks.ts:211` | covers infrastructure faults, not "this build error still fails after 3 tries" (not found in Roam) |
| N3 Tools | partly | per-place tool sets with switches `plugins/tools/README.md`; subagent allowlist `harness/tool-allowlist.ts:33-73` | allowlist is solid; tool set per subagent works |
| N4 File editing | partly | per-file queue inside one process `packages/durable/src/tools/file-mutation-queue.ts:33` | does not guard `bash` or other processes (same file, `:31`); no "file changed since you read it" check found in `edit.ts`, `write.ts` |
| N5 Context | partly | fresh or fork `subagents/tool.ts:381-392`; handoff `context/handoff.ts:8`; history search `context/README.md:23` | good ideas; no notion of one global context shared word for word by design |
| N6 Parallel workers | **partly, weak** | "No cap" `subagents/README.md:112`; "parallel ones can edit the same files" `subagents/tool.ts:191` | many at once, no queue, no folder guard, no scheduler |
| N7 Pause, resume, versions | partly | state on disk `src/worker.ts:217`; resume `harness/runtime.ts:302` | resume is strong; no per-change version or commit (grep `git commit` in `plugins/git`: none). A read-only Changes pane shows git diffs and commits (`plugins/vcs`, `plugins/git/README.md`) |
| N8 Models | partly | model + thinking per conversation `harness/contract.ts:123-127`; unavailable model is never silently replaced `subagents/tasks.ts:170` | per job yes; no backup model found |
| N9 Seeing what happened | partly | session spend by conversation `sessions/spend.ts`; debug plugin (`apps/roam/README.md:254`) | live and rich on screen; no step log file (grep `jsonl` in `apps/roam/plugins`, `src`: none) |
| N11 Running the app | partly | machines: this device, SSH hosts, remote `environments/README.md`; terminals that outlive the page | no sandbox: see section 7 |
| N13 Inside a web product | partly, not for customers | principals `src/app.ts:13-16`; roles `docs/pi-roam.md` | one owner's server with invited people |
| N14 Changes by chat | partly | `ask` with choices, keeps working `harness/README.md` | the question tool is usable as an idea; no undo |
| N16 Testing | has | fake model `src/api/v1/testing/test-harness.ts:232`, `:356` | very good: scripted replies, real server, no paid calls |
| N17 One person can keep it | **no** | sizes in section 2 | far too big |

Not in this part (or not read): N10 skills and MCP (`plugins/prompt`, `plugins/mcp`), N12 looking and tapping, N15 phases.

## 5. What to take

| What | Files (under `apps/roam/`) | Lines | Verdict | Drags in | Why |
| --- | --- | --- | --- | --- | --- |
| Carrier: one task per message to a worker, idempotent, reports once | `plugins/subagents/tasks.ts`, `outcome.ts` | ~550 | **rewrite** | Durable tasks, signals, docs | the best crash-safe hand-off between a boss and a worker |
| Spawn order and orphan cleanup | `plugins/subagents/tool.ts`, `orphans.ts` | ~850 | **idea** | Chord, code mode | copy the order "record intent, then register, then submit once" |
| One-shot worker with a result schema (`reply` tool) | `plugins/harness/reply.ts` | ~90 | **rewrite** | a hook after tool rounds | typed results from workers, checked before we accept them |
| Tool allowlist per worker | `plugins/harness/tool-allowlist.ts` | ~80 | **rewrite** | a tool registry | our per-worker tool sets (screen builder vs fixer vs reviewer) |
| Per-file write queue | `packages/durable/src/tools/file-mutation-queue.ts` | ~60 | **copy** | an env with `canonicalPath` | small, correct inside one process |
| Worker supervisor: limits, backoff, lost link | `plugins/runner/local-runner.ts`, `worker-process.ts` | ~880 | **rewrite** | Chord IPC link | the numbers and the state rules are worth keeping |
| Idle shutdown by counting holds and work | `plugins/runner/worker.ts` | ~45 | **idea** | Chord activity counts | simple rule |
| Live view split into slices, one repaint per frame | `plugins/transcript/live-store.ts` | small | **idea** | React | needed for a progress page |
| Fake-model test harness, test levels | `src/api/v1/testing/test-harness.ts`, `docs/testing.md` | ~560 | **idea** | Chord hosts | "scripted model + real everything else" is the right shape |
| Report one-way state to the server with a sequence fence | `plugins/sessions/reporter.ts` | ~690 | **idea** | Chord | a restarted worker cannot overwrite newer state |
| Handoff and history search tools | `plugins/context/` | ~1,300 | **idea** | a search index plugin | for the long edit chat later |
| Chord | `packages/chord` | ~87,000 | **leave** | esbuild, ws, react as optional peers; `pi-schema`, `pi-telemetry` | a whole platform; we need a queue, a table and an event stream |
| Things layer, roles, sharing, invites | `src/things/` | not counted | **leave** | everything | our product has its own users |
| agent-to-agent (sessions messaging sessions) | `plugins/agent-to-agent/` | ~2,200 | **leave** | things layer | we have one build per harness run |
| Plugin hot reload, web shell, UI kit | `src/`, many plugins | large | **leave** | Elanor UI packages | not our product |

## 6. How the best pieces work

### 6.1 The subagent model (what a rebuild needs to know)

**Start arguments** (`plugins/subagents/tool.ts`, `SpawnArgs`):

| Field | Meaning | Default |
| --- | --- | --- |
| `name` | unique among subagents not archived; `main` is reserved | required |
| `task` | first message, must contain everything | required |
| `context` | `fresh` (task only) or `fork` (the parent's talk up to before the current turn) | fresh |
| `model` | provider, model, thinking level | the parent's, copied at that moment |
| `location` | machine + folder | the parent's |
| `tools` | allowlist; `[]` means no tools at all (for reading untrusted text); `["codemode"]` means messages only | all of the parent's |
| `wait` / `once` | block the script until the answer; `once` also archives it | off |
| `schema` | JSON Schema of the result; needs `wait` or `once` | none |

**Other tools:** `send`, `answer` (latest state now, never waits), `update`, `stop`, `list`. Only the main agent may `spawn`, `update`, `stop` (`scope: "main"`, `tool.ts:195`, `:231`, `:242`), so the tree is one level deep. A subagent may message the main agent and its siblings.

**Talking and waiting.** Without `wait`, the answer arrives later as a message with a sender block, and it "steers": it joins the parent's run at the next step (`tasks.ts:383`, `:396`). The parent never polls. With `wait: true` the script gets `{ text }`, `{ result }` or `{ error }`.

**Stop.** `stop` first marks every carrier of that run "quiet" (no report back, the parent already knows), then aborts the run (`tool.ts:663-677`). The main conversation's Stop does **not** reach subagents (`subagents/README.md`, "Rules").

**Cap.** None. "subagents run on the session's one worker and share its budget" (`README.md:112`). The only related limit found is 64 MiB of memory per code-mode script (`harness/codemode.ts:20`).

**Cache warning.** A fork with another model or fewer tools cannot reuse the parent's prompt cache; the tool says so in its answer (`tool.ts:449`). Lesson for us: same model, same tools, same first block for all screen workers.

### 6.2 The carrier: a message that cannot be lost or doubled

A carrier is a stored task that owns one message from one sender to one worker.

```text
setup    (first message only) wait until the server's row is visible and the model exists here
deliver  in ONE commit: put the message in the target's inbox + go to sleep on "settled-1"
settled  woken by the run's end signal:
           waiting caller -> mark delivered; schema set but no reply? -> ask
           otherwise      -> in ONE commit: write the report to the sender + finish
ask      one extra message: "Call the reply tool with your result" (never more than once)
archive  one-shot only: free the name
```

Rules that make it safe (`plugins/subagents/tasks.ts`):

- **Request id** `subagent:<taskId>:<attempt>` (`:364`). Sending the same id again is ignored, so a restart cannot double a task.
- **Decide and report in the same commit that ends the task.** A replay has nothing left to report.
- **Delivered marks**, stored with the target: per sender, the newest answer entry and the number of stops already told (`:92`). One run that took three messages reports once.
- **Spawn cut off half way** leaves an anchor with no row. On open, the worker aborts every anchor whose conversation no row names (`orphans.ts:16-24`).
- A missing model means "not sent" plus a failure report, never a silent switch (`:170`).

For us: our plain-code scheduler needs exactly this for "start the journey 3 worker" and "journey 3 is done": an id per attempt, state in one place, report once.

### 6.3 One-shot with a checked result

- Each such worker gets its own `reply` tool whose parameters **are** the result schema (`harness/reply.ts:60`). Wrong shape returns a normal argument error to the model, so it fixes itself.
- A hook after the tool round ends the run when a `reply` call passed (`reply.ts:74`).
- The value is kept in the tool result's details and read back from there, not parsed out of prose.
- A run that ends without `reply` is asked once, then reported as "It answered without calling reply."

### 6.4 Session workers: lifecycle and numbers

| Event | Rule | Where |
| --- | --- | --- |
| Start | first use; one operation per session at a time; the next start waits for the old worker's exit | `local-runner.ts`, `#enqueue` |
| Single writer | a lock named after the session folder, held until exit | `src/worker.ts:125` |
| Start limit | not ready in 60 s: killed and failed | `local-runner.ts:67` |
| Stop | send `shutdown`, kill the process group after 5 s | `worker-process.ts:84`, `:235` |
| Worker's own exit | close host then store, forced exit after 3 s | `src/worker.ts:39` |
| Crash | session marked failed; retry after 1 s, doubling per failure in an hour, max 10 min | `local-runner.ts:73-79`, `#fail` |
| Lost link | restart on next use; a second loss within 60 s counts as a failure | `local-runner.ts:70`, `#lost` |
| Stalled server | worker gives up after 300 s of silence | `src/worker.ts:48` |
| Idle | stops after 5 min with no holds, calls, jobs, lingering objects or busy marks | `runner/worker.ts:20`, `server.ts:318` |
| Busy mark | set while a task can run or a timer is armed | `harness/runtime.ts:285` |
| Server restart | server restarts workers that reported unfinished work, at most 4 at once | `sessions/start-pass.ts:2-5` |
| Server crash | a supervisor restarts it, 1 s doubling, max 30 s | `apps/roam/docs/base.md:16` |

**What survives a crash:** conversations, entries, tasks, queued messages, subagent rows (all on disk). A model request cut off is retried and counts as a failed try (`packages/durable/README.md`, intro). A tool marked `replay: "safe"` (reads) runs again; any other running tool is answered "interrupted by a restart and may have partially run" and the model decides (`packages/durable/src/harness/tool.ts:281`, `:319`). The page's spend figure is not stored; it is rebuilt from the conversations (`sessions/spend.ts:3`).

That "safe to replay or not" flag on every tool is a cheap, strong idea. Take it.

### 6.5 Live updates to the web page

1. Durable offers `observeConversation`: a view that changes as tokens, tool output and tasks change (`sessions/agent-conversation.ts:66`).
2. The worker follows each conversation **once**, however many people watch (`agent-conversation.ts:50`). Images are replaced by references.
3. Chord sends each change as a list of JSON operations (append text, set field, splice) over the WebSocket, not the whole object (`packages/chord/src/delta/README.md`).
4. The page keeps "what is happening now" apart from the finished rows, split into slices; listeners run at most once per animation frame (`transcript/live-store.ts:2-4`, `:62`).
5. Old entries are fetched in pages (`agent-conversation.ts:112`).
6. A second path feeds lists: the worker reports a small summary (idle, busy, failed, model, times) to the server, only when it changes, one report at a time, with a sequence number; an old reporter is told "behind" and catches up (`sessions/reporter.ts:12-15`).

For us: two channels. A cheap summary per screen worker for the progress page (which screen is done), and a detailed stream only for the worker the user opens. Plain server-sent events or a WebSocket with our own small event types is enough; no Chord needed.

### 6.6 Tool allowlist and tool switches

- `null` = all of the parent's tools; `[]` = nothing; a list = those names. Tool groups are granted whole; a single member name grants nothing (`harness/tool-allowlist.ts`, header).
- Tools marked "main only" are never granted to a subagent (`:45`, `:73`).
- A call is **checked again when it runs**, not only when offered: a tool switched off after the model already asked for it is refused (`plugins/tools/worker.ts`, `codingTool`; `subagents/tool-gate.ts`). We should do the same when a worker's role or the locked kit changes.

## 7. Weak spots and traps

**For parallel building (the big one)**

- Nothing stops two agents from editing the same files. All subagents share one process, one folder tree and one shell. The tool text itself warns about it (`subagents/tool.ts:191`). The write queue only orders single `edit`/`write` calls; it does not stop worker B from undoing worker A's work, and `bash` bypasses it.
- No folder limit per worker. We searched `sandbox|seccomp|bubblewrap|bwrap|sandbox-exec|chroot|docker|allowedPaths` in `packages/durable/src/{tools,env}` and `apps/roam/plugins/{tools,environments,harness,sessions,subagents,runner}`: only the code-mode script sandbox. Our guard must sit inside `write`/`edit` themselves, and screen workers get no `bash` (as our requirements already say).
- No scheduler, no queue, no cap, no rate-limit sharing between subagents. All of that is left to the model's script.

**For a web product**

- **One person's server, not multi-customer.** Roles and invites exist, but every worker is a normal child process of the same operating-system user, with the server's whole environment copied in (`runner/worker-process.ts:154`). A customer's agent with `bash` could read the machine. `bash` receives them too in the Node local mode: Roam builds a plain `NodeExecutionEnv` (`environments/local-mode.ts:119`), and durable's shell adds the whole `process.env` by default (`packages/durable/src/env/node.ts:316-326`, `packages/durable/src/tools/bash.ts:121`).
- The README says agents "are told to leave the data and state directories alone" (`apps/roam/README.md:67`). The code keeps a `hidden` list (`environments/this-device.ts:73`); I saw no tool that enforces it (grep `hidden` in `plugins/environments`, `plugins/ssh`, `plugins/harness`).
- Plugins run as trusted code on the server (`apps/roam/docs/plugins.md:28`).
- A new "quiet place" tool set starts with every tool on, `bash` included (`plugins/tools/README.md:72`). Defaults lean to full power.
- Server, sockets and stores are built for one machine. No shared queue or database across servers was found; not searched in full.

**Other traps**

- Spend is shown, never limited (grep `maxSpend|spend limit|budget` in `plugins/{harness,sessions,subagents}`: only script output budgets).
- A subagent's Stop is separate from the parent's Stop. A "stop the build" button must stop every worker itself.
- Subagent tools only exist with code mode on. Models that write poor JavaScript will use them poorly.
- Storage is SQLite through `node:sqlite` adapters (`packages/chord/src/store/README.md:3`), or Cloudflare Durable Objects. No Postgres backend seen in that README. This repository's own rules ban SQLite for the Context Engine; the owner must say whether that applies to agent 5.
- Very high internal coupling: the subagent plugin imports the harness, sessions, Durable and Chord. No piece lifts out as is except the file queue.
- Node 26 for Roam against Node 24 in our stack plan.

**What depending on it would cost.** Roam -> Chord (87k lines) -> Durable (38k) -> pi-ai, pi-env, pi-codemode, pi-mcp, a UI kit, Node 26. Changes to Chord and Durable need one maintainer's yes. One solo developer cannot own this. Using **Durable alone** (Node 22.19+) is a separate question for the reader of that package; everything in section 6 can be built on it or on our own task table.

## 8. Not read, not checked

- Durable's loop, storage, compaction, retry and code-mode internals: only the lines cited here.
- `packages/chord`: README, folder sizes, delta README, a few grep hits. Its host, store, link and plugin code not read.
- Roam plugins not read: `mcp`, `prompt`, `providers`, `terminals`, `ssh`, `radius`, `files`, `git`, `vcs`, `search`, `debug`, `control`, all screens and translations.
- `agent-to-agent` and `environments`: READMEs and a small part of the code only.
- `sessions/store.ts`, `session-tools.ts`, `harness/agent-parts.ts`, `settings.ts`: not read.
- `bench/`: only the header of `bench/harness.ts`. No bench numbers were checked. Tests were not run.
- Whether a waiting script has a default time limit: not checked (`timeout_ms` is optional).
- How provider rate limits behave with many subagents: not checked.
- The `apps/roam/docs/target-api.md` design: only searched, not read.

## 9. Checked

A second reader tried to disprove this chapter against the code at commit 9980760.

**Verified.**

- Subagents are conversations in one worker process. "No cap". The main conversation's Stop never reaches them (`subagents/README.md:109-112`). Only the main agent spawns.
- No spend limit, no folder guard, no automatic git commit, no `maxTurns` set, in the places searched.
- Worker numbers: 60 s start, 5 s kill, 1 s to 10 min backoff, 5 min idle, 4 starts at once. The worker copies the server's environment.
- About 30 file:line references, opened.

**Fixed.**

- `bash` does receive the server's environment variables (was "not checked").
- Added: the read-only Changes pane; the coding agent's container recipes.

**Still unverified.**

- Roam's own size (about 340,000 and 434,000 lines) was not recounted.
- Whether a waiting script has a time limit; rate limit behaviour; the pi-env daemon mode's environment.
- That Roam is the company's next product is the first reader's opinion.
