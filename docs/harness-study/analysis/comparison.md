# Pi, Cline and OpenHands side by side

One verdict for each need in [00-needs.md](00-needs.md). The evidence is in the eleven chapters. Nothing was run: every line rests on reading code.

Paths are relative to the `harness-references` folder.

| Short | Means |
| --- | --- |
| `PI/` | `pi/packages/` |
| `CL/` | `cline/sdk/packages/` |
| `OH/` | `openhands-sdk/openhands-sdk/openhands/sdk/` |

## 1. The three in one table

| | Pi | Cline | OpenHands SDK |
| --- | --- | --- | --- |
| Language | TypeScript | TypeScript | Python |
| Built for | one person at a terminal, plus a young server app | one person in an editor or terminal | one trusted owner of a server |
| Loop size | 2,159 lines, 4 files | 2,979 lines, 1 class | spread over large files (one is 4,543 lines) |
| What is around it | session class of 4,673 lines | a much larger "core" | agent server of 48,875 lines |
| Best at | small clean parts, model layer | recovering from bad model answers | safety rules and saved history |
| Worst at | no limits of any kind | two features look stronger than they are | large, and a language we would not use |

## 2. Winner for each need

| Need | Best source | In one line |
| --- | --- | --- |
| N1 agent loop | **Pi** | small, clean, and every rule of ours can hang on a hook |
| N2 error repair | **Cline** (recovery), **OpenHands** (repeats) | nobody counts tries per fault |
| N3 tools | **Pi** | swappable file access and a tool set per session |
| N4 file editing | **Pi**, with one fix | its loose matching can change text silently |
| N5 context | **Pi** | keeps the start of the request unchanged, so the cache works |
| N6 parallel workers | **nobody** | only loose pieces exist |
| N7 pause, resume, versions | **Pi durable** (the design) | file versions are weak everywhere |
| N8 models | **Pi** library, **OpenHands** backup list | nobody limits rate or pauses |
| N9 seeing what happened | **OpenHands** | numbered events a page can replay |
| N10 skills, MCP, plugins | **Pi** | name first, content when needed |
| N11 running the app | **OpenHands** (container rules) | nobody shows an app preview |
| N12 looking and tapping | **nobody** | no phone at all; one report shape worth copying |
| N13 inside a web product | **nobody** | none has customers |
| N14 changes by chat | **nobody** | chat can be rewound, files cannot |
| N15 frontend then backend | **nobody** | |
| N16 testing without paid calls | **Pi** | its fake model also fakes the cache |
| N17 one person can keep it | **Pi** | smallest parts |

## 3. Need by need

### N1 Agent loop: Pi

- **Pi:** turns, streaming, cancel, user messages mid-run, and hooks before and after each tool and turn. No limit on turns, tokens, money or time (`PI/agent/src/agent-loop.ts:186-322`).
- **Cline:** good stop and steering rules; turn cap off by default; no cost limit. Tools still start after a cancel (`CL/agents/src/agent-runtime.ts:2378-2408`).
- **OpenHands:** the only one with a turn limit on by default (500 steps), plus an optional dollar cap. The cap counts the whole life of a conversation, not one run.

### N2 Error repair: Cline for recovery, OpenHands for repeats

- **Cline:** retries a failed model call only if nothing visible was produced yet (`CL/agents/src/agent-runtime.ts:1308-1336`); continues once after an unknown ending; on a cut-off answer it shrinks history, then nudges up to 3 times.
- **Pi:** never runs tool calls from a cut-off answer (`PI/agent/src/agent-loop.ts`, `failToolCallsFromTruncatedMessage`), and repairs wrong argument types. Keep both.
- **OpenHands:** stops repeats: same call and result 4 times, same harness error 3 times, A-B-A-B over 6 (`OH/conversation/types.py:245-257`). Easy to evade, because the model's own words are part of "the same".
- **Nobody** counts "3 tries for this fault". We write it.

### N3 Tools: Pi

- **Pi:** `read`, `write`, `edit` take a replaceable file-access object (`PI/coding-agent/src/core/tools/write.ts:26-31`). That is where a folder guard goes. Easy tool sets per worker.
- **OpenHands:** each tool can name what it touches, so two calls on one file wait (`OH/agent/parallel_executor.py:305-323`). Take this idea.
- **Cline:** good output limits and shell handling; no real folder guard (absolute paths pass).
- **None** has `check`, `look`, `tap`, `request` or `find_image`.

### N4 File editing: Pi, with one fix

- **Pi:** exact replace, several edits in one call, keeps line endings, clear errors, one write queue per file. **The trap:** if the exact text is not found it matches loosely, then writes the touched lines from the cleaned copy. Curly quotes, `…` and long dashes turn into plain characters (`PI/coding-agent/src/core/tools/edit-diff.ts:77-100`, `:355-400`). Our app text must stay exact.
- **Cline:** the only TypeScript patch format (`apply_patch`). Its loosest match takes the first block that is only 66% alike.
- **OpenHands:** refuses a text that appears twice and shows the line numbers; writes safely.
- **Nobody** refuses a write when the file changed since it was read. We add that.

### N5 Context, cache, compaction: Pi

- **Pi:** sends only what changed in the prompt, so the cached start survives; summarizes old history at a set size and never cuts between a tool call and its result; reports cache misses.
- **Cline:** a good no-model fallback summary. Its system prompt carries the date and folder, which can break a shared cache.
- **OpenHands:** clean cut rules; but its summary writer sees only 500-character previews, and not the tool arguments.
- **Nobody** starts one worker first to warm the cache.

### N6 Parallel workers: nobody

- **Pi:** many agents can run in one process. Its server app (Roam) starts helpers with no limit, the model decides, and they can overwrite each other.
- **Cline:** a good run queue with priority and delayed retry (`CL/core/src/extensions/tools/team/multi-agent.ts:1214-1265`); teams limited to 2 at once; no write guard.
- **OpenHands:** locks live inside one agent only; an experimental "Projects" mode lets a model steer workers in separate git copies.
- **No plain-code conductor, no folder ownership, no shared rate limit anywhere.**

### N7 Pause, resume, versions: Pi durable, as a design

- **Pi durable:** writes what it is about to do, does it, writes what happened; each tool says whether it is safe to run again (default: no). Best crash story. The package is experimental and changes often.
- **OpenHands:** an event log that survives damage, and a clean repair of half-done tool calls after a restart.
- **Cline:** git snapshots per user message. They miss files and refuse to restore after a commit. Do not copy.
- **For versions of the app:** none helps much. One git commit per task, undo by revert, is ours.

### N8 Models: Pi library, OpenHands backup list

- **Pi:** own adapters for the major vendors, moves a conversation to another model cleanly, counts cached and uncached tokens. Retries 0 times unless told.
- **OpenHands:** the only built-in backup list (`OH/llm/fallback_strategy.py`).
- **Cline:** the most repairs, and retries stacked in four layers.
- **Nobody** has a shared rate queue or a "pause and keep everything" state. Details in [models.md](models.md).

### N9 Seeing what happened: OpenHands

- **OpenHands:** every step is a numbered saved event; a page reconnects and asks for "everything after number N" (`openhands-sdk/openhands-agent-server/openhands/agent_server/session_socket.py:464-515`).
- **Cline:** the same idea in its local hub.
- **Pi:** events carry time, tokens and cost.
- **None** writes our one line per step, or a fault report.

### N10 Skills, MCP, plugins: Pi

- **Pi:** a skill is a folder; the model sees name and description, reads the rest when needed. MCP tools are hidden from the model by default: switch that for look and tap.
- **OpenHands:** same, plus rules that appear when a matching file is touched.
- **Cline:** same for skills; every MCP tool is loaded up front.

### N11 Running the app: OpenHands rules

- **OpenHands:** in one of its modes, one container per conversation with memory and CPU limits, health wait, clean-up of left-over containers, idle stop.
- **Pi, Cline:** by default the shell runs on the machine, with its secrets in the environment.
- **None** serves a preview of the app that was built.

### N12 Looking and tapping: nobody

- **OpenHands:** a web browser tool that clicks numbered elements. No touch, no phone size, no console.
- **Cline:** a reviewer sub-agent: checklist in, pass, fail or blocked out, with screenshots (`CL/core/src/extensions/tools/team/ux-verification.ts`). It has no browser driver and it is allowed to edit. Copy the shape, not the code.
- **Pi:** a tool can return a picture to the model.

### N13 to N15: nobody

- **Many customers:** OpenHands is closest (a lease that stops two servers writing one run), but has no users and no build queue.
- **Changes by chat:** all three can take a message mid-run. None keeps every screen consistent or undoes files.
- **Frontend then backend:** none. Pi durable's "sleeping task that waits for a person" fits the **Build backend** button.

### N16 and N17: Pi

- **Pi:** a fake model with scripted answers and a simulated cache, part of the library (`PI/ai/src/index.ts:41`).
- **OpenHands:** a similar fake model. **Cline:** a fake in its loop tests, and record and replay of calls.
- **Size:** Pi's loop is small enough to read whole. Cline's core and OpenHands' server are products of their own.

## 4. The traps that would hurt us most

| Trap | Where | What we do |
| --- | --- | --- |
| Loose edit matching changes app text silently | Pi | refuse, and show the real lines |
| Nothing stops an endless loop | Pi | limits and repeat check in code |
| The loop warning seems never to reach the model | Cline | deliver every harness message through one path |
| No real folder limit: an absolute path or a shell gets through | all three | check the real path inside the write tool |
| Shell has no default timeout and inherits API keys | Pi | our own shell: timeout, clean environment |
| Retries stacked in several layers | Cline | one owner for each failure |
| Six workers hit a rate limit and retry together | all three | one shared queue with random delay |
| Restore points miss new files | Cline | git commit per task |
| The summary writer loses what was done | OpenHands | code builds the file list itself |
