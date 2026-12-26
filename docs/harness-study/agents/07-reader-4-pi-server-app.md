# Reader 4: Pi server app

Subagent `a87be8546959d7cbd`, general-purpose, model sonnet, started 2026-12-26T13:17Z. A record: what it was asked and what it reported. Its claims are its own.

## Task

You are reader "pi-server" of a code study. First read the common brief and follow it exactly:
/private/tmp/claude-501/s/781780594912/scratchpad/reader-brief.md

Your chapter file (write only this one):
~/Desktop/Men-Gen Workspace/men-gen/.claude/worktrees/agent-5-harness-requirements-924779/docs/frontend-engine/harness-study/pi-server.md

Your part of Pi (under ~/Desktop/Men-Gen Workspace/harness-references/pi):
- apps/roam: the server ("Pi Roam": one server with a worker process per session). README, docs/, and especially plugins/subagents, plugins/harness, plugins/runner, plugins/agent-to-agent, plugins/environments, plugins/sessions, plugins/context, and how it is tested or benched (bench/). It is large: read the READMEs first, then the core source of those plugins only. Skip screens, translations and unrelated plugins.
- packages/chord: only enough to explain what the server is built on (objects across processes, documents, jobs, links, store).

Questions you must answer:
1. What is Pi Roam and how mature is it? Is it a product, an experiment, the future of Pi?
2. Subagents: how one is started, its own model, folder, tools and context; how the main agent talks to it, waits, stops it; how many at once; what stops two from editing the same files; does a model or plain code decide?
3. Session workers: processes, start and stop, crash recovery, idle shutdown, what survives.
4. Many users: identity, permissions, isolation between people, machines. Is it multi-customer or one person's server?
5. Events to a web page: how the page follows progress live.
6. For our harness inside a web product: copy, rewrite, idea or leave, part by part. Be honest about how much this drags in (chord, durable, Node version).

Other readers cover packages/agent and coding-agent core, the tools, packages/durable and env, and packages/ai.

## Report

Wrote ~/Desktop/Men-Gen Workspace/men-gen/.claude/worktrees/agent-5-harness-requirements-924779/docs/frontend-engine/harness-study/pi-server.md (247 lines). Reading only, nothing run or committed.

Verdict: do not build on Pi Roam and do not import Chord. Rewrite a few patterns in our own small code.

Take or learn:
1. The "carrier": one stored task per message to a worker, fixed request id, report written in the same commit that ends it (plugins/subagents/tasks.ts). Use it for "start journey worker" and "journey done".
2. One-shot worker with a result schema: its own `reply` tool checked against the schema, asked once more if it forgets (plugins/harness/reply.ts).
3. Per-worker tool allowlist, re-checked when the call runs, not only when the tool is offered.
4. Worker supervisor rules: 60 s start limit, 5 s kill grace, backoff from 1 s to 10 min, idle stop after 5 min; plus a "safe to replay or not" flag on every tool.
5. Live progress on two channels: a small summary per worker for the progress page, a detailed delta stream only for the worker being watched.

Biggest weaknesses:
1. Nothing stops two subagents editing the same files. No folder guard, scheduler, queue or cap; the tool text itself says parallel ones can edit the same files. The only per-file queue does not cover bash.
2. No isolation for a multi-customer product: each session worker is a plain child process of the same OS user, with the server's whole environment copied in (runner/worker-process.ts:154).
3. Far too big for one person: about 340k lines of Roam (without tests and translations), 87k of Chord, 38k of Durable; Node 26.

Surprises:
- "Subagents" are only extra conversations inside one worker process, not processes or worktrees. The model starts them by writing JavaScript; plain code does not decide.
- Stopping the main agent does not stop its subagents.
- Pi Roam calls itself an experimental "agentic operating system", one server per person. It reads like the company's next product, but I found no statement that it replaces the terminal Pi.
- Storage is SQLite, which this repository's rules ban for the Context Engine. The owner needs to say whether that applies to agent 5.

Limits: the clone is shallow (one commit), so age and churn are unknown. Durable internals belong to another reader; section 8 lists what was not read.

