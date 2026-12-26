# Reader 6: Cline tools

Subagent `aa6cb0dfd26dad0fb`, general-purpose, model sonnet, started 2026-12-26T13:17Z. A record: what it was asked and what it reported. Its claims are its own.

## Task

You are reader "cline-tools" of a code study. First read the common brief and follow it exactly:
/private/tmp/claude-501/s/781780594912/scratchpad/reader-brief.md

Your chapter file (write only this one):
~/Desktop/Men-Gen Workspace/men-gen/.claude/worktrees/agent-5-harness-requirements-924779/docs/frontend-engine/harness-study/cline-tools.md

Your part of Cline (under ~/Desktop/Men-Gen Workspace/harness-references/cline):
- sdk/packages/core/src/extensions/tools (everything EXCEPT team/): definitions, executors/, schemas, presets, model-tool-routing, command-guard.
- sdk/packages/core/src/extensions/context (compaction), mcp/, plugin/, agent-plugin/, config/.
- sdk/packages/core/src/services: marketplace, plugin-*, mcp-*, skills-cli.
- Also find where rules files and skills are loaded and put into the prompt (sdk/packages/shared prompt and parse parts).

Questions you must answer:
1. File editing: exact matching rules, tolerance, patch formats and which models get which, errors shown to the model, stale-file checks, two writers.
2. Which tools exist, their limits on output, timeouts and background commands for long-running programs, parallel tool calls.
3. Guards: can writes be limited to folders? What does command-guard do and how easy is it to get around?
4. Compaction: the strategies, thresholds, what survives, effect on the prompt cache.
5. Skills, MCP, plugins: how added, what the model sees before loading, sandboxing of plugins.
6. Is there any browser, screenshot or app-tapping tool?

## Report

Wrote ~/Desktop/Men-Gen Workspace/men-gen/.claude/worktrees/agent-5-harness-requirements-924779/docs/frontend-engine/harness-study/cline-tools.md (321 lines). No commit. Nothing was run: all behaviour claims come from reading the code.

Verdict: rewrite the tool layer with our own folder guard; copy the patch parser after fixing it; take compaction as design and numbers.

Five things to take or learn:
1. apply_patch parser and matcher (GPT and Codex models get it instead of exact-text edit), with its error listing every failed hunk. Drop its loosest fuzzy level.
2. Compaction: trigger at 90% of usable input; model summary with fixed headings, keeping the newest 20k tokens; a no-model fallback; stored history kept.
3. Cache care: old file reads are rewritten only when 64 KB or more can be freed.
4. Output limits in one place, and a shell runner that kills the process group and does not hang on background children.
5. Skills: the model sees name and description only; the body loads on call.

Three biggest weaknesses:
1. No real folder guard: only relative paths are checked, any absolute path passes, and the prompt tells the model to use absolute paths.
2. No stale-file check and no write lock.
3. command-guard is a word blacklist, used only in plan mode, and easy to get around (node -e, bash -c, heredoc).

Surprises:
- Tool calls run one after another by default, although the prompt pushes parallel calls.
- Command output promises 48,000 characters, but the model receives at most 8,000 per result.
- The editor rejects more than 6,000 characters of new text, even when creating a file, and ignores old_text if the file does not exist.
- There is no browser, screenshot or tapping tool, only a ux_verifier sub-agent that uses whatever tools exist.
- Likely bug, not reproduced: ripgrep search attaches the lines before a match to the previous match, even from another file.

