# Reader 1: Pi engine

Subagent `afad3d62b71a757e5`, general-purpose, model sonnet, started 2026-12-26T13:11Z. A record: what it was asked and what it reported. Its claims are its own.

## Task

You are reader "pi-engine" of a code study. First read the common brief and follow it exactly:
/private/tmp/claude-501/s/781780594912/scratchpad/reader-brief.md

Your chapter file (write only this one):
~/Desktop/Men-Gen Workspace/men-gen/.claude/worktrees/agent-5-harness-requirements-924779/docs/frontend-engine/harness-study/pi-engine.md

Your part of Pi (under ~/Desktop/Men-Gen Workspace/harness-references/pi):
- packages/agent/src (all of it: agent-loop.ts, agent.ts, types.ts, stream-fn.ts, proxy.ts). Read fully.
- packages/coding-agent/src/core: the session runtime around the loop (agent-session*.ts), system-prompt.ts, compaction/, session-manager.ts, cache-warmer.ts, cache-stats.ts, usage-totals.ts, messages.ts, event-bus.ts, sdk.ts.
- packages/coding-agent/docs: how-pi-works.md, compaction.md, sdk.md, session-format.md (check them against the code, docs can be old).

Questions you must answer:
1. Exactly how the loop runs: turns, streaming, tool execution (parallel or not), stop conditions, turn/token limits (is there ANY?), abort, steering and queued messages, hooks around model and tool calls.
2. What happens on errors: model API errors and retries, tool errors, invalid tool arguments, truncated replies, context overflow. Is there anything that stops endless repeating?
3. How context is built and kept: system prompt parts, what is cached and how the prefix stays the same, compaction (when, what is kept, numbers), token counting.
4. How sessions are saved, resumed, branched.
5. Can this loop be used alone as a library, with our own tools and our own model function, many instances in one process? What would we have to add?

Other readers cover Pi's tools and extensions, the durable package, the server app, and the model layer (packages/ai). Do not spend time there beyond what you need to explain the loop.

## Report

File written: ~/Desktop/Men-Gen Workspace/men-gen/.claude/worktrees/agent-5-harness-requirements-924779/docs/frontend-engine/harness-study/pi-engine.md (299 lines). Nothing was run; all of it is from reading the code.

Verdict: copy the small loop (`agent-loop.ts`, `agent.ts`, `types.ts`, about 2,100 lines). Write our own thin session layer. Do not take `AgentSession` (4,673 lines, built for one terminal user).

Take or learn:
1. The loop with its hooks. Our limits, folder guard, check-after-edit and "done" gate fit into `finishTurn`, `beforeToolCall`, `afterToolCall` and `followUp`.
2. Every tool call gets a result. Arguments are coerced and validated, and a reply cut off at the output limit has all its tool calls refused.
3. The retry and overflow classifiers: 3 tries at 2, 4 and 8 s, and one compact-and-retry for overflow.
4. Compaction: trigger at window minus 16,384 tokens, keep about 20,000, never cut at a tool result, update the earlier summary, and let code append the file lists.
5. Stable prompt prefix: named sections, changes appended as patches, plus a small cache-miss detector worth copying.

Biggest weaknesses:
1. No turn, token, time or cost limit and no repeat detector. A model that keeps failing can loop forever.
2. The loop alone has no retry, compaction or saving.
3. Recovery details: retry has no jitter (bad for parallel workers), and a failed validation echoes all arguments back to the model, which for `write` is a whole file.

Surprises:
- The loop never checks abort between turns. It depends on our model function returning `aborted`.
- In parallel mode, tool results are recorded only after the whole batch finishes, so a crash can leave files written but not recorded.
- Cache keep-warm is on by default ("idle" mode). It keeps one session's cache alive and does not do our "warm one worker first".
- From reading only: `AgentSession.abort()` might still let a new compaction call start afterwards.

