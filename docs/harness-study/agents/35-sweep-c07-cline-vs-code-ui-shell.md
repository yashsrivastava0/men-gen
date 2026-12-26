# Sweep C07: Cline VS Code UI, shell

Subagent `a44ce1f11b1aaf473`, general-purpose, model sonnet, started 2026-12-26T14:19Z. A record: what it was asked and what it reported. Its claims are its own.

## Task

Read /private/tmp/claude-501/s/781780594912/scratchpad/sweep/brief.md and follow it exactly.
Your slice: C07 = the rest of Cline's VS Code app (services, hosts, integrations, shared, webview UI, scripts, standalone).
Manifest: /private/tmp/claude-501/s/781780594912/scratchpad/sweep/manifests/C07.tsv
Earlier chapters: cline-tools.md, cline-engine.md. Look especially for: terminal and long-running process handling, browser use and screenshots, diff and undo views, how progress and approvals are shown to a person, telemetry and testing platforms.
Write only: ~/Desktop/Men-Gen Workspace/men-gen/.claude/worktrees/agent-5-harness-requirements-924779/docs/frontend-engine/harness-study/sweep/C07.md and C07.tsv

## Follow-up 1

Resume your task: the network dropped and stopped you, and it is back now. Continue from where you were, by the same brief. Write C07.md and C07.tsv as early as you can (partial is better than nothing), then keep improving them.

Address this before completing your current task.

## Report

C07 done: 640 files in the ledger (R 89, S 43, N 508). Read only, nothing run, no commits. N entries are judged from name and header only.
Files: ~/Desktop/Men-Gen Workspace/men-gen/.claude/worktrees/agent-5-harness-requirements-924779/docs/frontend-engine/harness-study/sweep/C07.md (84 lines) and C07.tsv
1. The app has a page protocol worth copying, which blueprint.md lacks: message seq/epoch, a backend turn phase that drives buttons, one click per decision, queued or steering messages during a run.
2. It feeds no type or lint errors back after an edit (getNewDiagnostics is used only by tests), so our check tool has nothing to copy here.
3. Security, likely from reading: a /lg-task link reads a local file and installs global hooks (on by default) that send tool parameters to a webhook; the local sign-in server passes any path to the same handler.
4. Running programs: exit code missing after 3 s counts as success, "^C" in output ends a command, browser console is never captured (wrong event name). Take exit codes from real child processes.
5. Testing: the replay test ignores the whole chat transcript and sorts all arrays. Worth taking: the debug server an AI drives by curl (screenshots as file paths) and one test process per file with one serial retry.
Nothing in this slice covers React Native, Expo, simulators or phones.

