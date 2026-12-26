# Sweep O04: OpenHands tools, workspace

Subagent `a1aa3a15cbedeb0ea`, general-purpose, model sonnet, started 2026-12-26T14:21Z. A record: what it was asked and what it reported. Its claims are its own.

## Task

Read /private/tmp/claude-501/s/781780594912/scratchpad/sweep/brief.md and follow it exactly.
Your slice: O04 = openhands-tools (terminal, file editor, browser, task trackers, delegate, and others) and openhands-workspace.
Manifest: /private/tmp/claude-501/s/781780594912/scratchpad/sweep/manifests/O04.tsv
Earlier chapters: openhands-tools.md, openhands-server.md.
Write only: ~/Desktop/Men-Gen Workspace/men-gen/.claude/worktrees/agent-5-harness-requirements-924779/docs/frontend-engine/harness-study/sweep/O04.md and O04.tsv

## Follow-up 1

Resume your task: the network dropped and stopped you, and it is back now. Continue from where you were, by the same brief. Write O04.md and O04.tsv as early as you can (partial is better than nothing), then keep improving them.

Address this before completing your current task.

## Report

O04 done: 147 files, 79 read, 55 skimmed, 13 judged by name. Files are sweep/O04.md (73 lines) and sweep/O04.tsv; nothing committed, no clone code run.
Most important findings (paths under openhands-sdk/; T/ = openhands-tools/openhands/tools/):
1. Gemini list_directory gives the model only "(N entries)", never a file name; their test checks a hidden field, so it passes (T/gemini/list_directory/impl.py:143-155). Test tools on the exact model-visible text.
2. Ready-made contract for shaping test, build and lint output into file:line plus message (T/preset/subagents/bash_runner.md:26-48). Nothing in this slice checks code after an edit, so that loop is ours.
3. Agent shells run at low CPU priority (taskpolicy / nice 10) so heavy commands cannot starve the server (T/terminal/terminal/process_priority.py:10-39); the blueprint has no such rule.
4. Their 1-hour workflow limit likely does not stop running helpers, and threads cap concurrency at cpus+4 (T/workflow/impl.py:130, :438-444; both behaviours checked with my own stdlib test). Our workers need a real kill.
5. Their ask_user tool fits the "one short question" requirement almost exactly: 2-4 options with consequences, a recommendation, ask only when stakes justify it, ends the turn (T/ask_user/definition.py:29-65, :101-117).
Also: sub-agent resume likely fails after a restart (T/task/manager.py:113, :211-218); a tmux timeout message invites a command that silently kills the running one (T/terminal/constants.py:22-28, impl.py:278-312).

