# Sweep O02: OpenHands llm, tool, rest

Subagent `a1f7b52c109c2a71d`, general-purpose, model sonnet, started 2026-12-26T14:20Z. A record: what it was asked and what it reported. Its claims are its own.

## Task

Read /private/tmp/claude-501/s/781780594912/scratchpad/sweep/brief.md and follow it exactly.
Your slice: O02 = the rest of the OpenHands SDK package: llm (all model handling and prompt variants), tool, security, settings, plugin, workspace, skills, hooks, subagent, mcp, critic-like helpers and utils.
Manifest: /private/tmp/claude-501/s/781780594912/scratchpad/sweep/manifests/O02.tsv
Earlier chapters: openhands-tools.md, models.md.
Write only: ~/Desktop/Men-Gen Workspace/men-gen/.claude/worktrees/agent-5-harness-requirements-924779/docs/frontend-engine/harness-study/sweep/O02.md and O02.tsv

## Follow-up 1

Resume your task: the network dropped and stopped you, and it is back now. Continue from where you were, by the same brief. Write O02.md and O02.tsv as early as you can (partial is better than nothing), then keep improving them.

Address this before completing your current task.

## Report

O02 done: ~/Desktop/Men-Gen Workspace/men-gen/.claude/worktrees/agent-5-harness-requirements-924779/docs/frontend-engine/harness-study/sweep/O02.md (85 lines) and O02.tsv (233 rows: 16 R, 213 S, 4 N). Read only, nothing run.
Large files (llm.py, skill.py, settings/model.py) were skimmed. Paths below are under openhands-sdk/openhands-sdk/openhands/sdk/.
1. Nothing stops a dangerous command by default: NeverConfirm, the model rates its own risk, and no setting selects the rule-based analyzers (settings/model.py:154, :1255-1282, :1417-1442).
2. The model's shell inherits model vendor keys; only six named variables and one prefix are removed (utils/command.py:20-93). We need an allow list.
3. Screenshots can be lost silently: tool-result images are left out for non-vision models (llm/message.py:405-409); over 20 images, Anthropic shrinks each to 2000 px (llm/utils/image_resize.py:19-21).
4. models.md is wrong on the default output cap: it is min(16,384, model max), so Claude 4.5/4.6 thinking gets 16,383 of it (llm/llm.py:3229-3242, llm/options/chat_options.py:74-94); a cut-off answer is likely, from reading.
5. Likely hang on command timeout: only the direct child is killed, no process group, readers joined with no limit (utils/command.py:114-166).

