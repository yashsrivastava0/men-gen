# Reader 7: Cline crews

Subagent `a4941a8940aecae15`, general-purpose, model sonnet, started 2026-12-26T13:17Z. A record: what it was asked and what it reported. Its claims are its own.

## Task

You are reader "cline-crews" of a code study. First read the common brief and follow it exactly:
/private/tmp/claude-501/s/781780594912/scratchpad/reader-brief.md

Your chapter file (write only this one):
~/Desktop/Men-Gen Workspace/men-gen/.claude/worktrees/agent-5-harness-requirements-924779/docs/frontend-engine/harness-study/cline-crews.md

Your part of Cline (under ~/Desktop/Men-Gen Workspace/harness-references/cline):
- sdk/packages/core/src/extensions/tools/team (teams, spawn-agent, delegated and configured agents, persistence, ux-verification).
- sdk/packages/core/src/tasks, cron/, hub/ (server, daemon, client, runtime-host), cloud/, remote/.
- apps/cli/src only as far as needed to show how a run works with no screen (headless), and apps/cline-hub lightly (what it is).

Questions you must answer:
1. Teams and sub-agents: who decides the fan-out (model or code), separate context per worker, shared task board, dependencies between tasks, how results come back, concurrency limits, what stops two writing the same file.
2. Persistence and recovery of a team run.
3. ux-verification: what is it, does it look at a running app?
4. Hub: what it is, how many clients and sessions, authentication, events. Could it serve many customers?
5. Cloud and remote: where work runs, sandboxes, what is in this repository and what is a closed service.
6. For our design (plain code starts one worker per user journey): what to take, what to leave.

Other readers cover the runtime loop, the file tools/context/MCP/plugins, and the model layer.

## Report

Wrote ~/Desktop/Men-Gen Workspace/men-gen/.claude/worktrees/agent-5-harness-requirements-924779/docs/frontend-engine/harness-study/cline-crews.md (250 lines). Verdict: do not copy Cline's crew layer; take a few mechanisms. Nothing was run; all from reading source.

5 things to take or learn:
1. Run record plus queue (priority, delayed retry, heartbeat, a "you were interrupted, inspect first" note on re-run), driven by our code.
2. `finishReason == "error"` arrives as a normal result, not an exception; count it as failure.
3. Batched delta persistence that splits durable events from streaming telemetry.
4. Hub event log: append with a global sequence before fan-out, replay with `sinceSequence` (fits our progress page).
5. `ux_verifier` shape: checklist with IDs in; pass/fail/blocked plus a screenshot per check out.

3 biggest weaknesses:
1. No guard on writes: all workers share one cwd, and we found no lock or stale-write check.
2. The model decides all fan-out; `spawn_agent` can recurse with no depth limit seen; async team runs are capped at 2.
3. Weak result return: the lead gets a one-line notice for async runs and only a 400-character preview on request.

Surprises:
- `ux_verifier` is only a sub-agent with a prompt. We found no browser, phone or simulator driver, and its "do not edit" is words only.
- Retry code exists, but the tool never passes `maxRetries`, so it never runs.
- Recovery re-queues runs, but the rebuilt teammate has an empty conversation and its saved model ID is ignored.
- The hub is a one-user local daemon (one token, no tenants), not a service for many customers; the cloud sandbox itself is closed, only the client is in the repo.

