# Global rules: commits, branches, repository layout

These apply to every task and every AI that works here, and come before a task prompt that says otherwise. The short form is in the root `CLAUDE.md`. They are a safety net for going back; they say nothing about how to plan or think. The older wording, with the owner's dated changes that are worked in here: [archive/GLOBAL_RULES-to-2027-01.md](archive/GLOBAL_RULES-to-2027-01.md).

## A. Commits and branches

1. **Before you start**, by size. When unsure, take the larger.
   - *Small* (a typo, one file, a doc, a setting): nothing extra.
   - *Medium or major* (several files or more than one package, a behavior change, a call spec, schema, data file, migration or dependency, or more than one sitting): `git status`, commit what is already there as `chore(wip): checkpoint existing changes before <task>` (never throw it away, never mix it in), and tag the commit `pre/<task>-<yyyymmdd-hhmm>`. A cloud machine cannot push tags: there the commit itself is the way back.
   - *Overhaul*: rule 11.
2. **Work on `main`.** No branch per task, per agent or per subagent. A cloud session gets its own branch from the cloud and brings each checked step to `main`. Two sessions that change code at the same time use a worktree (`docs/runbooks/sessions-and-cloud.md`).
3. **Small commits**, one reason each, and one before every risky step (migration, large move, deletion, dependency). Nothing uncommitted at the end of a sitting.
4. **Every commit leaves its part green** (`just check`). Moves use `git mv`. Tests go with their code. Formatting, refactoring and behavior are separate commits.
5. **Message:** `type(scope): summary`, an empty line, a body (what, why, which checks ran), then the lines that Claude Code gives for the session (`Co-Authored-By`, `Claude-Session`). Types: `feat fix refactor test docs build chore perf revert wip`. Scope: the agent or package. Name the decision (`D-nnn`) when there is one: the commit message holds its reasons.
6. **Tags** are never moved.
7. **Never:** force-push; rewrite pushed commits; `reset --hard`, `git checkout .` or `git clean -fd` on work that is not saved; `git add -A` while others work in the same checkout; commit secrets, caches, `.venv`, `node_modules`, `data/` or large binaries; commit conflict markers (`git grep '^<<<<<<<'` before a merge commit). **No branch, tag or other people's file is deleted without the owner's yes.**
8. **Push.** Work counts as finished when it is in `main` on GitHub: `git push origin HEAD:main` after each checked step, at the latest at the end of the sitting. Then move `feat/combined-work` forward to it: `git push origin HEAD:feat/combined-work`. Refused: `git fetch origin`, `git merge origin/main`, check, push again. No pull request unless asked.
9. **Each commit can be reverted alone** (`git revert <hash>`; a merge: `git revert -m 1 <hash>`). Migrations are append-only and have a working downgrade. Back to a tag without losing history: `git switch -c recover/<name> <tag>`.
10. **Report** to the owner: the commits, whether they are pushed, whether the working tree is clean, and the command that undoes the work.
11. **Overhaul:** replacing or rewriting a subsystem, a large move, or anything that makes current work obsolete. Do the checkpoint of rule 1, then **stop** and give the owner the plan: what is replaced, why, what stays, how to go back. Only after the yes: a branch of its own, `feat/<area>-<overhaul>`, from the checkpoint. A subagent that finds its task is an overhaul stops and reports. This is the one case where an agent asks.

## B. Repository layout

- `agents/<name>/`: everything of one agent: prompts, call specs, schemas, mocks, data, engine, store, API (`create_app()` and a `router`), tests, README. The Python package is `mde_<name>` or `mde_<name>_agent`.
- `apps/web/`: the one front end for all agents (`app/` the website, `console/` the test console), never inside an agent's folder. `apps/<other>/`: other pages.
- `packages/`: shared libraries. Agents import these only, never each other or an app (`just layers`). The front end talks to agents only through HTTP.
- `harness/`: agent 5 in TypeScript, with rules of its own (`harness/CLAUDE.md`).
- When something moves, update the import rules (`.importlinter`), the CI and `scripts/check.py`.

## C. Always

- Log a decision as one line ([DECISIONS.md](DECISIONS.md)). Take finished items out of [PROGRESS.md](PROGRESS.md). Replace [CURRENT_STATE.md](CURRENT_STATE.md) when the state of the work changes.
- Tests: only what the change needs (`just check`, `just check <part>`). Whole suites run on GitHub.
- One heavy job at a time on a computer under 24 GB of memory (`scripts/heavy.py` does the queueing).
- The owner's money limits are hard limits. No secrets, anywhere.
