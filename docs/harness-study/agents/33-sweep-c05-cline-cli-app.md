# Sweep C05: Cline CLI app

Subagent `a0303e2aef9a0cb61`, general-purpose, model sonnet, started 2026-12-26T14:18Z. A record: what it was asked and what it reported. Its claims are its own.

## Task

Read /private/tmp/claude-501/s/781780594912/scratchpad/sweep/brief.md and follow it exactly.
Your slice: C05 = Cline's command line app (apps/cli): headless and interactive modes, zen mode, how it runs without a person, approvals, checkpoints.
Manifest: /private/tmp/claude-501/s/781780594912/scratchpad/sweep/manifests/C05.tsv
Earlier chapters: cline-crews.md, cline-engine.md.
Write only: ~/Desktop/Men-Gen Workspace/men-gen/.claude/worktrees/agent-5-harness-requirements-924779/docs/frontend-engine/harness-study/sweep/C05.md and C05.tsv

## Follow-up 1

Resume your task: the network dropped and stopped you, and it is back now. Continue from where you were, by the same brief. Write C05.md and C05.tsv as early as you can (partial is better than nothing), then keep improving them.

Address this before completing your current task.

## Report

C05 done: 267 files, R 56 / S 31 / N 180 (N = screens, wizards, packaging, chat bots). Report 64 lines; files in harness-study/sweep/: C05.md, C05.tsv. Nothing run.
1. Headless can loop forever: a text-only reply is nudged to call submit_and_exit with no cap, no turn limit, timeout off (agents agent-runtime.ts:969-976).
2. A mistake or loop give-up exits 0 and reads "aborted by another client" (run-agent.ts:394-411). Likely, from reading.
3. --zen likely reports failure past 5 s: send_input replies only after the whole turn; run.enqueue was the right call (run-zen.ts:125-152).
4. Hub "busy" counts attached viewers, not running work (hub/client/index.ts:1246-1265), so upgrade can kill unattended runs.
5. Worth copying: record/replay of model traffic (shared/vcr.ts), child start recipe (connectors/base.ts:356-376; kill the process group, theirs kills one PID), never load rules/hooks from the app folder.
Blueprint gap: no rule for how a worker ends (cap nudges; code decides done/failed/cancelled/timed out).

