# Reader 5: Cline engine

Subagent `af79b9bd8ab19bd88`, general-purpose, model sonnet, started 2026-12-26T13:11Z. A record: what it was asked and what it reported. Its claims are its own.

## Task

You are reader "cline-engine" of a code study. First read the common brief and follow it exactly:
/private/tmp/claude-501/s/781780594912/scratchpad/reader-brief.md

Your chapter file (write only this one):
~/Desktop/Men-Gen Workspace/men-gen/.claude/worktrees/agent-5-harness-requirements-924779/docs/frontend-engine/harness-study/cline-engine.md

Your part of Cline (under ~/Desktop/Men-Gen Workspace/harness-references/cline):
- sdk/packages/agents/src/agent-runtime.ts (about 3,000 lines: read it fully) and index.ts.
- sdk/packages/core/src: runtime/ (host, orchestration, safety and the rest), session/, hooks/, ClineCore.ts, cline-core/, the parts of services/ about sessions, usage and telemetry events.
- sdk/packages/shared/src where the runtime's types, events and session shapes are defined.
- Checkpoints: find how files are snapshotted and restored (checkpoint-hooks.ts and whatever it calls).

Questions you must answer:
1. How the loop runs: turns, streaming, tool execution, completion rules, limits (iterations, mistakes, tokens), abort, a user message during a run.
2. Error handling: retries, consecutive-mistake limits, loop detection, truncated or empty replies, invalid tool calls. Exact numbers.
3. Events: what is emitted, their shapes, can a web page follow a build from them?
4. Sessions: what is saved, when, resume after a crash, fork, restore.
5. Checkpoints: how they work, cost, what they miss.
6. Can sdk/packages/agents be used alone, with our own tools and model, many instances in one process? What would we have to add? Compare its size and clarity honestly.

Other readers cover Cline's tools/context/MCP/plugins, its teams/tasks/hub/cloud, and its model layer (sdk/packages/llms). Do not spend time there beyond what you need.

## Report

File written: ~/Desktop/Men-Gen Workspace/men-gen/.claude/worktrees/agent-5-harness-requirements-924779/docs/frontend-engine/harness-study/cline-engine.md (288 lines, no commit). All findings come from reading code. Nothing was run.

Verdict: rewrite our own small loop, modeled on agents/src/agent-runtime.ts. Do not take core.

Take or learn:
1. Finish-reason rules: cut-off answer (compact once, then nudge at most 3 times in a row), unknown finish (continue once), context overflow (compact and retry once).
2. Provider retry: 3 retries at 1 s, 2 s, 4 s, only when nothing visible was produced, without stacking on the SDK's own retries.
3. A narrow model adapter (stream of typed events) plus steer/queue for user messages during a run.
4. A tool call with no result gets "interrupted" text before the next request, a cheap resume trick. Also copy the 53-line atomic file write.
5. A ScriptedModel fake model drives the loop tests.

Biggest weaknesses:
1. No time, token or cost limit, no turn cap by default, no per-tool timeout (createTool's timeoutMs and maxRetries are never read by the loop), no 3-tries-per-fault. A failing completion guard is asked again with no counter.
2. Likely bugs, untested: the loop warning and mistake guidance are added to core's message store and then overwritten, so the model never sees them. The transcript is written non-atomically, and a broken file reads as empty history.
3. Checkpoints are per user message only. Restore is refused after any commit, which clashes with one commit per task. It leaves new files behind if nothing was untracked at snapshot time.

Surprises:
- agents does work alone, many instances per process, but it imports @cline/llms (about 20 vendor packages).
- Tools run one at a time by default. The documented "default 8" parallel calls does not appear to be applied.
- Every event carries the whole message history, including each streamed text piece.
- Abort does not stop later tools in the same batch.
- max_iterations and mistake_limit exist as stop reasons but are never returned.

