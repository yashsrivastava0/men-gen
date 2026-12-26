# Sweep C01: Cline runtime, sessions

Subagent `ad3c21340ee7b381d`, general-purpose, model sonnet, started 2026-12-26T14:18Z. A record: what it was asked and what it reported. Its claims are its own.

## Task

Read /private/tmp/claude-501/s/781780594912/scratchpad/sweep/brief.md and follow it exactly.
Your slice: C01 = Cline SDK core: runtime, session, hooks, services.
Manifest: /private/tmp/claude-501/s/781780594912/scratchpad/sweep/manifests/C01.tsv
Earlier chapters: cline-engine.md, models.md.
Write only: ~/Desktop/Men-Gen Workspace/men-gen/.claude/worktrees/agent-5-harness-requirements-924779/docs/frontend-engine/harness-study/sweep/C01.md and C01.tsv

## Follow-up 1

The network dropped for a while. If it stopped you, continue from where you were by the same brief. Write C01.md and C01.tsv as early as you can (partial is better than nothing), then keep improving them.

## Report

C01 done: 162 files, R 77, S 85, N 0. Relevance: 3 = 8, 2 = 24, 1 = 56, 0 = 74. Nothing was run; no commits; only the two files below were written.
Files are in .claude/worktrees/agent-5-harness-requirements-924779/docs/frontend-engine/harness-study/sweep/: C01.md (73 lines), C01.tsv.

Top 5 findings (paths under cline/sdk/packages/, details in C01.md):
1. The 8 MiB image budget keeps the oldest images and drops the newest; I found no downscaling. A model without vision gets placeholder text, so a reviewer could "pass" unseen screens (core/src/session/services/message-builder.ts:1416-1452, shared/src/llms/media.ts:11-12,82-85).
2. Hooks fail open: timeout or bad JSON and the run goes on. Our guards must fail closed (core/src/hooks/subprocess.ts:533-541, hook-file-hooks.ts:433-451).
3. A process supervisor to copy for dev server, bundler and backend: 1-60 s backoff, give up after 5, SIGTERM 5 s then SIGKILL, one queue per instance. Its PID-only liveness check could signal a reused PID (likely) (core/src/services/connectors/connector-supervisor.ts:24-39,89).
4. Stall detection (idle 60 s; final text empty, cut off or "I will now...") exists only as telemetry; our conductor should act on it (core/src/services/telemetry/run-health.ts:12, stall-signals.ts:52-92).
5. No lint/type/build feedback loop and no rate limiter in this slice; both are ours to build. cline-engine.md's "can drop media" is wrong for us.

