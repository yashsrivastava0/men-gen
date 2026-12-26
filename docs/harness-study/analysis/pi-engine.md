# Pi: the agent loop and the session engine around it

Read: `pi/packages/agent/src` (the loop), the session, prompt, compaction, saving and cache files of `pi/packages/coding-agent/src/core`, four docs pages, and the few `pi/packages/ai` helpers the loop needs. Commit 9980760. Nothing was run.

## 1. In short

- There are two layers. A small loop (`agent-loop.ts` 952 lines, `agent.ts` 629, `types.ts` 558) and a large session class (`agent-session.ts`, 4,673 lines).
- The loop is clean, holds its state per instance, and takes our own tools and our own model function.
- The loop has **no turn, token, time or cost limit** and **no repeat detector**. It stops when the model stops.
- Retry, compaction and saving live in the session class, not in the loop. A user of the loop alone gets none of them.
- Verdict: **copy the loop.** Copy the compaction and error-classifying code. Write our own thin session. Do not take `AgentSession`.

## 2. What it is for

The loop is a general engine: send the conversation to a model, run the tools it asks for, send the results back, repeat. It knows nothing about files, a terminal or a vendor. It gives the host many "hooks" (host functions the loop calls at fixed points) so policy stays outside.

The session class is the coding agent's policy: save to disk, retry, compact, switch models, load extensions, build the system prompt.

The design idea that matters most: **the transcript (the message list) is the only source of truth for what the model was told.** The system prompt and the tool list are stored as system messages inside it. A change is appended as a patch, not edited in place (`pi/packages/agent/src/agent-loop.ts:342-372`, `pi/packages/coding-agent/src/core/system-prompt.ts:237-250`). This keeps the start of the request the same from call to call, so the provider's prompt cache keeps working.

Words used below. A **turn** is one model reply plus its tool calls and results. **Steering** is a user message added while the agent works. A **follow-up** is a message added when the agent would otherwise stop. **Compaction** is replacing old messages with a summary.

## 3. How one request goes through it

```mermaid
flowchart TD
  P[prompt] --> A[add pending messages]
  A --> H[prepareRequest hook]
  H --> M[stream model reply]
  M -->|error or aborted| END[agent_end]
  M --> T{tool calls?}
  T -->|yes| X[validate, hook, run, hook]
  T --> F[finishTurn hook]
  X --> F
  F -->|end| END
  F --> S{tool results or steering?}
  S -->|yes| N[prepareNextTurn hook] --> A
  S -->|no| Q{follow-ups?}
  Q -->|yes| A
  Q -->|no| END
```

All lines in this list are in `pi/packages/agent/src/`.

1. `Agent.prompt()` refuses to start if a run is active (`agent.ts:386`). It copies messages and tools and starts the loop with a new abort controller (`agent.ts:523`).
2. The loop polls for steering once at the start (`agent-loop.ts:185`).
3. Two nested loops: the outer one for follow-ups, the inner one for tool calls and steering (`agent-loop.ts:188`, `:192`).
4. From the second turn on, `prepareNextTurn` may replace context, model or reasoning level, or add messages (`agent-loop.ts:195`). Compaction hooks in here.
5. Pending messages are appended. A change in the tool set is declared to the model as a system message (`agent-loop.ts:342`).
6. `prepareRequest` runs before every model call (`agent-loop.ts:228`).
7. `transformContext`, then `convertToLlm` (drops or converts the host's own message types), then the model function `streamFn` (`agent-loop.ts:390-412`). The API key is asked for on each call, so short-lived tokens work.
8. The reply streams as events (text, thinking, tool-call pieces). The partial message is updated in place in the context (`agent-loop.ts:428`).
9. If the reply ended with `error` or `aborted`, the run ends. Its tool calls are not run (`agent-loop.ts:254-264`).
10. If it ended with `length` (output limit hit) and has tool calls, **none are run**. Each gets an error result asking the model to send it again (`agent-loop.ts:277`, `:488`).
11. Otherwise the tools run. Parallel is the default (`agent.ts:266`):
    - preparation is **one by one**, in order: find the tool, `prepareArguments` shim, validate against the schema, `beforeToolCall` (`agent-loop.ts:708-747`);
    - execution is **all at once** with `Promise.all`, with **no cap on the number** (`agent-loop.ts:646`);
    - result messages are added in the order the model asked, after all have finished (`agent-loop.ts:646-654`);
    - if any tool in the batch is marked `executionMode: "sequential"`, the whole batch runs one by one (`agent-loop.ts:518`).
12. `finishTurn` may answer `{action: "end"}` or `{action: "continue"}` (`agent-loop.ts:295-303`).
13. Steering is polled after the turn (`agent-loop.ts:304`), follow-ups when nothing else is left (`agent-loop.ts:311`).

**All stop conditions** (there are no others in the loop):

| Stop | Where |
| --- | --- |
| reply ended with `error` or `aborted` | `agent-loop.ts:254` |
| `finishTurn` returns `end` | `agent-loop.ts:298` |
| no tool calls, no steering, no follow-up, no `continue` request | `agent-loop.ts:192`, `:311-325` |
| every tool result in the batch has `terminate: true` | `agent-loop.ts:690` |

**Limits.** Searched `max_?turns|max_?steps|max_?iterations|turn_?limit|step_?limit|max_?tool_?calls|budget` in `agent/src` and in the coding agent's session, SDK and settings files. Only "thinking budgets" and a codemode budget matched. There is no run limit of any kind in these two packages. (`pi/packages/durable`, which the CLI does not use, has an optional turn limit, unset by default: `pi/packages/durable/src/harness/generation.ts:1347`.) Searched `setTimeout|timeout` in `agent/src`: nothing. The loop has no per-tool or per-run timer. The coding agent sets one HTTP idle timeout of 300,000 ms (`pi/packages/coding-agent/src/core/http-dispatcher.ts:4`).

**Abort.** `Agent.abort()` only fires an `AbortSignal` (`agent.ts:355`).

- Tools not yet started get an "Operation aborted" result, so no tool call is left without a result (`agent-loop.ts:623`, `:718`).
- Running tools receive the signal. The loop waits for them. A tool that ignores the signal holds the run.
- **The loop has no abort check of its own between turns.** It goes on to the next model call, and relies on `streamFn` to return `stopReason: "aborted"` (search: `signal` in `agent-loop.ts`). Our own model function must honour the signal. Pi's own adapters do (for example `pi/packages/ai/src/api/anthropic-messages.ts:801`).
- Queued steering is not cleared by abort. The next poll can still take one message into the transcript.

**Steering and queues.** `steer()` and `followUp()` (`agent.ts:313`, `:318`). Each queue gives one message at a time by default, or all (`agent.ts:151`, `:260`). Steering never skips tool calls already requested (`types.ts:287`).

**Errors thrown by the host.** `convertToLlm`, `transformContext` and the queue functions must not throw (`types.ts:193` onwards, their comments). If something does, `Agent` turns it into a fake assistant message with `stopReason: "error"` (`agent.ts:548`).

## 4. Against our needs

"loop" means `pi-agent-core`. "session" means the coding agent's code.

| Need | State | Proof | How good |
| --- | --- | --- | --- |
| N1 agent loop | partly | `agent-loop.ts:172-330` | Turns, streaming, cancel and mid-run messages are solid; all limits are missing. |
| N2 error repair | partly | `agent-loop.ts:488`, `ai/src/utils/validation.ts:54`, `agent-session.ts:3226` | Good for bad arguments, cut-off calls, API errors and overflow; nothing limits tries per fault or finds repeats. |
| N3 tools | partly | `types.ts:485`, `agent-loop.ts:592` | Easy to add our own and to give each worker its own set; output cutting is left to each tool. |
| N5 context | partly | `compaction/compaction.ts:861`, `system-prompt.ts:146` | Good compaction and stable prefix; no shared "global context" object and no "warm one worker first". |
| N6 parallel workers | partly | `agent.ts:196`, `agent-loop.ts:738` | Many instances work and `beforeToolCall` can block writes; no scheduler, queue or shared rate limit in the files read. |
| N7 pause, resume | partly | `session-manager.ts:999`, `:1629` | The conversation resumes and branches; files are not versioned and an interrupted run does not restart itself. |
| N8 models | partly | `agent-loop.ts:195`, `settings-defaults.ts:18`, `virtual-models.ts:47` | Model and level can change between turns; retry is good; a backup model needs a "virtual model" router or our own code. |
| N9 seeing | partly | `types.ts:535`, `cache-stats.ts:56`, `usage-totals.ts:73` | Events carry tool times, tokens and cost; there is no log file in our shape. |
| N10 skills | partly | `system-prompt.ts:192-200` | The prompt lists skills and the model reads the file when needed. |
| N13 web product | partly | `agent.ts:196`, `sdk.ts:192` | State is per instance; a few module-level globals exist (section 7). |
| N16 testing | partly | `ai/src/providers/faux.ts`, `agent/test/agent-loop.test.ts` | A fake provider and large loop tests exist (not read). |
| N17 one person | partly | `agent/package.json` | The loop is about 2,100 lines with two own dependencies; the session layer is about 10,000 lines and hard to hold. |

Paths without a folder are in `pi/packages/agent/src` or `pi/packages/coding-agent/src/core`; `ai/` and `agent/` are under `pi/packages/`.

Not in this part: N4, N11, N12, N14, N15.

## 5. What to take

| What | Files (under `pi/packages/`) | Lines | Verdict | Drags in | Why |
| --- | --- | --- | --- | --- | --- |
| The loop and `Agent` | `agent/src/agent-loop.ts`, `agent.ts`, `types.ts`, `stream-fn.ts` | 2,159 | **copy** | message types and stream class from `pi-ai`, schema checking from `pi-schema` | Small, tested, no file or terminal assumptions. Add limits through `finishTurn`. |
| Argument checking with coercion | `ai/src/utils/validation.ts` | 69 | **copy** | `pi-schema` | Fixes common model slips. Cut the argument echo. |
| Retry rules | `ai/src/utils/retry.ts` | 338 | **copy** | message type only | Long, field-tested list of which errors to retry. Add jitter. |
| Overflow detection | `ai/src/utils/overflow.ts` | 198 | **copy** | message type only | Recognises overflow text from about twenty providers. |
| Compaction | `coding-agent/src/core/compaction/compaction.ts`, `utils.ts` | 1,270 | **rewrite** (about a third, our estimate) | session entry types | Take the numbers, cut rules and prompts; drop the tree handling. |
| Recovery order (retry, overflow, cut-off) | `agent-session.ts:2143-2180`, `:3226-3370`, `:4045-4087` | about 250 | **rewrite** | the session | The order of checks is the value. |
| Sectioned system prompt and patching | `system-prompt.ts` | 249 | **rewrite** | skills formatter | Same method, our own sections. |
| Session log format | `session-manager.ts` | 2,066 | **idea** | Node `fs`, sync calls | Append-only tree with context edits is right; we need Postgres or a much smaller file log. |
| Cache keep-warm | `cache-warmer.ts`, `ai/src/cache-warming.ts` | 479 | **idea** now | model price table | Useful only when a worker is idle for minutes. |
| Cache-miss detector, usage sums | `cache-stats.ts`, `usage-totals.ts` | 285 | **copy** | session entry type | Shows at once when our shared prefix stops caching. |
| Server proxy stream | `agent/src/proxy.ts` | 398 | **leave** | own server protocol | Not our shape. |
| `AgentSession`, SDK, runtime | `agent-session*.ts`, `sdk.ts`, `messages.ts`, `event-bus.ts` | about 6,100 | **leave** (read for ideas) | extensions, settings, billing, export, terminal features | Built for one person at one terminal. |

The loop imports from `@earendil-works/pi-ai` (`agent-loop.ts:6-20`). Copying it means either depending on `pi-ai` (which brings the Anthropic, OpenAI, Google and AWS SDKs, `ai/package.json` `dependencies`) or writing our own message and stream types. The model layer is another chapter.

Releases move fast: 1.0.0 on 2026-10-01, 1.12.0 on 2026-12-25, with breaking changes marked at 1.0.0 and 1.5.0 (`agent/CHANGELOG.md`). Copying fixes a version.

## 6. How the best pieces work

### 6.1 One small set of hooks carries all policy

| Hook | When | May return |
| --- | --- | --- |
| `prepareRequest` | before every model call | new context, model, reasoning level |
| `transformContext`, `convertToLlm` | building the request | messages |
| `beforeToolCall` | after arguments are validated | `{block, reason, terminate}` |
| `afterToolCall` | after the tool ran | replace `content`, `isError`, `details`, `terminate` |
| `finishTurn` | after the results, before `turn_end` | `end` or `continue` |
| `prepareNextTurn` | before the next turn | context, extra messages, model |
| `getSteeringMessages`, `getFollowUpMessages` | queue points | messages |

How our missing parts fit:

```ts
finishTurn: ({ message }) => {
  turns += 1; cost += message.usage.cost.total;
  if (turns >= MAX_TURNS || cost >= MAX_COST) return { action: "end" };
}
```

- Folder guard: `beforeToolCall` returns `block` for a path outside the worker's folders. It cannot see what a `bash` command writes.
- "Check after edit": `afterToolCall` appends type errors to the edit result.
- "Done" gate: when the run stops, run our checks and `followUp()` with the failures. Use the follow-up queue, because `continue` with an assistant message last may be rejected by a provider.
- A `finish_screen` tool that returns `terminate: true` ends the run. It works only if it is the only call in the batch, or all calls say the same (`agent-loop.ts:690`).

### 6.2 Tool calls always end in a result

One function does the whole path (`agent-loop.ts:708-900`):

1. Aborted: error result.
2. Unknown tool: `Tool X not found`, or the host's own text (`missingToolError`).
3. `prepareArguments` (per-tool repair of raw arguments).
4. Validate on a **copy**, with type coercion: `"42"` for a number, one value for an array, `null` for an omitted field (`ai/src/utils/validation.ts:15`, `:54-68`).
5. `beforeToolCall`; if it throws, that is an error result.
6. Run. A thrown error becomes `isError: true` with its message (`agent-loop.ts:850`).
7. `afterToolCall`; if it throws, error result.

Two more guards:

- Malformed argument JSON is not guessed. The call gets `arguments: {}` and an `argumentsError` with the raw text, which the model sees (`ai/src/utils/json-parse.ts:106-120`).
- A `length` stop fails **all** calls in that reply, because a repair parser can make half a file look valid (`agent-loop.ts:481-512`). We should keep this rule exactly.
- A transcript with a call that never got a result is repaired before sending: a "No result provided" error result is inserted (`ai/src/api/transform-messages.ts:179-200`).

### 6.3 Recovery, in this order (session layer)

After a run ends (`agent-session.ts:2143-2178`):

1. User aborted: stop.
2. **Retryable API error** (and not an overflow): retry.
3. Else **compaction check**.
4. Else continue if messages are queued.

Retry (`agent-session.ts:4045-4087`; numbers `settings-defaults.ts:18-26`):

- at most 3 retries (so up to 4 calls), delay 2 s, 4 s, 8 s, cap 60 s. Our N2 rule says 3 tries, so count which one is meant;
- the failed reply is first removed from what the model sees, but kept in the log (`agent-session.ts:1364`);
- the counter resets on the next successful reply;
- the wait can be aborted.

Which errors (`ai/src/utils/retry.ts:7-43`, `:44-183`, `:333`): a "never retry" list (quota, billing, plan limits) is checked first; then a "retry" list (overloaded, rate limit, 429, 5xx, dropped stream, socket errors, timeouts). It matches **error text**, so our model function must keep the provider's words.

Overflow and cut-off (`agent-session.ts:3282-3325`):

- overflow = a known error text, or reported input above the window (`ai/src/utils/overflow.ts:147`);
- recoverable cut-off = `length` stop with output **below** the model's own maximum, which means context pressure (`ai/src/utils/overflow.ts:189`);
- action: remove the failed reply and its results, compact, run again;
- **one attempt only** (`_overflowRecoveryAttempted`). A second failure gives a clear error.
- A plain text reply cut at the model's full maximum is not continued. The run just ends.

To stop overflow early, output is capped to fit: room = window - estimated input - max(4,096, 15% of input) (`ai/src/api/simple-options.ts:15-35`).

### 6.4 Compaction

Numbers (`compaction/compaction.ts:126-130`, `:267`):

- on by default; trigger when `tokens > contextWindow - 16,384`;
- keep about the newest 20,000 tokens word for word.

When: before a new prompt, between turns inside a run (`agent-session.ts:892`, `:1021`), after a run, and on command.

Token count: the provider's usage from the last good reply, plus `characters / 4` for messages after it; one image counts as 4,800 characters (`compaction.ts:276`, `:298`). The output clamp in 6.3 uses a second estimator with 3.5 characters per token (`pi/packages/ai/src/utils/estimate.ts:15`). After any compaction or context edit, old usage is not trusted.

Cut point (`compaction.ts:791-860`): walk back from the newest message until 20,000 tokens; cut at a user or assistant message, **never at a tool result**.

Summary:

- the old messages are turned into plain text (`[User]:`, `[Assistant]:`, `[Assistant tool calls]:`, `[Tool result]:`), so the model does not continue the chat; each tool result is cut to 2,000 characters; thinking is left out (`compaction/utils.ts:95-160`);
- fixed headings: Goal, Constraints, Progress (Done, In Progress, Blocked), Key Decisions, Next Steps, Critical Context (`compaction.ts:509`);
- a second compaction **updates** the previous summary instead of starting again;
- if the cut falls inside one long task, a second short summary of the task's start is made and joined (`compaction.ts:931`, `:954`);
- the lists of files read and changed are appended by code, not by the model, and carry over (`compaction.ts:1045`);
- no cache write for the summary call (`compaction.ts:632`);
- a summary that hit the output limit, or tries to call a tool, is rejected (`compaction.ts:587`).

For us: an agent working on one task for hours is one "long task", so the split path is the normal path.

### 6.5 Keeping the prefix the same

Prompt order: preamble, tools, rules, docs, addendum, project files, skills, model name, working folder, custom sections (`system-prompt.ts:163-211`). Each section is named and wrapped in a tag. Between turns only changed sections are sent, as a new system message (`system-prompt.ts:237-250`). The tool order is kept when the set changes (`agent-session.ts:1754`).

Cache marks on Anthropic: the system text, the last tool, and the last user or system message (`ai/src/api/anthropic-messages.ts:1427-1447`, `:1733-1757`, `:1876`). On OpenAI Responses the session ID is the cache key (`ai/src/api/openai-responses.ts:364`).

For our three context levels:

- put the global context in the system prompt, word for word the same for every worker (same tools, folder and model);
- put journey and screen context in messages, never in the system prompt;
- try one shared `sessionId` across workers for OpenAI. Some providers also key live connections on it, so test this first (not checked).

Warming (`ai/src/cache-warming.ts`): re-send the last request with `maxTokens: 1` at 90% of the cache lifetime; only if the expected saving is at least USD 0.05; stop after 60 minutes while running, 30 minutes while idle. The default mode is `idle` (`settings-defaults.ts:66`). It keeps one worker's cache alive. It does not do "warm one worker before the others start"; we write that in the scheduler.

Cache-miss check (`cache-stats.ts:56-95`): missed = min(previous prompt, this prompt) - cache read; ignore up to 1,024 tokens. It also gives the money lost.

### 6.6 Saving, resuming, branching

- One JSONL file per session (one JSON object per line). Line 1 is a header; every other entry has `id`, `parentId`, `timestamp` (`session-manager.ts:43-62`).
- Entry kinds: message, model change, thinking change, usage, compaction, branch summary, custom, custom message, context edit, label, session info (`session-manager.ts:183`).
- The current position is a "leaf". The context is the path from the leaf to the root (`session-manager.ts:390`, `:546`).
- `branch(id)` only moves the leaf; the next entry becomes a sibling (`:1629`). `createBranchedSession` and `forkFrom` copy a path to a new file (`:1682`, `:1863`). `inMemory` keeps no file (`:1852`).
- A **context edit** hides or replaces one old message for the model and leaves the log as it was (`:1410`). This is how "finished work is forgotten" can be done. It breaks the cache from that message on.
- Messages are written when they end (`agent-session.ts:1267-1283`). The file is created only once a user or assistant message exists (`session-manager.ts:1196-1220`).
- A broken last line after a crash is skipped and the file is given a new line end (`:619-627`, `:673`).
- Resume: `createAgentSession` restores messages, model and reasoning level (`sdk.ts:192` onwards). I saw no code there that restarts an interrupted run.

## 7. Weak spots and traps

| Trap | Detail | What we do |
| --- | --- | --- |
| Endless loop is possible | A model that repeats a failing call, sends bad arguments, or is cut off in every reply loops forever (`agent-loop.ts:277-290`). Searched `doom|repeat|same tool|loop detect|stuck|identical`: no detector. | Turn cap, cost cap, wall clock, and a repeat check (same tool + same arguments or same error, 3 times) in `finishTurn`. |
| No retry in the loop | Searched `retry` in `agent/src`: only the delay-cap option. | Add retry around the run, as the session does: drop the failed message, call `continue()`. |
| Retry has no jitter | `retryDelayMs` is exact (`ai/src/utils/retry.ts:209`). Many workers hitting one rate limit retry together. | Add jitter and one shared limiter. |
| Error echo can be huge | A failed validation returns **all** arguments to the model (`ai/src/utils/validation.ts:66`). For `write` that is a whole file. | Cut to a few hundred characters. |
| Parallel results land together | A crash during a batch loses the record of finished tools, though their files are already written (`agent-loop.ts:646-654`). | Log each tool end as it happens. |
| `agentLoop()` stream form | No `catch`: if the run throws, the stream never ends (`agent-loop.ts:56-69`). | Use `Agent` or `runAgentLoop`. |
| `runAgentLoopContinue` | Copies the context object but not the message array, so the caller's array is changed (`agent-loop.ts:153`, `:428`). | Pass a copy. `Agent` already does. |
| Abort and compaction | `AgentSession.abort()` cancels only the compaction running at that moment (`agent-session.ts:2721`). The loop's next-turn hook may then start a new one (`:892`), with its own abort controller and no check of the run's abort. From reading, not run. | Check the signal before compacting. |
| Compaction off turns recovery off | `_checkCompaction` returns at once if disabled, so overflow and cut-off are not recovered (`agent-session.ts:3228`). | Separate the switches. |
| File lists are tied to tool names | Only `read`, `write`, `edit` with a `path` argument are tracked (`compaction/utils.ts:48-61`). Our `apply_patch` would be missed. | Make it a per-tool field. |
| Summary uses the work model | `_runAutoCompaction` takes `this.model` (`agent-session.ts:3373`). | Give compaction its own model. |
| Fixed reserve on huge windows | With a 1M window, compaction starts near 983,000 tokens. | Trigger on a cost or token target of our own. |
| Model without mid-chat system messages | All later system messages are folded into the first one (`ai/src/utils/transcript.ts:108-120`), so any prompt change breaks the cache. | Never change the system prompt during a worker's run. |
| Globals | Default stream function (`agent/src/stream-fn.ts:3`, set on import by `sdk.ts:47`); one file write queue for the process (`tools/file-mutation-queue.ts:5-6`). | Always pass `streamFn`. The shared write queue helps us in one folder. |
| One-user assumptions | `createAgentSession` by default reads `~/.pi` for credentials, settings and resources, and writes sessions there (`sdk.ts:192-207`). `SessionManager` uses blocking file calls. | If ever used: pass in-memory managers and our own loader. Better, do not use it. |
| Doc versus code | `how-pi-works.md` says abort returns queued messages to the editor. That is the terminal's work; `AgentSession.abort()` does not clear the queue. The other checked claims in `compaction.md`, `sdk.md`, `session-format.md` matched the code where I looked. | Trust the code. |

**Can the loop be used alone as a library? Yes.** `new Agent({ streamFn, initialState: { systemPrompt, model, tools } })`. The stream function must not throw; failures go into the stream as `error` or `aborted` (`agent/src/types.ts:33`). Each instance holds its own messages, queues and abort controller. The core needs no working folder and no environment variable (searched `process.env|cwd|chdir|globalThis` in `agent/src`).

What we must add:

1. Limits: turns, tokens, cost, time; a per-tool timer.
2. A repeat detector and a 3-tries-per-fault rule.
3. Retry with jitter, backup model, then pause.
4. Compaction (through `prepareNextTurn`) and overflow recovery.
5. Saving on `message_end` and `tool_execution_end`; resume.
6. The folder guard, the scheduler, warm-one-first, a shared rate limiter.
7. The build log line, from events.

## 8. Not read, not checked

- `agent-session.ts`: read the hook, event, run, recovery, abort and tool parts. Not read: tree navigation, manual compaction body, extension binding, reload, bash, export, statistics.
- `agent-session-runtime.ts`, `agent-session-services.ts`: only class outline. `bindExtensions` and extension events: other reader.
- `compaction/branch-summarization.ts`: not read beyond its outline and the docs.
- `session-manager.ts`: listing, migration and fork details only skimmed. No file locking or `fsync` found (searched `fsync|lockfile|flock`); two processes on one file: not checked.
- `agent/src/proxy.ts`: first part only.
- Tests, `faux.ts`, `agent/README.md`, `agent/examples`: not read.
- Which models support mid-conversation system messages: not checked.
- Provider adapters beyond the cache lines cited: other reader.
- The `durable` package and the `replay` field on tools (`agent/src/types.ts:509`): other reader.
- Nothing was run. All behaviour is from reading the code.

## 9. Checked

A second reader tried to disprove this chapter against the code at commit 9980760.

**Verified.**

- The loop's stop conditions and the order of steps, read line by line (`agent-loop.ts:111-660`).
- No turn, token, time or cost limit and no repeat detector in `agent` or `coding-agent`. A search of all of `packages/` and `apps/` found only durable's `maxTurns`.
- No abort check between turns in the loop.
- Parallel tools with no cap. Retry numbers. Compaction numbers 16,384 and 20,000. Keep-warm numbers 90%, USD 0.05, 60 and 30 minutes.
- More than 40 file:line references, opened.

**Fixed.**

- "3 tries" for API errors is 3 retries, so up to 4 calls.
- Added: durable has an optional turn limit; Pi's adapters honour abort; there are two token estimators.
- Reworded the trap about abort and compaction.

**Still unverified.**

- Anything that needs a run, such as the abort and compaction race.
- "About twenty providers" for overflow texts was not counted.
- Which models accept mid-conversation system messages.
- The line counts "about 6,100" and "about 10,000" for the session layer.
