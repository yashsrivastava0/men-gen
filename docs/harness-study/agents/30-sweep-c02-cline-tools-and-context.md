# Sweep C02: Cline tools and context

Subagent `a58f78675766a10ff`, general-purpose, model sonnet, started 2026-12-26T14:18Z. A record: what it was asked and what it reported. Its claims are its own.

## Task

Read /private/tmp/claude-501/s/781780594912/scratchpad/sweep/brief.md and follow it exactly.
Your slice: C02 = Cline SDK core: extensions (tools, context/compaction, mcp, plugins, skills, config), settings, types.
Manifest: /private/tmp/claude-501/s/781780594912/scratchpad/sweep/manifests/C02.tsv
Earlier chapters: cline-tools.md.
Write only: ~/Desktop/Men-Gen Workspace/men-gen/.claude/worktrees/agent-5-harness-requirements-924779/docs/frontend-engine/harness-study/sweep/C02.md and C02.tsv

## Follow-up 1

The network dropped for a while. If it stopped you, continue from where you were by the same brief. Write C02.md and C02.tsv as early as you can (partial is better than nothing), then keep improving them.

## Report

C02 done: 108 files, R 96, S 12, N 0. Only these two files were written (C02.md is 100 lines); nothing run, no commits.
~/Desktop/Men-Gen Workspace/men-gen/.claude/worktrees/agent-5-harness-requirements-924779/docs/frontend-engine/harness-study/sweep/C02.md
~/Desktop/Men-Gen Workspace/men-gen/.claude/worktrees/agent-5-harness-requirements-924779/docs/frontend-engine/harness-study/sweep/C02.tsv
Top findings (paths under cline/sdk/packages/core/src/ unless marked):
1. Likely bug: after compaction, files edited with `apply_patch` drop off the "modified files" list (extensions/context/compaction-shared.ts:417-449). Take changed files from disk, not chat.
2. The summary model sees only the first 2,000 characters of each tool result (compaction-shared.ts:35, :86-91), so errors at the end of long output are lost.
3. Likely: a command that exits normally leaves background children running (extensions/tools/executors/bash.ts:1049-1096). Metro started with `&` would leak its port.
4. cline-crews.md 6.6 is wrong: passed or failed checks do require a screenshot (cline/sdk/packages/shared/src/ux-verifier.ts:26-29), but nothing checks that it exists.
5. A failure counter worth copying for our 3 tries: 5 in a row, reset on success, cancelled and stale calls not counted (extensions/plugin/plugin-registry.ts:1126-1135, :1199-1263).

