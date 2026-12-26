# Sweep O05: OpenHands repo and skills

Subagent `adf7d38807c9dc3f8`, general-purpose, model sonnet, started 2026-12-26T14:21Z. A record: what it was asked and what it reported. Its claims are its own.

## Task

Read /private/tmp/claude-501/s/781780594912/scratchpad/sweep/brief.md and follow it exactly.
Your slice: O05 = the rest of the OpenHands repository: .agents skills, .github workflows and scripts, scripts, root docs. Look especially for: how they run evaluations and measure the agent, how they test behaviour, how their skills are written, design principles.
Manifest: /private/tmp/claude-501/s/781780594912/scratchpad/sweep/manifests/O05.tsv
Earlier chapters: openhands-engine.md.
Write only: ~/Desktop/Men-Gen Workspace/men-gen/.claude/worktrees/agent-5-harness-requirements-924779/docs/frontend-engine/harness-study/sweep/O05.md and O05.tsv

## Follow-up 1

Resume your task: the network dropped and stopped you, and it is back now. Continue from where you were, by the same brief. Write O05.md and O05.tsv as early as you can (partial is better than nothing), then keep improving them.

Address this before completing your current task.

## Report

O05 is done. Ledger: 369 files, R 31, S 38, N 300 (mostly small check programs and feature-map files judged from headers); nothing was run.
Written: ~/Desktop/Men-Gen Workspace/men-gen/.claude/worktrees/agent-5-harness-requirements-924779/docs/frontend-engine/harness-study/sweep/O05.md (68 lines) and O05.tsv. Paths below are under openhands-sdk/.
1. Their "done" gate lets a worker finish when the check itself times out, crashes or exits 1 (openhands-sdk/openhands/sdk/hooks/executor.py:63,584,625-642). For us, "did not run" must never count as pass.
2. A turn that ends on a question skips the gate and reads "finished" (local_conversation.py:3049-3053), and "finished" also shows before the gate has run (AGENTS.md:400). We need our own "waiting" and "screen done" states.
3. Their stop script checks the whole repo and tests only uncommitted files (.openhands/hooks/on_stop.sh:37,60). With parallel workers in one folder, scope each gate to the worker's files since its start commit (likely, from reading).
4. Most useful new idea: a checklist with stable IDs and a ledger of pass, fail, blocked or not-run (.agents/skills/verify-sdk/scripts/sdk_map.py:40,738). Give each build-book item an ID and show the owner what was not checked.
5. To measure the harness: a fake model that also errors and hangs, a few fixed build books with traps, and screen-by-screen comparison; one run is noise (2 to 4 of 50 tasks, manage-evals/SKILL.md:199).
Nothing on mobile, Expo or design quality turned up in a word search of this slice. I also cited some tests/integration files that are not in my manifest.

