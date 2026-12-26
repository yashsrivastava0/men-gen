# openhands-sdk: the engine (agent step, conversation, events, condenser, critic, goal loop)

Read: `agent/`, `conversation/`, `context/`, `event/`, `critic/` and the listed examples (mostly grepped), at commit a0ff958.

Paths start at `openhands-sdk/openhands-sdk/openhands/sdk/`, except `openhands-tools/`, `openhands-agent-server/` and `examples/`, which start at `openhands-sdk/`.

## 1. In short

- This is one agent in one conversation: a loop, an append-only event log, a context condenser, a stuck detector, and two "try again" loops (critic and goal).
- It is Python, threads and Pydantic. We cannot copy code into a TypeScript harness. We can rebuild the designs.
- Best to take: resource locks for parallel tools, the event log with a derived "view", safe cut points for condensing, and the goal loop with a plain-code evaluator.
- Weakest parts: stuck detection is easy to slip past; the summarizer reads only short previews; there is no folder write guard; no plain-code scheduler for many workers (model-driven fan-out and a server "Projects" feature exist, see the tools and server chapters).
- Verdict: **rewrite** the small pieces, take **ideas** from the big ones, copy nothing.

## 2. What it is for

A *conversation* holds one *agent* (model, tools, prompt), a *workspace* (the folder it works in) and an *event log*. An *event* is one immutable record: a user message, a tool call, a tool result, an error, a summary.

The design idea: **the log is the truth, the model's context is a calculation over it.** Nothing is edited or deleted. Condensing adds an event that says "hide these ids and show this summary". Going back moves a pointer. The calculated list is called the **view**.

The agent does one step at a time. The conversation owns the loop, the limits, pause and stuck checks. This keeps one step simple and lets a server drive the same agent.

## 3. How one request goes through it

1. `send_message` saves a user event. If a step is running, the message waits in an inbox (`conversation/impl/local_conversation.py:2659-2727`).
2. `run` loops (`local_conversation.py:3026`). Each turn: stop if paused or stuck; if finished, ask the stop hooks; check for stuck; call `agent.step`; drain the inbox; apply a waiting pause; check the cost cap, then the iteration cap (`local_conversation.py:3027-3168`).
3. `step` first runs any tool calls that have no result yet (`agent/agent.py:946-955`).
4. It asks the condenser. If the condenser returns a `Condensation`, that is the whole step (`agent.py:983-991`).
5. It calls the model with all tools (`agent.py:1030`).
6. It sorts the answer into one of: tool calls, text, reasoning only, empty (`agent/response_dispatch.py:56-81`).
7. Tool calls: each is parsed and validated, then written as an `ActionEvent`. A bad call becomes an `ActionEvent` plus an `AgentErrorEvent`, so the model sees the mistake (`agent.py:1549-1617`, `1618-1789`).
8. The calls run (section 6.1). Results are written in the order the model asked (`agent.py:484-531`).
9. Text answer: the conversation is `FINISHED` (`response_dispatch.py:268-294`). The `finish` tool does the same, and calls after it in the same answer are thrown away with an error result (`agent.py:273-299`, `512-531`).
10. Empty or reasoning-only answer: the harness adds "use a tool to proceed" and goes on (`response_dispatch.py:296-327`, `408-433`).

```mermaid
flowchart LR
  A[run loop] --> B{paused, stuck, done?}
  B -- no --> C[step: condense?]
  C -- yes --> L[(event log)]
  C -- no --> D[model call]
  D --> E[validate calls]
  E --> F[run with locks]
  F --> L
  L --> V[view] --> C
  L --> A
```

## 4. Against our needs

| Need | has / partly / no | Proof | How good |
| --- | --- | --- | --- |
| N1 loop, streaming, stops, cancel, message while running | has | `local_conversation.py:3026-3168`, `2659-2727`, `4073-4106` | Good; limits are steps (500) and dollars only. No token or wall-clock limit per run found (grep `max_total_tokens\|token_budget\|max_tokens_per_run`, `time_limit\|wall_clock\|max_duration\|run_timeout\|deadline` in `agent`, `conversation`, `settings`; only a remote client wait matched). |
| N2 error repair | partly | `agent.py:1618-1789`, `conversation/stuck_detector.py:376-417` | Bad arguments are handled well. Faults are not counted per fault. **A cut-off text answer is accepted as a finished answer** (`llm/llm.py:1944-1955`, `agent/response_dispatch.py:268-294`; grep `finish_reason` in the whole SDK: only that check and the test fake). A cut-off tool call fails JSON parsing and goes back to the model. |
| N3 several tools at once | has | `agent/parallel_executor.py:79-138` | Good design; default is 1 at a time (`agent/base.py:315-317`). |
| N4 safe when two writes meet | partly | `openhands-tools/openhands/tools/file_editor/definition.py:198-208` | Per-file lock inside one agent only. |
| N5 context, cache, compaction | partly | `llm/llm.py:3427-3456`, `context/condenser/llm_summarizing_condenser.py` | Two cache marks and safe cut points are good; summaries are weak. |
| N6 parallel workers, folder guard | no (locks only) | `agent.py:642-644`, `openhands-tools/openhands/tools/file_editor/impl.py:42-51` | Write limits found: an exact-file list on one editor, and `apply_patch` held inside the workspace root (`openhands-tools/openhands/tools/apply_patch/definition.py:74-83`). No folder rule per worker; the terminal is not limited. |
| N7 pause, resume, versions | partly | `conversation/event_store.py:322`, `local_conversation.py:1101`, `1270` | Conversation history is excellent; files are not versioned. |
| N8 cost | partly | `local_conversation.py:950-965` | Dollar cap over all models of one conversation, counted over its whole life, not per run despite the name (`conversation/request.py:506-515`). Providers are the model-layer reader's part. |
| N9 seeing what happened | partly | `event/base.py:21-41`, `conversation/state.py:275` | Every step is an event with id, time, source. Cost is kept in conversation stats, not on the base event. |
| N12 reviewer that cannot edit | partly | `conversation/goal/judge.py:47-80`, `openhands-tools/openhands/tools/preset/planning.py:130-132` | A judge with no tools, and a read-mostly tool set. The judge sees text only. |
| N14 changes by chat | partly | `local_conversation.py:4198`, `1270`; `tool/tool.py:395` | Side questions, rewind, and tools that end the turn to wait for an answer. No undo of files. |
| N16 testing | has | `testing/test_llm.py:62`, `121` | A scripted fake model that is a real model class. |
| N17 one person can keep it | no | `local_conversation.py` 4543 lines, `agent/acp_agent.py` 5501 | Large, with many features we do not need. |

Not in this part: N10 (skills, MCP, plugins), N11 (sandbox), N13 (web product), N15 (phases).

The `acp_*` files drive an outside agent (Claude Code, Gemini CLI) over the Agent Client Protocol, with its own model and tools (`agent/acp_agent.py:1-15`). Not needed by us.

## 5. What to take

| What | Files | Lines | Verdict | Drags in | Why |
| --- | --- | --- | --- | --- | --- |
| Parallel tools with declared resources and sorted locks | `agent/parallel_executor.py`, `conversation/resource_lock_manager.py`, `fifo_lock.py` | 323 + 117 + 163 | rewrite | threads; in TS a promise queue per key is enough | Small, clear, solves N3/N4 inside one worker |
| Event log plus view | `conversation/event_store.py`, `context/view/view.py` | 526 + 165 | rewrite | one JSON file per event | Resume, audit and replay come for free |
| Safe cut points for condensing | `context/view/properties/` | 430 | idea, then rewrite | provider pairing rules | Stops "tool call without result" errors |
| Condenser triggers and sizing | `context/condenser/llm_summarizing_condenser.py` | 583 | idea | a second model call | Numbers are useful; input to the summarizer is not |
| Stuck patterns and one nudge | `conversation/stuck_detector.py` | 549 | rewrite, smaller and stricter | compares whole objects | Right patterns, weak matching |
| Goal loop with code evaluator | `conversation/goal/policy.py`, `runner.py` | 72 + 354 | rewrite | nothing important | This is our check, review, retry loop |
| Judge prompt and safe parsing | `goal/judge.py`, `goal/prompts.py` | 136 + 59 | idea | | Treats claims without evidence as not done |
| Scripted fake model | `testing/test_llm.py` | 341 | idea | | Offline tests of the loop |
| Critic classes | `critic/`, `agent/critic_mixin.py` | 138 for the mixin | leave | remote classifier service | Problems listed in section 7 |
| `LocalConversation`, `ACPAgent` | | 4543 + 5501 | leave | most of the SDK | Too big |

## 6. How the best pieces work

### 6.1 One batch of tool calls, with locks

The model may return several calls. All events of one answer share a batch id (the model response id).

1. Cut the list after `finish` (`agent.py:273-299`).
2. Remove calls a hook blocked; they get a rejection result (`agent.py:401-408`, `490-508`).
3. Run the rest. With limit 1 or one call: in order. Otherwise a new thread pool of `tool_concurrency_limit` threads (`parallel_executor.py:109-138`). A new pool and lock manager per agent means a sub-agent cannot deadlock its parent.
4. Each tool says what it touches: `declared_resources(action) -> (keys, declared)` (`tool/tool.py:251`).

| Answer of the tool | Lock taken |
| --- | --- |
| `declared=False` (the default) | `tool:<name>`: one call of this tool at a time |
| `declared=True`, no keys | none |
| `declared=True`, keys | those keys |

(`parallel_executor.py:310-323`.)

| Tool | Declares |
| --- | --- |
| file editor, also for reading | `file:<resolved path>` |
| terminal, one shell | `terminal:session`; pooled shells: nothing (`terminal/definition.py:275-284`) |
| grep | nothing (`grep/definition.py:76-86`) |
| glob | nothing with ripgrep, else tool lock (`glob/definition.py:70-81`) |
| sub-agent `task` | nothing (`task/definition.py:185-186`) |

5. Keys are de-duplicated, **sorted**, then locked one by one. Sorting prevents deadlock. Waiting is first come, first served. Timeouts: file 30 s, terminal, browser and MCP 300 s, tool 60 s (`resource_lock_manager.py:21-27`, `95-117`).
6. A tool that throws does not kill the batch: its result is an `AgentErrorEvent` (`parallel_executor.py:275-299`).
7. Results are emitted in call order, not finish order.
8. Two batch rules applied after running:
   - Only one successful "ends the turn" tool (ask the user) counts; a second is replaced by an error (`agent.py:301-336`).
   - A second edit of the same chat message in one batch is refused, and the error quotes the text as the first edit left it (`agent.py:339-374`). Good pattern for two writes from one stale read.

### 6.2 Stuck detection, exact rules

Window: the last **20** events of the active branch, then only those after the last user message (`stuck_detector.py:25`, `83-112`). Thresholds (`conversation/types.py:245-255`):

| Pattern | Rule | Result |
| --- | --- | --- |
| Same call, same result | last **4** actions equal and last 4 results equal (`stuck_detector.py:182-221`) | STUCK |
| Same call, same harness error | streak of **3**: one nudge message. Streak over 3 (the 4th): STUCK (`366-417`) | nudge, then STUCK |
| Monologue | **3** agent messages in a row with no action or result between (`419-444`) | STUCK |
| Alternating A, B, A, B | last **6** actions and 6 results, item i equals item i+2 (`446-484`) | STUCK |
| Context window error loop | returns False, a TODO (`486-495`) | never |

Details worth keeping:

- A streak counts **model answers**, not calls: three parallel failing calls are one try (`250-298`). The window grows to fit wide batches (`223-248`).
- For invalid calls, "same" means the same failing fields and error types (list positions ignored), so rewording a bad value does not reset the count (`300-325`). Custom validator errors are excluded from that shortcut.
- Each stuck streak is nudged once, keyed by the error event id (`393-395`).
- The nudge text names the tool, the count and the error, and says to change approach (`397-417`).
- **After STUCK**: the run loop stops (`local_conversation.py:991-1016`). A plain run does not retry (a goal loop may send a follow-up, `goal/runner.py:73-77`). A new user message sets `IDLE` (`local_conversation.py:2760-2769`). Calling `run` again starts a fresh window (`mark_resumed`, `local_conversation.py:1018-1027`).
- **Iteration cap**: 500 per run (`local_conversation.py:326`). A step is one model call, one batch of waiting calls, or one condensation. At the cap: status `ERROR`, an event with code `MaxIterationsReached`, no retry (`local_conversation.py:3142-3168`). Cost cap works the same, code `MaxBudgetReached` (`3134-3140`).

### 6.3 The event log and rebuilding state

**Base fields**: `id` (UUID), `timestamp`, `source` (user, agent, environment, ...), `parent_id`. Events are frozen and reject unknown fields (`event/base.py:21-41`).

| Group | Types (in `event/`) |
| --- | --- |
| Sent to the model | SystemPrompt, Message, Action, Observation, AgentError, UserRejectObservation, CondensationSummary, Reaction |
| Control | Condensation, CondensationRequest, Pause, Interrupt, ConversationError, ConversationStateUpdate, ConfirmationDecision, MessageEdit |
| Records | HookExecution, LLMCompletionLog, SecurityAnalysis, Token, ACPToolCall, answers to user questions, StreamingDelta |

**Storage**: a folder with `base_state.json` (status, agent config, limits, stats, HEAD) and `events/event-00007-<id>.json` (`conversation/persistence_const.py`). Writes are atomic (`io/local.py:63-68`). Appends take a file lock (30 s) and check a length marker file to notice other writers (`event_store.py:322-386`). A damaged file becomes a stand-in error event and the rest stays readable (`event_store.py:277-320`).

**Base state autosave**: assigning any public field saves the file; inside `with state:` the saves are batched into one (`conversation/state.py:783-836`, `926-956`). Status changes go through one function with a table of allowed moves (`state.py:838-875`). Statuses: idle, running, paused, waiting_for_confirmation, finished, error, stuck, deleting.

**Rebuild on load** (`state.py:631-760`): read base state; list the event file names; repair HEAD if its file is gone; build the view from root to HEAD; check the agent: same class, and tools may only be **added** (`agent/base.py:706-740`).

**Tree**: each event points to its parent. `leaf_event_id` is HEAD. The view is the path root to HEAD. A normal append only adds the new tail; a jump rebuilds (`state.py:516-566`).

**Projection to model messages** (`event/base.py:108-245`): actions of one batch merge into one assistant message; a user message that landed between calls and results is moved after the results; neighbouring user messages merge.

**Pause and interrupt**
- `pause()` returns at once and takes effect when the current step ends; during an async model call the status flips at once but the call still finishes (`local_conversation.py:4049-4071`).
- `interrupt()` cancels the async task mid-call. Calls without a result get a synthetic "interrupted" error, so the history stays valid (`local_conversation.py:4017-4047`). Running tool threads are asked to stop, not killed; late results are dropped from the log (`parallel_executor.py:168-215`).
- After a crash, the **server** writes "a restart occurred before the tool result was recorded" for open calls and sets `ERROR` (`openhands-agent-server/openhands/agent_server/event_service.py:1731-1759`).

**Fork and rewind**: `fork` copies all events, or one branch up to an event, into a new conversation with a new id; cost counters reset by default. `navigate_to` moves HEAD inside one conversation (`local_conversation.py:1101-1294`). Neither touches files: the fork uses the same workspace.

### 6.4 Condensing

**When** (checked before every model call):

| Reason | Trigger | Strength |
| --- | --- | --- |
| Request | the model said "context too long" or "history malformed", or `condense()` was called (`agent.py:1072-1115`) | hard: must succeed |
| Tokens | tokens over min(configured `max_tokens`, model input limit) (`llm_summarizing_condenser.py:119-138`) | hard |
| Events | more than `max_size` = **240** events (`575-582`; the GPT and Gemini presets use 80, `openhands-tools/openhands/tools/preset/gpt5.py:61`, `gemini.py:83`) | soft: if it cannot, carry on |

**How much**: request: keep half the events. Events: keep about 120. Tokens: cut to half the limit. With several reasons, the strictest wins (`283-341`).

**What is kept**: the system prompt and the first `keep_first` events (4 in the default agent), then the summary, then the newest tail. The cut ends move forward to the next *safe index*. Rules for safe indexes (`context/view/properties/`):
- never split the calls of one model answer;
- never separate a call from its result;
- never split a chain that starts with a signed thinking block;
- keep only the first result per call.

**Guards**: refuse if the range holds only older summaries (it would free nothing); refuse if under 10 % of events would go. A hard failure falls back to a reset: summarize everything after the system prompt, up to 5 tries, each shortening the event strings to 0.8 (`375-425`).

**Output**: a `Condensation` event with `forgotten_event_ids`, `summary`, `summary_offset` (`event/condenser.py:11-97`). The log keeps everything. The summary prompt asks for user goals, task ids, done, pending, code state, tests, changes, version control (`context/condenser/prompts/summarizing_system.j2`).

**Prompt cache**: two marks only: the fixed part of the system prompt, and the last user or tool message (`llm/llm.py:3427-3456`). The system prompt has a second, unmarked block for per-conversation text: repo, skills, secret names, memory, date (`agent/base.py:535-558`). A condensation keeps the fixed block cached; everything after the cut is new text and is paid again. The condenser does not look at cache state when choosing when to cut.

**Memory across sessions**: optional `MEMORY.md` files (user and project), put in the prompt, capped at 6000 characters, oldest lines dropped first (`context/memory.py:24-106`).

### 6.5 The goal loop (and the critic)

**Goal loop, judge form** (`goal/controller.py`, `runner.py:269-354`): run the agent; then one call to a second model with the objective and the whole transcript minus the system prompt. It must answer `{score, complete, missing}`. The prompt says to treat unverified claims as not done (`goal/prompts.py:6-21`). An unreadable answer counts as not complete (`goal/judge.py:99-136`). If not complete, send "audit N, outstanding: ..., look at the real workspace again" (`prompts.py:46-52`). Cap: **10** rounds. Result: `complete` or `capped`.

**Goal loop, code form** (`goal/policy.py`, `runner.py:88-182`): you pass a function:

```
evaluate(ctx) -> Complete(value) | Continue(feedback) | Stop(reason)
ctx = { conversation, stop_reason: finished|stuck|iteration_limit,
        round, remaining_followups, attempt_events }
```

`attempt_events` are only the events of this try. Default follow-ups: 9. The loop stops itself on: user pause, a new user message, a rewind, a question waiting for the user, the cost cap, an error. That race checking is the part worth copying.

**Could this be our reviewer that cannot edit?** The shape yes, the content no.
- Yes: the judge is one call with no tools, so it cannot edit. The code form lets our evaluator run `check`, take screenshots, call a separate vision reviewer and return `Continue(findings)` with a cap of 3.
- No: the judge sees only the worker's transcript. Images become `[Image: N URLs]` (`llm/message.py:610-621`, used at `judge.py:94`). It does not open files or screens. The transcript is built from the raw branch, not the condensed view (`runner.py:337-341`), so it can grow past the model limit.
- A second shape: a reviewer agent with read tools only. The planning preset gives grep, glob and an editor that can view any file but write only `PLAN.md` (`preset/planning.py:130-132`, `planning_file_editor/impl.py:30`).
- Example 31 is not this: its "critique agent" is a full default agent with all tools that writes a score file (`examples/01_standalone_sdk/31_iterative_refinement.py:434-447`).

**Critic**: `evaluate(events, git_patch) -> CriticResult(score 0..1, message)`. It runs on `finish` (and text answers), or on all actions. With refinement on, a score under **0.6** sends a follow-up, at most **3** times (`critic/base.py:35-52`, `agent/critic_mixin.py:76-138`). The counter is saved in the conversation state.

## 7. Weak spots and traps

| Trap | Proof | What we do instead |
| --- | --- | --- |
| Two calls are "the same" only if the model's text before them is also equal. A model that words each call differently escapes the 4x and 6x rules. | `stuck_detector.py:514-519` | Compare tool name and arguments only |
| A failing command or test is a normal result, not a harness error, so the 3-strike rule does not apply. Only identical output (4x) catches it; a changing duration breaks the match. | `stuck_detector.py:286-289`, `522-531` | Count tries per fault: tool, file, normalized error |
| Some harness nudges are saved with `source="user"` (malformed call, content filter), which resets the stuck window. Only the step cap (500) stops such a loop. | `agent.py:1039-1070`, `stuck_detector.py:91-100` | Never mark harness text as the user |
| **The summarizer gets `str(event)`, not the event.** An action shows up to 500 characters of thought and the action class name, no arguments. Results and messages, **including the user's**, are cut at 500 (`event/llm_convertible/message.py:125-140`). | `llm_summarizing_condenser.py:253`, `event/llm_convertible/action.py:183-195`, `observation.py:83-92` | Give the summarizer paths, arguments, outcomes |
| An older summary has no own `__str__`, so the next round sees only its first 497 characters. | `event/base.py:83-101`, `event/condenser.py:121-133` | Pass the old summary in full. Better: keep a file list in code |
| A text answer cut off by the output limit ends the run as finished. | `llm/llm.py:1944-1955`, `response_dispatch.py:268-294` | Read the stop reason; ask it to go on |
| The critic is always called with `git_patch=None`, so `AgentFinishedCritic` and `EmptyPatchCritic` always score 0 inside the loop. | `critic_mixin.py:63-66`, `critic/impl/empty_patch.py` | Pass real evidence |
| A critic that crashes returns nothing and the work counts as finished. | `critic_mixin.py:72-74`, `108-111` | A failed review is "not reviewed" |
| The refinement counter is never reset (grep for its key: only read and increment). After 3, later tasks in that conversation get none. | `critic_mixin.py:98-131` | Count per task |
| Without the server's repair, open tool calls are **run again** on the next step. A crash during a command repeats it. | `agent.py:946-955` | Mark open calls as unknown; never rerun blindly |
| Locks live inside one agent. Two sub-agents or workers can write one file together. The shell ignores file locks. | `agent.py:642-644`, `terminal/definition.py:282-284` | One project-wide write guard by folder |
| Interrupt cannot kill a tool thread; it can finish writing after the log says cancelled. | `parallel_executor.py:171-182`, `201-215` | Kill the process tree; then check the disk |
| Events reject unknown fields, so older code may fail on newer logs; such a file shows as a stand-in. | `event/base.py:24`, `event_store.py:264-275` | Version the format |
| Rewind and fork move the conversation, not the files. | `local_conversation.py:1270-1294` | Git commit per task; rewind both |
| One person, one chat assumptions: confirmation waits, hooks, inbox, state lock, visualizer. Much of the 4543 lines is this. | `local_conversation.py` | Our workers are jobs started by code |

**Carry over to TypeScript**

| Carries over | Python only |
| --- | --- |
| log as truth, view as calculation | `FIFOLock`, thread ids, `contextvars` (use async queues) |
| declared resources, sorted lock keys | autosave through `__setattr__` (use an explicit `save()`) |
| batch ids and safe cut points | Pydantic discriminated unions (use Zod and tagged types) |
| stuck patterns, one nudge, then stop | dropping the state lock around I/O so the event loop can run |
| evaluator returning Complete, Continue, Stop | thread cancel tokens (use `AbortSignal` and process kill) |
| scripted fake model | |

## 8. Not read, not checked

- `conversation/impl/remote_conversation.py`, `request.py`, `resolution.py`, `secret_registry.py`, `title_utils.py`: not read.
- The async loop (`_arun`) and `astep`: compared only in parts. Its limit handling may differ in edge cases.
- `agent/utils.py` argument repair, `stream_context.py`, `event/resume_transcript.py`: only the header or the searched lines.
- `context/agent_context.py` and prompt sections: skimmed.
- Hooks (`hooks/`): only where the run loop calls them.
- `critic/impl/api/client.py`, `taxonomy.py`: not read. What the remote critic model is: not checked.
- Examples 14, 20, 24, 31, 45, 48, 50, 54, 55: grepped, not read in full. Nothing was run.
- Retries, fallback and providers (`llm/`), tools, sub-agents, skills, server, sandboxes: other readers.

## 9. Checked

A second reader tried to disprove this chapter by reading the code. Nothing was run.

**Held up:** stuck window 20 and thresholds 4 / 3 / 3 / 6; same-call matching includes the model's thought; 500-step default; default tool concurrency 1; lock keys and timeouts; condenser triggers, sizes and the 10 % guard; the summarizer gets `str(event)` with 500-character previews; the critic gets `git_patch=None`, a critic crash passes, the refinement counter is never reset; open tool calls are run again on the next step; goal caps (10 rounds, 9 follow-ups). More than 20 file:line references opened.

**Fixed:** `apply_patch` is a second write limit (the tools chapter said so, this one did not); a cut-off answer is not just "not found", it is accepted as finished; user messages are also cut to 500 in summaries; the dollar cap is lifetime, not per run; `pause()` does not block; 240 events is not the limit in the GPT and Gemini presets; "nothing schedules many workers" was too wide.

**Not verified:** the async loop's limit handling; the projection rules in `event/base.py:108-245` beyond the opening; fork and `navigate_to` behaviour beyond their signatures.
