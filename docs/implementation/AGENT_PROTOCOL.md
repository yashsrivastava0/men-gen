# Subagent protocol

For every subagent that changes files here. Your prompt says what to do, which paths you own and when it is done; this page holds what is the same for everyone. The older version: [archive/AGENT_PROTOCOL-to-2027-01.md](archive/AGENT_PROTOCOL-to-2027-01.md).

## 1. Where you work

- In the lead's checkout, on the branch that is checked out, beside other agents. Never create or switch a branch, and make no worktree of your own.
- Change only the paths you own. The rest is read-only, also when the fix looks small: write it in your report.
- Shared files belong to the lead: root `pyproject.toml`, `uv.lock`, `justfile`, `.importlinter`, `conftest.py`, `CLAUDE.md`, `docs/README.md`, `docs/implementation/`, `packages/contracts`, `packages/core`, `.github/`. Edit one only when your prompt gives it to you: read it again right before the edit, change only your lines, commit at once.
- `mde_contracts` is frozen. Need a change there? Work around it in your own package and put the exact change in your report.

## 2. Read

`CLAUDE.md` (the hard rules hold for you too), the `CLAUDE.md` or README of the folder you work in, and the files your prompt names. Search `DECISIONS.md` for a `D-` number when the code cites one. Nothing else up front.

## 3. Rules

1. Never read, print or copy `.env` or a key.
2. **No live model calls, ever.** Practice, mock or replay only. Live runs are for the lead or the owner.
3. Ask nobody. Take the sensible option and list it under "decisions" in your report. Two exceptions, where you stop and report: the task turns out to be an overhaul (`GLOBAL_RULES.md`, rule 11), or it needs something deleted that is not yours.
4. New dependencies only if your prompt allows them.
5. Python: frozen Pydantic models where practical, no `Any` in public signatures, ids from `mde_core.ids.new_id`. `harness/` has its own rules (`harness/CLAUDE.md`).

## 4. Tests and the computer

- Write the test first for subtle behavior. Tests are repeatable: fake clock, fixed ids, no network, no sleeping.
- Run only what is near your change: `uv run pytest <files>`; before you report `just check`, or its parts for your paths (`uv run ruff check <paths>`, `uv run ruff format <paths>`, `uv run pyright <paths>`, `just layers`). Whole suites run on GitHub only. Do not run again what passed and has not changed.
- One heavy job at a time on the computer, over all agents: `scripts/heavy.py` and the harness's own scripts wait for their turn. Do not go around them.
- No server or background process stays behind. Stop what you started, and nothing else.
- Database tests are marked `integration` and use the private Postgres (`just db-up`, port 54329, never 5432); each session makes its own database. Live tests are marked `live`; you never run them.
- A worker function for a test with several processes stands in a real module (`mde_core.testing`), because children cannot import test files (D-017).

## 5. Commits

Small, in logical steps, **only your own paths**: `git add <paths>`, then `git commit -F - -- <paths>` (try again when `index.lock` exists). Never `git add -A`. Message as in `GLOBAL_RULES.md`, rule 5, with the last lines your prompt gives. Do not push, merge, rebase, tag, reset or delete; the lead does that.

## 6. A throwaway checkout

Only to check something on clean files: `git worktree add --detach ../tmp-<name> HEAD`, and remove it in the same command that reads the result (`git worktree remove ../tmp-<name>`). Never delete a checkout by hand, and never one that holds unsaved work.

## 7. Report (your last message, short)

Commits; what changed; which checks ran, with their results; what is open or was not checked; decisions you took, with the reason; changes you need in files you do not own (exact text).
