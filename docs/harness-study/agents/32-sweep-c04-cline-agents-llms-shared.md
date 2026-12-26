# Sweep C04: Cline agents, llms, shared

Subagent `a5fadfe1d86821142`, general-purpose, model sonnet, started 2026-12-26T14:18Z. A record: what it was asked and what it reported. Its claims are its own.

## Task

Read /private/tmp/claude-501/s/781780594912/scratchpad/sweep/brief.md and follow it exactly.
Your slice: C04 = Cline SDK packages outside core: the agents loop, llms (model providers), shared, sdk examples and scripts.
Manifest: /private/tmp/claude-501/s/781780594912/scratchpad/sweep/manifests/C04.tsv
Earlier chapters: cline-engine.md, models.md.
Write only: ~/Desktop/Men-Gen Workspace/men-gen/.claude/worktrees/agent-5-harness-requirements-924779/docs/frontend-engine/harness-study/sweep/C04.md and C04.tsv

## Follow-up 1

Resume your task: the network dropped and stopped you, and it is back now. Continue from where you were, by the same brief. Write C04.md and C04.tsv as early as you can (partial is better than nothing), then keep improving them.

Address this before completing your current task.

## Report

C04 done: 274 files, R 100 / S 65 / N 109 (no test files in the manifest). Nothing was run; "likely" means from reading only.
Files, in docs/frontend-engine/harness-study/sweep/: C04.md and C04.tsv.
1. (likely) The 8 MiB image budget fills oldest first, so the NEWEST screenshot is dropped. Our `look` worker must drop old images first; images in error results are also not shown as images.
2. The loop ignores a tool's own timeout and retry settings and puts no cap on parallel tool calls; our runner must enforce all three.
3. Tool calls are emitted only once whole and I saw no stream idle timeout outside Ollama, so a large file write is silent; we need our own per-worker watchdog.
4. Guards are weak: a hook "cancel" ends the whole run, hooks fail open, two shipped guard examples read the wrong fields, and (likely) the SDK runs a repository's own hooks without a trust check.
5. Earlier chapters: cline-crews.md:178 is wrong (the code does reject pass/fail without a screenshot, though not a made-up artifact ID); models.md:111 is incomplete (Cline's Anthropic cache mark does not follow a tool loop; a request-level mark may cover it).

