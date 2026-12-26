# Sweep O01: OpenHands agent loop, events

Subagent `a87946c0196145b0f`, general-purpose, model sonnet, started 2026-12-26T14:20Z. A record: what it was asked and what it reported. Its claims are its own.

## Task

Read /private/tmp/claude-501/s/781780594912/scratchpad/sweep/brief.md and follow it exactly.
Your slice: O01 = OpenHands SDK: agent, conversation, context (condensers, prompts), event, critic.
Manifest: /private/tmp/claude-501/s/781780594912/scratchpad/sweep/manifests/O01.tsv
Earlier chapters: openhands-engine.md.
Write only: ~/Desktop/Men-Gen Workspace/men-gen/.claude/worktrees/agent-5-harness-requirements-924779/docs/frontend-engine/harness-study/sweep/O01.md and O01.tsv

## Follow-up 1

Resume your task: the network dropped and stopped you, and it is back now. Continue from where you were, by the same brief. Write O01.md and O01.tsv as early as you can (partial is better than nothing), then keep improving them.

Address this before completing your current task.

## Report

O01 done. 123 files: 82 read in full (R), 24 skimmed (S), 17 by name (N). Nothing run, no network. Only O01.md (108 lines) and O01.tsv written, in ~/Desktop/Men-Gen Workspace/men-gen/.claude/worktrees/agent-5-harness-requirements-924779/docs/frontend-engine/harness-study/sweep/

Top 5 findings (paths under openhands-sdk/openhands-sdk/openhands/sdk/):
1. A model without vision silently loses screenshots in tool results (llm/message.py:406-409, llm/llm.py:3071-3093). The blueprint must require vision, backups included, for every job with `look`, and fail loudly.
2. The plain-code finish gate (stop hook) has no cap on refusals, only the 500-step limit (conversation/impl/local_conversation.py:3044-3084). Our gate refusals must count as tries, and "done" reaches the page only after the gate.
3. Per-tool guidance sits inside the cached shared prompt block (context/prompts/presets.py:106-126), so different tool lists per worker kind change the "same start" the blueprint counts on.
4. Good reviewer shape: the model answers seven narrow yes/no questions, code decides (conversation/resolution.py:99-300). Trap: a missing answer counts as 0, so "is there a problem?" fails open.
5. Likely bugs, from reading: a text argument sent as chunks is joined with no separator, so newlines can vanish (agent/utils.py:209-212); a rate-limited summary call under a hard trigger starts a reset that cuts history (context/condenser/llm_summarizing_condenser.py:262-266, 375-435).
Earlier chapter: no wrong claim found in what I re-checked; it misses the project brief prompts, path rules, the gate and the dropped images.

