# Sweep C08: Cline UI, hub app, rest

Subagent `ab99338d0606bc944`, general-purpose, model sonnet, started 2026-12-26T14:19Z. A record: what it was asked and what it reported. Its claims are its own.

## Task

Read /private/tmp/claude-501/s/781780594912/scratchpad/sweep/brief.md and follow it exactly.
Your slice: C08 = the rest of Cline: the ui package, the cline-hub app, the example apps, evals, root scripts, CI and docs. It is large (about 900 files): read what matters, judge the rest by name.
Manifest: /private/tmp/claude-501/s/781780594912/scratchpad/sweep/manifests/C08.tsv
Earlier chapters: cline-crews.md. Look especially for: evals and how Cline measures itself, example apps that run many agents (boards, orchestration, code review, deploy), and progress or diff views for a person.
Write only: ~/Desktop/Men-Gen Workspace/men-gen/.claude/worktrees/agent-5-harness-requirements-924779/docs/frontend-engine/harness-study/sweep/C08.md and C08.tsv

## Follow-up 1

Resume your task: the network dropped and stopped you, and it is back now. Continue from where you were, by the same brief. Write C08.md and C08.tsv as early as you can (partial is better than nothing), then keep improving them.

Address this before completing your current task.

## Report

C08 done: 929 files, R 66, S 21, N 842 (name and first lines only; tests not opened). Nothing run; findings come from reading. Report 115 lines.
Files: ~/Desktop/Men-Gen Workspace/men-gen/.claude/worktrees/agent-5-harness-requirements-924779/docs/frontend-engine/harness-study/sweep/C08.md and C08.tsv (same folder).
Verdict: the plan does not change; I saw no Expo, React Native or design-quality guidance. Top findings:
1. Success that was never checked: the example review bot ignores how the run ended, so no `submit_review` still shows "Review Complete" (91% confidence). For us: no verdict = blocked.
2. Cline's eval scoring is wrong: pass@k returns 100% whenever passes >= k (`evals/analysis/src/metrics.ts:36`), so half its regression gate is dead. Smoke CI is off; I found no automatic harness measurement.
3. Worth copying: the "what changed" view built from a temporary git index, real index untouched (`desktop-app/sidecar/session-changes.ts:68-120`).
4. Put screen id and worker id on every event: Cline's tool events carry no agent id, so child progress has to be rebuilt afterwards (`sidecar/session-data/agents.ts:5-11`).
5. Tool `timeoutMs`/`retryable`/`maxRetries` defaults look like guards, but the agent loop ignores them (`sdk/packages/agents/src/agent-runtime.ts:2601`). Enforce time limits in our own runner.
Also: the Kanban board is only documented in this clone (no source), and Cline's checkpoint doc contradicts its SDK code.

