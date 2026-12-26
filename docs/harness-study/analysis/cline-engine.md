# Cline: the engine (agent loop, errors, events, sessions, checkpoints)

Read at commit 9989d14: `agent-runtime.ts` in full (in parts), and the core files for the run orchestrator, safety, host, sessions and checkpoints. Nothing was run; all behavior below comes from reading code.

Short names used in citations (all from the `harness-references` folder):

| Short | File |
| --- | --- |
| `A` | cline/sdk/packages/agents/src/agent-runtime.ts |
| `T` | cline/sdk/packages/shared/src/agent.ts (types) |
| `C/` | cline/sdk/packages/core/src/ |
| `ORCH` | `C/runtime/orchestration/session-runtime-orchestrator.ts` |
| `HOST` | `C/runtime/host/local-runtime-host.ts` |
| `CKPT` | `C/hooks/checkpoint-hooks.ts` |
| `REST` | `C/session/checkpoint-restore.ts` |

## 1. In short

- There are two layers. `agents` is one loop class (one file, 2,979 lines). `core` wraps it with sessions, safety trackers, a prompt queue and checkpoints (about 24,000 non-test lines in the folders counted).
- The loop is good. Its handling of cut-off answers, provider errors, context overflow and user steering is detailed and worth copying as design.
- The loop and `core`'s session have no time, token or cost limit, and no "3 tries per fault". The loop enforces no per-tool timeout (built-in tools add their own). The default turn limit is unlimited. Hosts add wall time only: the CLI `--timeout`, scheduled runs `timeoutSeconds`.
- Several safety features in `core` look weaker than their names (section 7). The loop warning seems never to reach the model.
- Checkpoints are git snapshots per user message. They miss cases and fight with "one git commit per task".
- Verdict: **rewrite** our own smaller loop, using `agent-runtime.ts` as the model. Do not take `core`.

## 2. What it is for

- `agents` is a "browser-safe" loop with no file system, no storage and no built-in tools (cline/sdk/packages/agents/README.md, "What This Package Does Not Include"). I found no `node:` import and no `process.env` in `agents/src` (grep over non-test files).
- The idea: the host gives a model adapter, tools and hooks. The loop only moves messages. Everything optional is a callback: `prepareTurn` (compaction), `consumePendingUserMessage` (steering), `completionPolicy`, `requestToolApproval` (T:550-632).
- `core` serves products with a human at a terminal or editor: an interactive session, queued prompts, approvals, restore to an earlier message, and a shared "hub" process. That explains the legacy event format, the session database and the checkpoint design.

## 3. How one request goes through it

```mermaid
flowchart TD
  U[prompt] --> R[run: beforeRun hooks, add message]
  R --> Q[take steering message, compact, beforeModel]
  Q --> S[stream model]
  S -->|retryable error, nothing shown yet| Q
  S --> K{tool calls?}
  K -->|no| G{completion guard says more?}
  G -->|yes| Q
  G -->|no| D[completed]
  K -->|yes| X[hooks, policy, run tools]
  X -->|completing tool ok| D
  X --> Q
```

1. `run()` and `continue()` are the same function (A:637-643). A second call while running throws (A:801-805).
2. A new abort controller and run ID are made. Usage and error state are reset for this run (A:807-825).
3. `beforeRun` hooks run, then the input messages are added. Context that hooks returned is added as one hidden user message (A:828-845).
4. The loop runs while `maxIterations` is undefined or not reached (A:849-852). Passing it throws, so the run ends as `failed` (A:1038-1040).
5. Before each model call, in this order: take a steering message, `prepareTurn`, `beforeModel` hooks (they may replace messages, tools or options) (A:1713-1745).
6. The stream is assembled into one assistant message: text, reasoning, media, tool calls, usage, finish reason (A:1826-2038).
7. Finish reasons are judged (table in 6.1). The message is added to history (A:919).
8. No tool calls: ask the completion guard. If it returns text, add it as a user message and go on. Else the run is `completed` (A:956-985).
9. Tool calls: prepare **all** of them first (parse, `beforeTool` hooks, policy, approval), then run them in order (A:2370-2408). Results go back as `tool` messages (A:988-996).
10. A successful tool marked `lifecycle.completesRun` ends the run, and its output becomes the run's text (A:2410-2430, A:1016-1034).

`run()` does not throw for model or loop errors. It returns `status: completed | aborted | failed` with messages and usage (A:1040-1110).

**Limits and controls**

| Control | Behavior | Proof |
| --- | --- | --- |
| Turns | `maxIterations`, undefined = no cap | T:601; A:849-852 |
| Output tokens per call | passed to the model as an option | `C/runtime/config/agent-runtime-config-builder.ts` `buildModelOptions` |
| Total tokens, cost | **none found**, also not in the CLI or VS Code apps (grep `maxTotalTokens|maxCost|costLimit|maxBudget|budgetLimit|maxDurationMs|maxRunSeconds|maxRunMs|spendLimit`) | - |
| Wall time | none in the loop; the CLI `--timeout` aborts the run; cron and task specs take `timeoutSeconds` | cline/apps/cli/src/runtime/run-agent.ts:294-300; `C/cron/runner/cron-runner.ts:374-388` |
| Abort | aborts the model stream, the retry sleep and passes a signal to tools | A:650-666, A:1351-1376 |
| Abort during a tool batch | the tool list is **not** checked between calls; later tools still start | A:2370-2408 has no abort check; the core comment at ORCH:1191 says the same |
| Parallel tool calls | default **sequential**; only neighbouring `parallel` calls run together | A:629; A:2380-2405 |
| User message, "steer" | aborts only the current model stream; running tools finish | A:645-648 |
| User message, "queue" | waits and starts a new turn after this run | HOST:1303-1336 |

**Steering in detail.** `core` puts a steer message at the front of the queue (`C/runtime/turn-queue/pending-prompt-service.ts`, `enqueue`) and calls `notifyPendingUserMessage()`. The stream stops. The partial answer keeps its text but drops tool calls and reasoning, because they may be half-written (A:2039-2051). The turn is treated as finished with `stop`. At the next request the message is taken and added (A:2329-2348). If tools are running, nothing is interrupted; the message is read at the next model call.

## 4. Against our needs

| Need | Has? | Proof | How good |
| --- | --- | --- | --- |
| N1 agent loop | partly | A:801-1110 | Streaming, stop rules, cancel and steering are solid; no token, cost or time limit. |
| N2 error repair | partly | A:72-91, A:906-954; `C/runtime/safety/` | Good for provider and cut-off errors; weak for repeated faults and loops. |
| N5 context (only the loop side) | partly | A:1378-1455, A:2254-2326 | Real input token count is passed to compaction and overflow is retried once. Compaction itself was not read. |
| N6 parallel workers | partly | A:580-636 | Many instances are possible; no scheduler, folder guard or rate limiter in this part. |
| N7 pause, resume, versions | partly | `C/session/`, `CKPT` | Transcript is saved and can be reloaded; no pause; restore has gaps. |
| N8 models (retry, cost) | partly | A:1255-1345 | Retry with backoff and usage counting; no backup model and no pause in the loop. |
| N9 seeing what happened | partly | T:638-742 | Rich events, but no timestamp, sequence number or log file in the loop. |
| N13 inside a web product | partly | A:576-636 | The loop has no shared state; `core` assumes one machine and one user's data folder. |
| N14 changes by chat (undo) | partly | `REST`:376-478 | Undo exists only for the whole work tree and per user message. |
| N16 testing the harness | partly | cline/sdk/packages/agents/src/agent-runtime.test.ts:30 | A `ScriptedModel` fake drives 5,134 lines of tests; copy the idea. |
| N17 one person can keep it | partly | file sizes above | The loop is readable; `core` is too big for one person. |

Not in this part: N3, N4, N10, N11, N12, N15.

## 5. What to take

| What | Files | Lines | Verdict | Drags in | Why |
| --- | --- | --- | --- | --- | --- |
| Turn loop and finish-reason rules | `A` | 2,979 (ours maybe 800) | rewrite | `@cline/llms` (3 functions and the provider form, A:1-6), `@cline/shared` types, `nanoid` | The best part. Ours can drop hooks, plugins, telemetry and media. |
| Model adapter contract | T:242-350 | ~100 | rewrite | nothing | A small stream of typed events hides every vendor. |
| Provider retry rules | A:1255-1345 | ~90 | rewrite | a retry classifier | Retries only when nothing visible was produced. |
| Cut-off and overflow recovery | A:1176-1200, A:1378-1630 | ~300 | rewrite | `prepareTurn` | Handles cases we would miss at first. |
| Steer and queue | A:645, A:2039-2051, `pending-prompt-service.ts` | 435 | idea | - | Needed for the edit chat. |
| Loop detector | `C/runtime/safety/loop-detection.ts` | 162 | rewrite | - | Simple; fix delivery and add A-B-A-B detection. |
| Mistake tracker | `C/runtime/safety/mistake-tracker.ts` | 229 | idea | - | We need a counter per fault, not per turn. |
| Atomic file write | `C/session/stores/atomic-file.ts` | 53 | copy | Node `fs` | Temp file, fsync, rename. Use it for every state file. |
| Git snapshot with a private index | `CKPT`:249-495 | ~250 | idea | git | Clever and cheap; see gaps below. |
| Session services, SQLite, manifest, hub, legacy events | `C/session/`, `C/runtime/host/`, `ORCH` | thousands | leave | SQLite, one-machine process IDs | Built for an editor product. |

## 6. How the best pieces work

### 6.1 One turn, judged by finish reason

The model adapter returns events: `text-delta`, `media`, `reasoning-delta`, `tool-call-delta`, `tool-result`, `usage`, `finish {reason, error, errorClass, errorRetryable}`. Reasons are `stop`, `tool-calls`, `max-tokens`, `content-filter`, `aborted`, `error`, `unknown` (T). A missing reason is `unknown` and is never treated as success.

| Situation | Action | Proof |
| --- | --- | --- |
| empty content, `error` | fail with the provider message (after retries) | A:885-890 |
| empty content, `content-filter` | fail with "blocked by a content filter" | A:896-911 |
| empty content, other reason | fail "Model returned empty response" | A:896-911 |
| `unknown`, no tool call | keep the partial answer, add "Previous turn ended unexpectedly. Continue from where you left off.", ask **once** more; if still unknown, fail | A:1221-1244, A:933-936 |
| `unknown`, tool calls, all failed | fail | A:997-1008 |
| `max-tokens`, no tool call | first: compact and retry once per run; then: nudge, up to **3** times in a row | A:938-950, A:1496-1630, A:1176-1200 |
| `max-tokens`, with tool calls | run them; the streak counter resets | A:955-959 |
| context window error | compact and retry **once per run**; fail if nothing got smaller | A:1378-1455, A:2303-2315 |

The nudge text tells the model to take one small step and to write large files in smaller pieces (A:74-75). That matters for us: screen files can be long.

Note the local-server case: some servers cap output at the space left in the context, so a cut-off answer can mean "context full". Hence compaction comes before the nudge (A:1470-1495).

### 6.2 Four layers of retry

| Layer | What | Number |
| --- | --- | --- |
| AI SDK request start | before any bytes; honors `retry-after` | 3 retries (cline/sdk/packages/llms/src/providers/ai-sdk.ts:1017, used at :2322) |
| AI SDK stream retry | failure inside the stream (the SDK's own rule, not read) | 3 (ai-sdk.ts:1018, used at :2330) |
| Empty-answer wrapper | empty answer or network drop before content | 3 attempts in total (cline/sdk/packages/llms/src/providers/middleware/retry-empty-response.ts:97-101; wrapped at ai-sdk.ts:2080-2083) |
| Agent turn retry | error during the stream | 3, waiting 1 s, 2 s, 4 s, cap 15 s (A:87-91, A:1255-1301) |

Only the turn layer is guarded: if the SDK already gave up with a `RetryError`, or the error arrived inside the stream, the turn is marked not retryable (ai-sdk.ts:1425-1432; cline/sdk/packages/llms/src/providers/error-classification.ts, `isRetryableBeyondSdkRetries`). We saw nothing that stops the first three layers from multiplying each other; the worst case was not measured.

The agent retries only when all of this holds (A:1308-1336): finish is `error`; the message holds nothing but reasoning; no provider-run tool happened; the class is not `auth` and not context overflow; the error is marked retryable. The reason: text already sent to the screen cannot be taken back, and tool side effects must not run twice. Each retry emits a `status-notice` with attempt, delay and error. The sleep can be aborted (A:1351-1376).

### 6.3 Tool calls: from stream to result

1. Pieces are collected per call ID. No ID and no name: the call is put in `metadata.invalidToolCalls` and **dropped** from the message (A:2054-2062). I found no reader of that metadata (grep `invalidToolCalls` over `agents`, `core`, `shared`).
2. Bad JSON: input becomes `{}`, and the call carries `inputParseError`. It is not executed. The model gets an error result: "Tool call arguments could not be parsed as JSON. Ensure the outer tool payload is valid JSON and escape embedded quotes/newlines" (A:2440-2447, A:2918-2947).
3. Strings that hold JSON are turned into objects when the schema expects an object (A:2464).
4. The loop does **not** check input against the schema. Built-in tools do it themselves with Zod (`C/extensions/tools/definitions.ts:287`).
5. Unknown tool: error result `Unknown tool: <name>` (A:2594-2598). A thrown error: `{error: message}` with `isError` (A:2627-2634).
6. Hooks after a tool may replace the result or append context. Context is collected and added as one message after all results, so results stay next to their calls (A:1112-1150).

### 6.4 Loop and mistake trackers

- Signature = tool name plus the input as JSON with sorted keys. Count of **identical calls in a row**: warn at 3, stop at 5 (`loop-detection.ts`: `checkRepeatedToolCall`, default config at :113-116).
- A turn counts as a mistake only if at least one tool failed and none succeeded (ORCH:1415-1435). Default limit **6** (ORCH:474). Any turn with one success resets the count.
- At the limit a callback may answer `continue` with guidance, or `stop`. With no callback it stops (`mistake-tracker.ts`, `resolveConsecutiveMistakeDecision`).
- A hard loop sets the count straight to the limit (ORCH:1524-1560).

For us: keep a **fault key** (for example screen ID + file + error code) and allow 3 tries for that key, checked by plain code. Turn-level counting cannot give this.

### 6.5 Events a web page can follow

Loop events (T:638-742):

| Event | Carries (besides `type`) |
| --- | --- |
| `run-started`, `message-added` | snapshot, message |
| `turn-started`, `turn-finished` | iteration, toolCallCount |
| `assistant-text-delta`, `assistant-reasoning-delta` | text, accumulatedText |
| `assistant-message` | message, finishReason |
| `tool-call-delta` | iteration only, at most 1 per second (A:1950-1962) |
| `tool-started`, `tool-updated`, `tool-finished` | toolCall, update or result message |
| `usage-updated` | inputTokens, outputTokens, cacheRead, cacheWrite, reasoning, totalCost |
| `status-notice` | message, metadata (kind, attempt, delayMs) |
| `run-finished`, `run-failed` | result, or error and errorClass |

Every event also has `snapshot`, which holds the **whole message history**. Do not send that to a browser. `core` translates to a smaller set (`iteration_start`, `content_start`, `content_update`, `content_end`, `usage`, `notice`, `done`, `error`) in `C/runtime/orchestration/runtime-event-adapter.ts:186-270`, and wraps it as `{type: "agent_event", payload: {sessionId, event}}` (`C/types/events.ts:70-92`). Errors are made JSON-safe by `serializeAgentEvent` (`C/services/session-data.ts:49`).

So yes, a page can follow a build. We would add: a timestamp, a sequence number (to resume after a reconnect), screen ID and worker ID.

### 6.6 Sessions: what is saved, resume, fork

| Stored | Where | When |
| --- | --- | --- |
| Session row (status, pid, model, cwd, metadata) | SQLite, else JSON files (`C/runtime/host/host.ts:63-95`; cline/sdk/packages/shared/src/db/sqlite-db.ts:188) | start and status changes |
| Manifest | `<id>.json` (`C/session/models/session-manifest.ts`) | with the row |
| Messages | one JSON file, rewritten whole, pretty-printed (`C/session/stores/session-manifest-store.ts:220-238`) | after each assistant message (HOST:1005-1020), after each turn (`C/services/agent-events.ts:313-318`), after the run and after abort or error (HOST:2105-2345) |
| Usage totals, checkpoint list | session metadata | end of run |
| Queued user prompts | memory only (HOST:1103) | never |

- **Crash:** a dead process is found by testing its PID; the session is marked `failed` (`C/session/services/persistence-service.ts:430-515`). Nothing resumes by itself.
- **Resume:** the host starts a session with the same ID and passes the saved messages (HOST:628-652). Turn count, mistake counts and queue start fresh.
- **Half-done tool call:** before each request, a call with no result gets "Tool execution was interrupted before a result was produced." (`C/session/services/message-builder.ts:56`, `:561-660`). This is a good, cheap resume trick.
- **Fork and restore:** a new session is made from the messages cut at user message N (`REST`:245-264; `C/session/session-versioning-service.ts`). If it fails, the work tree is rolled back.

### 6.7 Checkpoints

**When.** Only if `checkpoint.enabled === true` (`C/services/local-runtime-bootstrap.ts:584`). `core` leaves it off; the CLI and VS Code turn it on (cline/apps/cli/src/runtime/defaults.ts:22-24; cline/apps/vscode/src/sdk/cline-session-factory.ts:1086). In `beforeModel` of turn 1 of the root agent, so once per user message, before any work (`CKPT`:658-690). Sub-agents get none.

**How** (`CKPT`:249-495):
1. `git stash create` for tracked changes. This does not touch the stash list.
2. List untracked, not ignored files. `git add` them into a **private index file** kept per session, so git's file cache avoids re-hashing unchanged files.
3. Make a commit from that index and add it as a third parent of the stash commit.
4. Keep it under `refs/cline/checkpoints/<session>/<runCount>`. A clean tree stores `HEAD` instead. A damaged index is deleted and rebuilt once. Old private index folders are removed after 14 days.

**Restore** (`REST`:376-478): refuse if `HEAD` has moved; move `HEAD` with compare-and-swap; `git reset --hard`; `git clean -fd` only if the snapshot has the third parent; `git stash apply`. Before that, the current tree is saved with `git stash push --include-untracked` for rollback (`REST`:50-200).

**Cost.** A few git processes per user message. The first untracked snapshot hashes every untracked file; later ones only changed files. Restore hashes all untracked files again. I did not measure times.

**What it misses**

| Gap | Proof |
| --- | --- |
| Ignored files (`node_modules`, `.env`, build output) | `--exclude-standard` in `createUntrackedParentCommit` |
| Database, installed packages, running processes | git only |
| Changes between two user messages (no point after each tool or screen) | `CKPT`:658-690 |
| The state after the last run (no way "forward" again, unless a later message made a snapshot) | same |
| Files created later, **if no untracked file existed at snapshot time**: the snapshot then has 2 parents or is `HEAD`, so `git clean` is skipped and the new files stay | `CKPT`:358-360; `REST`:343-360, :462-471 |
| Restoring files after a commit was made: refused (restoring only the chat is still allowed) | `REST`:405-425; test at `C/session/checkpoint-restore.test.ts:161` |

The last two matter a lot for us. We commit per task, so this restore would refuse almost always. Our undo should be plain: commit every task, and go back with `git revert` or a new commit from an old tree.

### 6.8 Using `agents` alone

**Yes, it works alone** with our tools and our model:

```ts
const worker = new AgentRuntime({
  model,               // our AgentModel: stream(request) -> events
  systemPrompt, tools, // AgentTool: name, description, inputSchema, execute
  maxIterations: 60,
  toolExecution: "parallel",
});
worker.subscribe(onEvent);
const result = await worker.run(task);
```

State (messages, tools, hooks, abort controller) is per instance (A:576-636). I saw no mutable module-level value in `A`. Many instances can run in one Node process and share one model object, if our model object is safe to share.

What we must add: time, token and cost limits; per-tool timeout; schema check of tool input; per-fault retry count; loop detector; compaction; saving and resume; path guard per worker; shared rate limiter and queue; event log; backup model.

**Size and clarity, honestly.** `A` is 2,979 lines. The core loop is about 250 (A:801-1040) and reads well. A large share is recovery, telemetry and careful comments. But it imports `@cline/llms`, which lists 20 dependencies and 3 peers, most of them vendor and AI SDK packages (cline/sdk/packages/llms/package.json), and `@cline/shared` is about 19,900 non-test lines. Taking the package means taking these. Copying `A` and cutting the three `@cline/llms` imports is possible; writing our own from this design is cleaner.

## 7. Weak spots and traps

**Likely bugs (from reading; not run or tested)**

| Trap | Why | Proof |
| --- | --- | --- |
| The loop warning never reaches the model | It is appended to `core`'s conversation store, not to the running loop's messages. The next `message-added` event replaces the store with the loop's messages and keeps only `displayOnly` extras. | ORCH:1537-1543, ORCH:1467-1476; `C/session/stores/conversation-store.ts` `replaceMessages` |
| Same for mistake guidance and the "Stopped after N mistakes" note | same path | ORCH:500-505, ORCH:1582-1588, ORCH:1116 |
| Endless completion nudges | A completion guard or required completion tool is asked again with no counter; only `maxIterations` (default none) stops it. | A:969-976 |
| Loop stop runs the 5th call anyway | The check happens on `tool-started`; the tool body is still called. | ORCH:1346-1362; A:2574-2620 |
| Stop reasons are lost | Turn-limit ends as `error`; mistake and loop stops end as `aborted`. `max_iterations` and `mistake_limit` exist as types but `deriveFinishReason` never returns them. | ORCH:1673-1690 |
| Messages file is not written atomically, and a broken file reads as empty | A crash during the write can silently lose the whole history. | `session-manifest-store.ts:238`; `C/runtime/host/runtime-host-support.ts:53-75` |
| `timeoutMs`, `retryable`, `maxRetries` on a tool do nothing in the loop | `createTool` sets 30 s and 3, but `A` never reads them. Built-in tools add their own timeout, and the plugin sandbox does read `timeoutMs` (`C/extensions/plugin/plugin-registry.ts:1007`). | cline/sdk/packages/shared/src/tools/create.ts:141-143; grep in `A`; `C/extensions/tools/definitions.ts:216` |
| `maxParallelToolCalls` "default 8" is not applied | The default is in a Zod schema (`AgentConfigSchema`) that nothing else references; nothing sets the field, so tools run one by one. It is also only an on/off switch, not a cap. | cline/sdk/packages/shared/src/agents/types.ts:942; agent-runtime-config-builder.ts `resolveToolExecution` |

**Design traps**

- **Cost of events.** `snapshot()` copies all messages for every event, including every text piece (A:704-719, A:1826-1850). With long histories and several workers this is wasted CPU and memory. Send small events instead.
- **A listener that throws fails the run.** Loop listeners are called without `try` (A:2827-2829).
- **Loop detection is narrow.** Only identical calls in a row. Reading two files in turn forever is not seen. A polling tool such as `logs` with the same input would be stopped after 5.
- **Streaming argument pieces.** A new piece that starts with `{` or `[` **replaces** the text collected so far (A:2949-2958). The built-in adapter sends whole arguments (ai-sdk.ts:1614-1625), so it is safe there. A model adapter of our own that sends fragments would be corrupted.
- **Empty arguments** become `{}` with no error (A:2872-2885). A cut-off call can then run with no input.
- **`restore()` during a run** sets status to `idle` before the old run has ended (A:683-702), so a new run could start and the old one would clear its abort controller. Do not call it mid-run.
- **One user, one machine.** PIDs for liveness, files in the user's data folder, SQLite, git stash in the user's repository.
- **Checkpoints and parallel workers.** A restore rewinds the whole work tree, including other workers' files.

**What we must do differently**

- Put all limits (turns, time, tokens, cost) in the loop, with safe defaults.
- Check abort between tool calls.
- Deliver every harness message through one door into the live history.
- Append the transcript as one line per message (JSONL), or write atomically.
- Keep a clear stop reason: `done`, `turn_limit`, `budget`, `same_fault`, `loop`, `cancelled`, `provider_down`.
- On `provider_down`: backup model, then pause and keep state. I found no backup model in the loop or orchestrator.

## 8. Not read, not checked

- Nothing was executed. All "likely bugs" need a test before anyone relies on them.
- Compaction, message builder (except missing-result repair) and tool result cache: another reader.
- Tools, MCP, plugins, teams, tasks, hub, cloud, remote, cron, `llms` (except retry constants and tool-call emission).
- `C/hooks/hook-file-hooks.ts`, `subprocess*.ts` (user hook scripts).
- `ClineCore.ts` and `cline-core/` only skimmed; `host/history.ts`, `runtime-builder.ts` only searched.
- Telemetry (`C/services/telemetry/`): only seen that it sends token, task and error events; fields not reviewed. Run-health and stall signals not read.
- Token cost calculation (where `totalCost` comes from): not checked.
- The test suites, apart from the parts cited.

## 9. Checked

A second reader tried to prove this chapter wrong, by reading only.

- **Confirmed by reading:** no default turn cap (VS Code also passes `maxIterations: undefined`, cline/apps/vscode/src/sdk/cline-session-factory.ts:1175); no token or cost limit in packages or apps; tools run one by one by default; absent abort check between tools; `max_iterations` and `mistake_limit` are only read by hosts, never produced by the local runtime.
- **Likely bugs, traced again, confirmed by reading (not run):** the loop warning and mistake guidance are overwritten before the model sees them (the existing test asserts only the abort, not delivery); endless completion nudges; the 5th looping call still runs; the messages file is written with `writeFileSync` and a broken file reads as `[]`, although the same file uses an atomic write for other data (`session-manifest-store.ts:34,311`).
- **Was wrong, now fixed:** the retry table (ai-sdk.ts:1018 is the SDK's stream retry, not the middleware; there are four layers, guarded only at the top); "no time limit" (the CLI and cron add one); checkpoint defaults in the apps; "any restore" after a commit.
- **Still unverified:** everything at run time; the worst-case retry count; the "about 24,000 lines" figure for `core` (folders not listed).
