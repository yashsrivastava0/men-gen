# Sweep P02: Pi CLI, modes, examples

Subagent `a80dfacb68c0ddc6d`, general-purpose, model sonnet, started 2026-12-26T14:10Z. A record: what it was asked and what it reported. Its claims are its own.

## Task

Read /private/tmp/claude-501/s/781780594912/scratchpad/sweep/brief.md and follow it exactly.
Your slice: P02 = the rest of Pi's coding-agent: run modes (print, json, rpc, interactive), built-in extensions, the examples folder and its docs.
Manifest: /private/tmp/claude-501/s/781780594912/scratchpad/sweep/manifests/P02.tsv
Earlier chapters: pi-tools.md, pi-engine.md. Look especially for: how another program drives it (RPC/SDK), examples that solve sandboxing, checkpoints, sub-agents, long-running commands, structured output.
Write only: ~/Desktop/Men-Gen Workspace/men-gen/.claude/worktrees/agent-5-harness-requirements-924779/docs/frontend-engine/harness-study/sweep/P02.md and P02.tsv

## Report

P02 done, 331 files: R 100 (10,240 lines), S 47 (27,722), N 184 (34,545; mostly terminal UI, themes, llama, CLI commands, demo extensions). Read only, nothing run, no commits.
Files in ~/Desktop/Men-Gen Workspace/men-gen/.claude/worktrees/agent-5-harness-requirements-924779/docs/frontend-engine/harness-study/sweep/: P02.md (86 lines), P02.tsv
1. Long-running programs are unsolved. After the shell exits, bash waits for 100 ms of quiet, so `server &` either holds the tool or is cut loose and untracked. Code must own the Expo and Node processes.
2. Pi puts model and working folder into the system prompt. Screen workers need the same folder, named per worker in the first message, or (likely) the shared cache is lost. The blueprint misses this.
3. Screenshots: one oversized image can make the provider reject the whole conversation. Resize on entry, map tap coordinates by Pi's scale note, and cap image count ourselves.
4. No sandbox or guard example is safe as shipped: the micro-VM one passes all host keys in and mounts the folder read-write; the plan-mode command check is bypassable.
5. Do not copy the examples as code: sub-agent chaining corrupts `$$` and `$&` in pasted output and can likely recurse; the git checkpoint list is emptied after each run. No example checks types or lint after an edit.
Useful to reuse as ideas: the working/blocked/done/error state machine for the progress page, and the `get_entries since` replay cursor (the study credits replay to OpenHands only).

