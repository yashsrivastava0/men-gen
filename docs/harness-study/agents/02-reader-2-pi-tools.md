# Reader 2: Pi tools

Subagent `af3768c32397fec3f`, general-purpose, model sonnet, started 2026-12-26T13:11Z. A record: what it was asked and what it reported. Its claims are its own.

## Task

You are reader "pi-tools" of a code study. First read the common brief and follow it exactly:
/private/tmp/claude-501/s/781780594912/scratchpad/reader-brief.md

Your chapter file (write only this one):
~/Desktop/Men-Gen Workspace/men-gen/.claude/worktrees/agent-5-harness-requirements-924779/docs/frontend-engine/harness-study/pi-tools.md

Your part of Pi (under ~/Desktop/Men-Gen Workspace/harness-references/pi):
- packages/coding-agent/src/core/tools (all: read, edit, edit-diff, write, grep, find, ls, bash, truncate, output-accumulator, file-mutation-queue, path-utils). Read the edit and truncation code fully.
- packages/coding-agent/src/core: extensions/, skills.ts, resource-loader.ts, prompt-templates.ts, slash-commands.ts, mcp-servers.ts, package-manager.ts (lightly), project-trust.ts (lightly).
- packages/coding-agent/examples/extensions: subagent/, protected-paths.ts, git-checkpoint.ts, plan-mode/, tool-override.ts, structured-output.ts and others you find relevant.
- packages/mcp, packages/codemode, packages/schema.

Questions you must answer:
1. How does edit find the text to replace? Exact rules for tolerance (spaces, quotes, line endings), several edits at once, errors shown to the model, two writers on one file.
2. How is long output cut, for each tool? Real numbers.
3. How can a tool be given a different file system or sandbox (operations interfaces)?
4. Can a hook block or change a tool call, for example refuse a write outside a folder? Show the exact interface.
5. How are tools, skills, MCP servers and extensions added, and what does the model see before it needs the content?
6. What is codemode, and would it help our workers?
7. What tools are missing for us (check, look, tap, request, find_image), and where would they plug in?

## Report

Chapter written (289 lines): ~/Desktop/Men-Gen Workspace/men-gen/.claude/worktrees/agent-5-harness-requirements-924779/docs/frontend-engine/harness-study/pi-tools.md
Nothing was run; all claims come from reading Pi at 9980760. No commit.

Take or learn:
1. Edit (copy): matches against the original file, refuses duplicates and overlaps, all or nothing, keeps CRLF and BOM.
2. Truncation and output buffer (copy): 2,000 lines or 50 KB; head for files, tail for logs, middle cut for MCP (20 KB); every notice says the next step.
3. Per-file write queue (copy): 89 lines. It protects only within one Node process.
4. Operations objects on read/write/edit/bash: the right place for our "this worker writes only here" guard. It sees the resolved path.
5. Hooks and skills (rewrite small): `tool_call` can block with a reason and fails closed; `tool_result` fails open and is a good place to run `check` after edits. A skill shows only name, description and path until read.

Biggest weaknesses:
1. Fuzzy edit silently rewrites touched lines in normalized form: curly quotes, "…", long dashes and non-breaking spaces become ASCII. This would damage exact app wording from the book.
2. bash has no default timeout, inherits the whole environment (API keys), and has no way to run a long-lived program.
3. Built for one person at a terminal: CLAUDE.md/AGENTS.md are loaded from every parent folder, codemode is capped at 2 workers per process, no stale-file check, writes are not atomic.

Surprising or against assumptions:
- MCP tools are hidden from the model by default (reachable only through codemode). Look/tap servers would need exposure `direct`.
- grep, find and ls are off by default; only read, bash, edit, write are on.
- Edit tolerates quotes and trailing spaces but not wrong indentation.
- The shipped protected-paths example is not a real guard (substring test on the raw path).
- Codemode: leave it for now.
- None of check, look, tap, request, find_image or logs exists; all fit the one tool interface.

