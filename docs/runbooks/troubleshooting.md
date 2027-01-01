# Runbook: troubleshooting

Failure modes that actually happened on this project, with the cause and the fix. Commands run from the repository root, and none of them needs an API key or Docker. For running the product see [local-dev.md](local-dev.md); for live spending see [live-llm-budget.md](live-llm-budget.md).

**First five minutes** (all read-only):

```bash
uv run python scripts/doctor.py                  # which settings are set (names only), does the database answer
just ram                                         # what the project is running, and its memory
just trace                                       # the last model calls, what failed
just budget                                      # live spend by scope
git status --short                               # what is changed here
```

What each part said: `.cache/flow/<part>.log` ([trace-and-eval](trace-and-eval.md)).

## 1. Machine and database

| Symptom | Cause | Fix |
| --- | --- | --- |
| `PostgreSQL is not reachable at ... Integration tests never skip: start it with: just db-up` | the private cluster is down | `just db-up`, then `just compass-migrate`. Check with `uv run python scripts/dev_db.py status` |
| `dev_db.py up` prints `docker unavailable or paused (left untouched); using local binaries` | **normal.** Docker Desktop is paused on purpose and holds other projects' containers ([ADR 0008](../adr/0008-private-postgres-and-docker-paused.md)) | nothing to fix. Never unpause, start or restart Docker, and never run `wsl --shutdown` |
| `No PostgreSQL available: install Docker, PostgreSQL 16+, or uv pip install pgserver` | the script found no `pg_ctl`. It looks at `MDE_PG_BIN`, then `pg_ctl` on `PATH`, then `C:\Program Files\PostgreSQL\*\bin` | install PostgreSQL 16 or newer, or point `MDE_PG_BIN` at its `bin` folder. Without an installer: `uv pip install --python <a Python 3.12> --target <folder outside the repo> --no-deps pgserver`, then `$env:MDE_PG_BIN = "<folder>\pgserver\pginstall\bin"` (done with Python 3.12 on 2026-12-22; only the binaries are used) |
| something talks to port **5432** | that server belongs to the user's other projects | never use it. The default URL is `postgresql+psycopg://mde:mde@127.0.0.1:54329/mde`; only the private cluster listens on 54329 (`MDE_PG_PORT` changes the port the script uses, rarely needed) |
| `InterfaceError: Psycopg cannot use the 'ProactorEventLoop' to run in async mode` | Windows' default event loop cannot run psycopg's async mode (D-042) | call `mde_persistence.db.ensure_selector_loop_policy()` **before** any loop exists |
| `just db-reset` seems tempting | it deletes `data/pg` of the **main checkout**, so every worktree's `mde` database goes too | use it only for a corrupt cluster and only when no one else is mid-test; otherwise `just db-down` then `just db-up` |
| shells or background jobs die, the machine crawls | memory is full | `just ram` shows who holds it, `just ram --stop` ends leftovers. One heavy thing at a time; no types or tests of the whole repository |
| `just` or `uv` not found | `uv tool install rust-just` put them in `%USERPROFILE%\.local\bin` | add that folder to `PATH` for the shell (first line above) |
| a heredoc in the Bash tool lost its backslashes; `bash` inside PowerShell behaves oddly | heredocs eat backslashes; a bare `bash` in PowerShell is the **WSL launcher** | write files with Windows paths with an editor tool, and use Git Bash only for POSIX scripts |

## 2. Tests

| Symptom | Cause | Fix |
| --- | --- | --- |
| an `integration` test fails at start with the Postgres message above | those tests need the server; they fail rather than skip so a green run means something | `just db-up` first (`just test-int` does it for you) |
| `[XPASS(strict)]` | a **stale strict-xfail pin**: a test pinned a known bug (`xfail(strict=True)`), the bug was fixed, and the pin was not removed | remove the `xfail` mark in the same commit as the fix. A pin left behind fails the suite; a marker edit that is never committed leaves stale tests on `main` (D-063) |
| `ModuleNotFoundError: No module named 'test_...'` inside a spawned worker | pytest runs with `--import-mode=importlib`, so test modules cannot be imported by child processes (D-017) | put the worker function in a real package module, as `mde_core.testing` does |
| warnings or log assertions vanish only in a full run | an earlier test changed global state (log level, environment, working directory) and did not restore it (D-038) | restore it in a fixture (module scope plus `structlog.reset_defaults()`); tests must leave nothing behind |
| the secret scan fails (`key-like text found`, names only, never values) | a key-like string in a tracked or unignored file, `docs/` and cassettes included | replace it with a placeholder. A deliberate fixture carries `secret-scan: allow` on the **same line**; if the formatter moves the trailing comment, assign the fixture to a variable first |
| an Edit fails with "string not found" after you did not change the file | `ruff format` or another session rewrote the file | Read the file again, then edit |
| a live test is skipped with `LLM_MODE=live must be set in the outer environment` | **expected**: live tests run only in live mode and are not for subagents | nothing to fix |
| `docs-check: git was not found on PATH` | the scripts resolve `git` from `PATH` only and ignore empty or relative entries (a planted `git.exe` must never run) | put an absolute Git folder on `PATH` |

## 3. Mock, replay and live

| `LLM_MODE` | Needs | Cost | When you see it |
| --- | --- | --- | --- |
| `mock` (default) | nothing | none | all offline work; every call spec ships a deterministic handler |
| `replay` | a cassette per rendered request | none | free reruns of calls recorded live |
| `live` | a key, no `MDE_FORBID_LIVE` | metered against the cap in force (default USD 6.00, ceiling 8.00) | only the lead's or operator's batches |

* **`CassetteMissing: no cassette for <spec> v<n> (key ...)`**: replay never goes live. A cassette goes stale whenever the rendered prompt, model, tools, effort or schema changes, so a prompt edit makes every older cassette a miss. Switch to mock for development; re-record only in a live batch. `CASSETTE_DIR` (default `tests/cassettes`) is anchored to the **main checkout**, so a worktree replays only cassettes already in main. Never edit a cassette by hand.
* **`LiveCallForbidden`**: `LLM_MODE` is not `live`, or `MDE_FORBID_LIVE` is set. In tests this is by design.
* **`UnknownModelPrice`**: the model or tool has no price in `pricing.yaml`. Do not guess a price; stay in mock or replay.

## 4. The ledger

**`LedgerIntegrityError` / `ledger_integrity`.** The ledger (`data/.budget/ledger.jsonl` in the main checkout) contradicts its guard file (`ledger.jsonl.guard`): it was deleted, truncated, edited or replaced, or the guard is unreadable. Live calls refuse rather than hand out a fresh USD 6. Do **not** reset to "get budget back": the real spend is on the vendor's invoice. A deliberate reset is the lead's or operator's call, in this order:

1. Stop every agent that uses the ledger.
2. Copy `ledger.jsonl` and `ledger.jsonl.guard` somewhere safe.
3. Compare the spend with the vendor's dashboard; write the carried-over total into `docs/runbooks/live-llm-budget.md`.
4. Reset on purpose: `uv run python -m mde_llm_gateway.budget_cli init --force` (or `MDE_BUDGET_LEDGER_RESET=1` for the next start only). `init` without `--force` only creates a missing ledger and refuses when the guard says one was deleted.
5. `just budget` to confirm.

**`BudgetExceeded`.** Read `details`: a `scope` means that scope's cap, a `tripwire` means 80% or 95% of the whole budget, `reason: unknown_scope_kind` means a scope kind that is not allowed. Agents take the fallback written in code, or stop the run as `partial`; they never try the call again. Research and Spec have limits of their own ([live-llm-budget](live-llm-budget.md)). A reservation left by a crashed process counts as **spent** after ten minutes (the ledger may run ahead of the invoice; reconcile against the dashboard).

## 5. Git, worktrees and `uv.lock`

* **`uv.lock`.** `uv sync` may rewrite it in a worktree. Never commit it from a worktree: if uv rewrote it run `git checkout -- uv.lock`.
* **Every worktree has its own `.venv`.** Run `uv sync --all-packages` first. Shared data (ledger, cassettes, the Postgres data directory) lives in the main checkout on purpose.
* **Commit before merging, and check before removing.** Marker edits made in a side worktree but never committed were lost when the worktree was removed with `--force`, and `main` carried four stale tests (D-063). Before `git worktree remove <path>`: `git -C <path> status --short` must be empty and `git log main..<branch>` must be merged. Never use `--force` to make a dirty worktree go away. Validate a merge on `main`, not in the side worktree.
* **Conflict markers.** Run `git grep -n '^<<<<<<<'` before committing a merge. Do not chain `git commit` after a script whose failure matters (D-067: a leftover marker was committed that way).

## 6. Running the product

| Symptom | Look here |
| --- | --- |
| a page of the website does nothing or shows an old state | [trace-and-eval](trace-and-eval.md), "When a page misbehaves" |
| a port is taken | `just ram`, then `just ram --stop-apps` |
| Compass answers 5xx in live mode | the database: `just db-up`, `just compass-migrate`; or start with `--memory` |
| Research or Spec says what is missing for a live run | set the named setting in the shell that starts it, then start it again |
| the harness refuses a book | its check names the reason; B3 means the book on disk is not the approved one ([flow-and-gates](../architecture/flow-and-gates.md)) |
