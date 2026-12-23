# docs/ai: instructions for coding assistants

Until 2026-12-23 this lived in the project's `.claude/` folder. The owner asked for that folder to go (D-258), and its content moved here unchanged. These are **plain documents** now. Claude Code no longer loads them as built-in subagents, skills or path rules, and it runs here on its default settings (D-247).

| Folder | What it holds | How to use it |
| --- | --- | --- |
| [agents/](agents/) | the subagent roster: 13 roles (`gateway-engineer`, `discovery-engineer`, `research-engineer`, `spec-engineer`, `builder-engineer`, `flow-engineer`, `persistence-engineer`, `content-author-packs`, `content-author-questions`, `test-engineer`, `docs-writer`, `security-reviewer`, `live-runner`), each with its mission, owned paths and report format | to delegate, start a general-purpose subagent and give it the role's file as its brief, together with [AGENT_PROTOCOL.md](../implementation/AGENT_PROTOCOL.md) |
| [skills/](skills/) | step-by-step procedures: `add-llm-call`, `add-question-card`, `add-domain-pack`, `run-live-eval`, `write-adr` | read `skills/<name>/SKILL.md` and follow it step by step |
| [rules/](rules/) | path rules for `packages/content`, `packages/contracts`, migrations, prompts and tests (the `paths:` header says where each applies) | read the rule before editing a path it names; the nested `CLAUDE.md` of each package points to its rule |
| [sessions/](sessions/) | the shared history of past chats: `REFERENCE.md` (one screen; root `CLAUDE.md` loads it every session), `INDEX.md`, `log/`, `memory/` (the owner's standing preferences), and the exporter | `uv run python -I docs/ai/sessions/export_sessions.py` refreshes the logs from this machine's Claude Code history |

The front matter at the top of each file (`name:`, `description:`, `paths:`) is kept as a record of what it was. It has no effect here.

To restore the old folder: `git show pre/cleanup-20261223-1539:.claude/<path>`, or check out that tag.
