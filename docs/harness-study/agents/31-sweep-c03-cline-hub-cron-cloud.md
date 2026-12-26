# Sweep C03: Cline hub, cron, cloud

Subagent `a9ba630747749b438`, general-purpose, model sonnet, started 2026-12-26T14:18Z. A record: what it was asked and what it reported. Its claims are its own.

## Task

Read /private/tmp/claude-501/s/781780594912/scratchpad/sweep/brief.md and follow it exactly.
Your slice: C03 = the rest of Cline's SDK core: hub (server), cron, cloud, tasks, auth, remote, scripts, examples, docs and package config.
Manifest: /private/tmp/claude-501/s/781780594912/scratchpad/sweep/manifests/C03.tsv
Earlier chapters: cline-crews.md.
Write only: ~/Desktop/Men-Gen Workspace/men-gen/.claude/worktrees/agent-5-harness-requirements-924779/docs/frontend-engine/harness-study/sweep/C03.md and C03.tsv

## Follow-up 1

Resume your task: the network dropped and stopped you, and it is back now. Continue from where you were, by the same brief. Write C03.md and C03.tsv as early as you can (partial is better than nothing), then keep improving them.

Address this before completing your current task.

## Report

C03 done: 124 files, R 65, S 56, N 3. Files: `~/Desktop/Men-Gen Workspace/men-gen/.claude/worktrees/agent-5-harness-requirements-924779/docs/frontend-engine/harness-study/sweep/C03.md` and `C03.tsv`. Nothing was run or committed. No mobile or lint-feedback code in this slice.
1. On run timeout the hub calls `abort` without waiting and the queue takes the next run, so old and new can overlap (likely, from reading). We hand folders on only after the old worker has really stopped.
2. Progress events must carry state only: a code comment reports a 25 GB hub process when events carried the transcript; its event log also needed a byte cap.
3. The server needs crash and lock safety the blueprint lacks: ignore abort rejections, and one conductor per project held by an OS lock (Cline's fails open; ours should refuse to start).
4. Never resend a call whose outcome is unknown (Cline's hub client resends once by default), and a rejected shared key should pause the build once, not be retried by every worker.
5. Traps not to copy: reclaimed work has no attempt cap (can loop), age-based folder locks can be stolen, the symlink check can be passed by a broken link, and replay is silent when old events were pruned (the last three and the loop are from reading).

