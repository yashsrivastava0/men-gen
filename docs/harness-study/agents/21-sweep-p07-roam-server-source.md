# Sweep P07: Roam server source

Subagent `a68980d0ea684f062`, general-purpose, model sonnet, started 2026-12-26T14:10Z. A record: what it was asked and what it reported. Its claims are its own.

## Task

Read /private/tmp/claude-501/s/781780594912/scratchpad/sweep/brief.md and follow it exactly.
Your slice: P07 = Pi Roam's own source (apps/roam/src, bench, scripts): server, workers, plugin host, testing harness.
Manifest: /private/tmp/claude-501/s/781780594912/scratchpad/sweep/manifests/P07.tsv
Earlier chapters: pi-server.md. Look for how a web server, per-session workers, auth, queues, backups and test levels fit together.
Write only: ~/Desktop/Men-Gen Workspace/men-gen/.claude/worktrees/agent-5-harness-requirements-924779/docs/frontend-engine/harness-study/sweep/P07.md and P07.tsv

## Report

P07 done. 550 files: R 70, S 27, N 453 (N = judged from name and header comment only; mostly src/things, the page kit, migrate and plugin sources). Nothing was run.
1. Errors from the running app are caught, mapped to file, line and component, capped, listed to the agent by a tool, and cleared on the next apply. Our blueprint has no such collector.
2. A build answer returns file:line:column failures and says runtime errors are not in it; a green apply does not prove the app works.
3. Harness testing is stronger than the earlier chapter says: restart() is a crash/resume test, results()/sections() show what the model got, the fake model survives restarts, and hung cases explain themselves.
4. Real incident: workers leaked NODE_COMPILE_CACHE into agent commands (over a million files). Build our command environment from an allow-list.
5. Long-running rules worth copying: crash restart 1 s to 30 s, process-group kill with 64 KiB output tail, jobs cut off 5 times wait for new code, keyed approval requests that can park a tool call.
Untrusted text to watch: page error reports are written by the page's users and go into agent context.
Files:
~/Desktop/Men-Gen Workspace/men-gen/.claude/worktrees/agent-5-harness-requirements-924779/docs/frontend-engine/harness-study/sweep/P07.md (123 lines)
~/Desktop/Men-Gen Workspace/men-gen/.claude/worktrees/agent-5-harness-requirements-924779/docs/frontend-engine/harness-study/sweep/P07.tsv

