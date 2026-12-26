# Sweep P01: Pi agent core

Subagent `a53b4c72437b44812`, general-purpose, model sonnet, started 2026-12-26T14:10Z. A record: what it was asked and what it reported. Its claims are its own.

## Task

Read /private/tmp/claude-501/s/781780594912/scratchpad/sweep/brief.md and follow it exactly.
Your slice: P01 = Pi's coding-agent core (session, system prompt, tool wiring, extensions, compaction, model handling).
Manifest: /private/tmp/claude-501/s/781780594912/scratchpad/sweep/manifests/P01.tsv
Earlier chapters: pi-engine.md, pi-tools.md.
Write only: ~/Desktop/Men-Gen Workspace/men-gen/.claude/worktrees/agent-5-harness-requirements-924779/docs/frontend-engine/harness-study/sweep/P01.md and P01.tsv

## Report

P01 done: 43 read (R), 24 skimmed (S), 40 judged by name (N), 107 files. Nothing run; only P01.md and P01.tsv written, in docs/frontend-engine/harness-study/sweep/.
Top 5 (from reading, commit 9980760):
1. Compaction drops images, so screenshots leave no trace, and sends whole `write` contents uncut into the summary request.
2. Pi's retry and router never switch to a backup model on quota or billing errors; that must be our own code.
3. A "done" gate hook exists (`agent_before_settle`) with no cap, but a handler that throws lets the run finish. Only `tool_call` fails closed.
4. AGENTS.md / CLAUDE.md from the working folder and all parents enter the prompt with no trust check, so a worker can change later workers' prompts.
5. The bash tool gets the whole `process.env`, secrets included; our fixer and backend workers need a short allow-list.
Also corrects pi-engine.md: the compaction "split path" applies only to the first compaction, and "one overflow attempt only" resets on every good reply.

