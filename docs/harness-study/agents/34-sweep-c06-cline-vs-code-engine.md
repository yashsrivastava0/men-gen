# Sweep C06: Cline VS Code engine

Subagent `a34de34c2ab624b9d`, general-purpose, model sonnet, started 2026-12-26T14:19Z. A record: what it was asked and what it reported. Its claims are its own.

## Task

Read /private/tmp/claude-501/s/781780594912/scratchpad/sweep/brief.md and follow it exactly.
Your slice: C06 = the engine inside Cline's VS Code extension (apps/vscode/src/core and src/sdk): controller, hooks, storage, context, mentions, prompts, ignore rules, checkpoints.
Manifest: /private/tmp/claude-501/s/781780594912/scratchpad/sweep/manifests/C06.tsv
Earlier chapters: cline-engine.md, cline-tools.md. Nobody has read this folder yet: find anything Cline learned in the extension that the SDK lacks.
Write only: ~/Desktop/Men-Gen Workspace/men-gen/.claude/worktrees/agent-5-harness-requirements-924779/docs/frontend-engine/harness-study/sweep/C06.md and C06.tsv

## Follow-up 1

Resume your task: the network dropped and stopped you, and it is back now. Continue from where you were, by the same brief. Write C06.md and C06.tsv as early as you can (partial is better than nothing), then keep improving them.

Address this before completing your current task.

## Report

C06 done. 342/342 files in the ledger: R 241, S 38, N 63 (R = read without import/blank lines). All from reading, nothing run.
Files: ~/Desktop/Men-Gen Workspace/men-gen/.claude/worktrees/agent-5-harness-requirements-924779/docs/frontend-engine/harness-study/sweep/C06.md (113 lines) and C06.tsv
Paths below are under cline/apps/vscode/src/.
1. "Done" is guessed: a turn ending in plain text is relabelled completed (sdk/message-translator.ts:1994); transcripts cannot tell finished from interrupted (sdk/sdk-task-control-coordinator.ts:294). We need a done tool, code checks and a saved done record.
2. The classic safeguards survive only as dead code: model-facing failure texts, new errors after an edit, the changed-since-read tracker, the .clineignore guard, path-scoped rules.
3. Resume lesson: the prompt is only "continue where you left off"; repeating the original task made the model redo finished work (sdk/sdk-followup-coordinator.ts:20-28).
4. Worth designing in: auto-detach of commands after 300 s with a 10 MB log (60 min cap), and the page protocol (id/seq/epoch, backend-owned phase, fence before abort, 50 ms debounce).
5. Bug, from reading: command hooks receive "[object Object]" for built-in tool results (sdk/hooks-adapter.ts:225). Likely: hook timeouts orphan child processes (core/hooks/HookProcess.ts:160,210).
Nothing on mobile, Expo, screenshots or design quality in this slice.

