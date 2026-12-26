# Reader 3: Pi durable and env

Subagent `a2ff9cbab90751be7`, general-purpose, model sonnet, started 2026-12-26T13:14Z. A record: what it was asked and what it reported. Its claims are its own.

## Task

You are reader "pi-durable" of a code study. First read the common brief and follow it exactly:
/private/tmp/claude-501/s/781780594912/scratchpad/reader-brief.md

Your chapter file (write only this one):
~/Desktop/Men-Gen Workspace/men-gen/.claude/worktrees/agent-5-harness-requirements-924779/docs/frontend-engine/harness-study/pi-durable.md

Your part of Pi (under ~/Desktop/Men-Gen Workspace/harness-references/pi):
- packages/durable (the saved conversation, task and document runtime: src/harness, storage, session, tools, env, tool-search, testing).
- packages/env (remote execution environments over SSH).
- packages/telemetry and packages/evals.

Questions you must answer:
1. What is durable for? How is it different from the coding-agent's own loop in packages/agent? Who uses it (search for its imports)? How mature is it (tests, docs, version, TODOs)?
2. Saved tasks: the task graph and scheduler, how a run survives a crash and resumes, what is saved after each step, exactly-once or at-least-once for tool calls, how a half-finished tool call is treated.
3. Storage: what backends, one process or many, concurrency.
4. Compaction, prompt building and tool handling inside durable, only where it differs in an important way.
5. env: how tools run on another machine, the protocol, what a sandbox would need to run it.
6. telemetry and evals: what is traced, with which shapes; how they evaluate without paid calls.
7. For our build (stop at screen 40 and continue, many workers, a build log): should we use durable, copy its design, or ignore it?

Other readers cover the loop in packages/agent, the tools, the server app apps/roam, and the model layer packages/ai.

## Report

Chapter written (295 lines): ~/Desktop/Men-Gen Workspace/men-gen/.claude/worktrees/agent-5-harness-requirements-924779/docs/frontend-engine/harness-study/pi-durable.md

Verdict: copy the durable design into a smaller Postgres-backed version of our own; do not build on the package yet. Telemetry and evals: idea only. pi-env: leave.

Five things to take or learn:
1. Commit the intent, run the effect, commit the outcome. Each tool declares `replay: safe|unsafe` (default unsafe); an interrupted unsafe call returns to the model as "may have partially run" with its saved partial output.
2. A task record with checkpoint, status, `restarts` counter (limit 5), and a fault if a phase returns without changing its checkpoint. This stops crash loops and silent spinning.
3. Sleeping and waiting tasks hold no process and wake by time, signal or child tasks (fits the "Build backend" button and approvals).
4. Prompt and tool changes are appended as deltas rather than rewriting the system prompt, so the prompt cache survives.
5. The `ExecutionEnv` interface, one per conversation, is the seam for a sandbox and a per-worker folder guard.

Three biggest weaknesses:
1. No concurrency cap, queue, rate limit, cost budget or folder guard, and no file versions or git.
2. One writer process, no Postgres backend, and one storage error closes the whole harness.
3. Experimental: breaking changes in 10 releases between 2026-10-01 and 2026-12-25, about 34,500 lines of source plus Chord.

Surprising, or against what people might assume:
- The coding-agent CLI does not use durable; `apps/roam` does.
- Even the built-in `read` is not replay-safe. There is no exactly-once for outside effects, and with SQLite a power failure can lose the newest commits, including an intent record.
- `pi-env` gives remote execution, not isolation: the daemon has the full rights of its user.
- The evals package tests the CLI with paid models, not durable. Offline testing uses the faux provider.

Not checked: nothing was run; storage backends, Session/transaction code and the Rust daemon source were not read line by line (listed in section 8).

