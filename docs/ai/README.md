# docs/ai: instructions for coding assistants

Plain documents. Claude Code does not load them by itself (D-258); the front matter on top of each file has no effect.

| Folder | What it holds | How to use it |
| --- | --- | --- |
| [agents/](agents/) | four roles for a subagent: `docs-writer`, `gateway-engineer`, `security-reviewer`, `test-engineer` | give a general-purpose subagent the file as its brief, with [AGENT_PROTOCOL.md](../implementation/AGENT_PROTOCOL.md). For work inside one agent its README, `CLAUDE.md` and runbook are the brief |
| [skills/](skills/) | two procedures: `add-llm-call`, `write-adr` | read `SKILL.md` and follow it step by step |
| [rules/](rules/) | rules for contracts, migrations, prompts and tests | read the rule before you change a path its `paths:` line names |
| [sessions/](sessions/) | past chats: `REFERENCE.md` (loaded by the root `CLAUDE.md`), `INDEX.md`, `log/`, `memory/` (the owner's wishes) | `uv run python -I docs/ai/sessions/export_sessions.py` refreshes it |
