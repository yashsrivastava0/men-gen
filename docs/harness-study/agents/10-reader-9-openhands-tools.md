# Reader 9: OpenHands tools

Subagent `a0f811006841fbd1a`, general-purpose, model sonnet, started 2026-12-26T13:18Z. A record: what it was asked and what it reported. Its claims are its own.

## Task

You are reader "openhands-tools" of a code study. First read the common brief and follow it exactly:
/private/tmp/claude-501/s/781780594912/scratchpad/reader-brief.md

Your chapter file (write only this one):
~/Desktop/Men-Gen Workspace/men-gen/.claude/worktrees/agent-5-harness-requirements-924779/docs/frontend-engine/harness-study/openhands-tools.md

Your part of OpenHands (under ~/Desktop/Men-Gen Workspace/harness-references/openhands-sdk):
- openhands-tools/openhands/tools: terminal, file_editor, apply_patch, grep, glob, browser_use, task, delegate, workflow, task_tracker, preset, and others you find relevant.
- openhands-sdk/openhands/sdk: tool/, hooks/, skills/, plugin/, mcp/, subagent/, security/ (lightly), git/.

Questions you must answer:
1. File editing: exact matching rules and tolerance, apply_patch, undo, errors shown to the model, stale or concurrent writes.
2. Terminal: persistent session, timeouts, long-running programs, output limits. How they differ from a plain exec.
3. Browser use: what the model can see and do (screenshots into the model? tapping?). Could it drive an Expo web preview?
4. Sub-agents: delegate, task, workflow tools: who decides the fan-out, parallel limits, separate context and tools, results.
5. Can a tool call be blocked or changed (hooks)? Can writes be limited to folders?
6. Skills, plugins, MCP: format, lazy loading, per-agent selection.

## Report

Written: ~/Desktop/Men-Gen Workspace/men-gen/.claude/worktrees/agent-5-harness-requirements-924779/docs/frontend-engine/harness-study/openhands-tools.md (265 lines; only file touched, no commit; nothing was run in the reference code, so all findings are from reading).

Verdict: a parts book, not a base. It is Python, so take designs, not files.

5 things to take or learn:
1. The patch parser (`apply_patch/core.py`): small and pure, 3 match passes (exact, trailing space, all space), writes only if the whole patch parses.
2. String-replace rules: non-unique match is refused with line numbers, atomic write that keeps CRLF, reply shows the changed lines.
3. Shell contract: soft "no new output" timeout vs hard timeout, neither kills; empty command polls; `is_input`/`C-c` talk to the running program.
4. Locks per resource (`file:<path>`), and head-and-tail cutting that saves the full output to a file.
5. Skills as name+description only, loaded by `invoke_skill`, plus path-triggered rules; compare-before-write (`base_revision`) as the model for shared-file changes.

3 biggest weaknesses:
1. Parallel work is unsafe: no stale-write check, locks are per agent (not across sub-agents), no folder write guard, one browser shared by all.
2. Guards leak: hooks fail open, cannot change tool input, and the parent's in-code hooks are not passed to sub-agents.
3. Weak for testing a mobile app: click by element number only; no swipe or long press, no console log, no phone-size setting in the tool itself.

Surprises:
- In tmux mode (default when tmux is installed), after a soft timeout the next new command sends interrupt to the still-running one. Read from code, not reproduced: a foreground dev server followed by `ls` would be stopped.
- `apply_patch` applies the first match with no ambiguity error, says only "Done!" even for a fuzzy match, and `Add File` silently overwrites an existing file.
- `grep` returns file names only. Tool text says the soft timeout is 10 s; the code says 30 s. The "full output saved" file is already clipped.
- The workflow tool runs model-written Python with `exec` (this repository's rules forbid that pattern). `delegate` is deprecated; `task` is the live sub-agent tool.

