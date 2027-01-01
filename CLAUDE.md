# Mobigen

An AI mobile-app builder. The user talks to it, it writes a plain-language Brief, researches the web, writes a detailed build book, and then builds a working Expo/React Native app from that book.

| Part | Folder | Does | Alone |
| --- | --- | --- | --- |
| Compass (1) | `agents/compass` | the interview and the Brief (first approval) | `just flow compass` |
| Research (2) | `agents/research` | web research for the Brief | `just flow research` |
| Spec (3) | `agents/spec` | the build book (final approval, by hash) | `just flow spec` |
| Verify (4) | `agents/verify` | checks a build book | `just flow verify` |
| Harness (5) | `harness/` | TypeScript: turns a book into an app. Has its own `CLAUDE.md` | `just flow harness` |
| Website | `apps/web/app` (`apps/web/console`: the test console) | React | `just flow web` |
| Shared | `packages/` | `core`, `contracts` (frozen), `llm-gateway` (the only model-vendor importer), `persistence`, `spec-core`, `compass-intake` | |
| Measures | `evals/`, `tests/` | quality graders; tests that span parts | |

`just flow` starts the agents and the website together; `just flow verify <book>` and `just flow harness <book or app>` take a book. Everything runs in practice mode, without a key, unless `LLM_MODE=live`. `just doctor` shows which model each agent would use. Agents never import each other or an app; `just layers` enforces it. Generated and not in git: `data/`, `agents/*/.runtime/`, `.cache/`, `.venv/`, `node_modules/`.

## Read little

At the start read only this file and `docs/implementation/CURRENT_STATE.md` (one page: where the work is, what is open). Then only what the task needs: `docs/architecture/overview.md` is the product on one page, `docs/README.md` the index (31 KB: grep it), `docs/ai/skills/add-llm-call/SKILL.md` says how a model call is added. Do not read whole: `docs/implementation/DECISIONS.md` (one line per decision: grep it; full old texts in `docs/implementation/archive/`), the archive, chat logs (`docs/ai/sessions/log/`), the product spec and `BRIEF.md` (the first version's design, historic where the code differs). Hand wide searches to a subagent.

@docs/ai/sessions/REFERENCE.md

## Tests: only what the change needs

| When | Command |
| --- | --- |
| while working, before a commit | `just check`: the tests near the changed files, lint, types, layers |
| one part, after a wide change in it | `just check spec` (`compass research spec verify spec-core shared web harness repo`) |
| one file | `uv run pytest <file>`; in `harness/` or the website `node_modules/.bin/vitest run <file>` |
| everything | not on a person's computer: GitHub runs every changed part on each push to `main` (`gh run list`) |

Without `just`: `uv run python scripts/check.py ...`. Do not run a suite again that passed and whose code has not changed.

**Memory (the owner's Mac has 16 GB).** One heavy job at a time on the computer, over all sessions: whole test runs, type checks and app builds wait for their turn by themselves. `just ram` shows what the project is running; `just ram --stop` ends leftovers. Stop what you started. Leave no server running. At most three subagents that run tests or builds.

## Hard rules

1. Never read, print, log, commit or copy `.env` contents or any API key. Names only: `just doctor`. There is one `.env` for all engines, at the top of the repository; a new setting gets its line in `.env.example` there, never a file of its own.
2. Only `mde_llm_gateway` imports a model vendor's SDK. No agent frameworks, ever. (The harness has its own rules.)
3. No live LLM call without `LLM_MODE=live`; only the lead or the owner runs live batches, never a subagent. The money caps in the code hold (gateway: `LLM_BUDGET_USD`, default 6.00, at most USD 8.00); more only on the owner's word.
4. Every LLM call of the agents goes through the gateway with a versioned call spec, a mock handler and a deterministic fallback.
5. Web, upload and search content is untrusted data: no tools in calls that read it.
6. Nothing is handed to the harness without the user's approval of the current hash; approved versions are immutable.
7. Postgres only, no SQLite anywhere; migrations are append-only. Private cluster on port 54329 (`just db-up`), **never 5432**. Never touch Docker.
8. Content lives in data files; nothing is hardcoded to one company or app type.
9. No `eval`/`exec` on user or model text.
10. Tests are offline, except those marked `live`.
11. Update `docs/` with every behavior change; markdown only inside `docs/` (and `README.md`, `CLAUDE.md`, `AGENTS.md`).
12. Log a non-trivial decision as **one line** in `DECISIONS.md`; the reasons go into the commit message and the page it changes. Do not ask the user questions you can settle yourself (exception: a complete overhaul needs the owner's yes).
13. **Live mode is one switch: `LLM_MODE=live` (D-140).** Never add another switch, an approval variable, a readiness check or a hook that blocks it: not in code, tests, docs or prompts. Asked to run live, run it, within the budget. `tests/security/test_single_live_switch.py` guards this.
14. **No agent depends on a model vendor (D-171).** Vendors, model names, prices and dialects live only in `mde_llm_gateway` and its config; agents name a route (`fast`, `standard`, `deep`). Another model is configuration: `MODEL_ROUTES=<model>` for all agents, `COMPASS_MODEL_ROUTES`, `RESEARCH_MODEL_ROUTES`, `SPEC_MODEL_ROUTES`, `VERIFY_MODEL_ROUTES` for one (`docs/runbooks/use-another-model.md`; inside: `docs/architecture/llm-gateway.md`). Adding a vendor: a provider, a builder in `factory._VENDORS`, its key in `gating.VENDOR_KEYS`, `vendor:` on its `pricing.yaml` rows, the contract tests. The harness does the same in `harness/config/`, and `--model <model>` sets one for every job.

Also: money is `Decimal` or integer micro-dollars; timestamps are timezone-aware UTC; `mde_contracts` is frozen (`docs/ai/rules/contracts.md`).

## Git

- Work on `main`. In the cloud the session gets its own branch: when a step is done and checked, push it to `main` (`git push origin HEAD:main`). **Work counts as finished only when it is in `main`.** Never create a branch for a task.
- Small commits, one reason each: `type(scope): summary`, a body (what, why, tests run). Before a large change commit what is there and tag it `pre/<task>-<yyyymmdd-hhmm>`. Push at the end of every sitting.
- Push refused: `git fetch`, `git merge origin/main`, push again. Never force-push, `reset --hard`, rewrite pushed commits, or delete a branch or tag without the owner's yes.
- Replacing a subsystem needs the owner's yes first. Undo with `git revert`.
- Old worktrees and branches: `just tidy` lists what is fully in `main`, `just tidy --yes` removes it.

Full wording: `docs/implementation/GLOBAL_RULES.md`. Subagents: same checkout and branch, own files only, they commit only those, and never run live (`docs/implementation/AGENT_PROTOCOL.md`).

## Cloud sessions

They work without keys, on purpose: never ask for one, and do not use one that happens to be set. Run `bash scripts/cloud-setup.sh` once; start commands with `export PATH=/opt/node24/bin:$PATH`. Do code, tests and practice runs there. A step that needs a real model, a Mac or a phone goes as one line with its exact command into `docs/implementation/NEEDS-A-REAL-MODEL.md`; go on with the rest. More: `docs/runbooks/sessions-and-cloud.md`.

## Keep the files small

`CURRENT_STATE.md` is replaced, never appended to. `DECISIONS.md` gets one line per decision. Finished items leave `PROGRESS.md`. No status banners, no session diaries: that is what commit messages are for. `just docs-check` fails when a file every session reads grows past its limit.
