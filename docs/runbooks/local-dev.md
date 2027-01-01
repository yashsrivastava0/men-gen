# Runbook: run it on your computer

Everything here is **practice**: no key, no network, no cost. Real models: [live-llm-budget](live-llm-budget.md). When something fails: [troubleshooting](troubleshooting.md).

## Once

You need `uv`, and for the website and the harness Node 24 and `pnpm`. `just` is handy: `uv tool install rust-just`. Each recipe is a plain `uv run ...` line in the `justfile`, so everything works without it.

```bash
uv sync --all-packages                     # the Python side
cd apps/web/app && pnpm install            # the website
cd harness && pnpm install                 # the harness (harness/README.md says more)
```

On a cloud machine `bash scripts/cloud-setup.sh` does this ([sessions-and-cloud](sessions-and-cloud.md)).

## Start

```bash
just flow                  # Compass, Research, Spec and the website; open http://127.0.0.1:5180/
just flow compass          # one agent alone with its own page (also: research, spec, web)
```

Ctrl+C stops what it started. Ports, pages and logs: [website-connection](../api/website-connection.md). What to click, up to a running app: [make-an-app](make-an-app.md). One agent in detail: [compass](compass.md), [research-agent](research-agent.md), [spec-agent](spec-agent.md).

## Check a change

```bash
just check                 # tests near the changed files, lint, types, layers
just check spec            # every offline check of one part
uv run pytest <file>       # one file
just ram                   # what the project is running, and its memory
```

One heavy job at a time. Never leave a server running.

## The database

Practice needs none. Compass uses PostgreSQL in live mode (or `--memory`), and the tests marked `integration` need it.

```bash
just db-up                 # a private server on port 54329, data in data/pg of the main checkout
just compass-migrate       # the tables of Compass (Research: just research-migrate)
just test-int              # the tests that need it
just db-down
```

Port 5432 belongs to other projects: never use it. Docker is not needed, leave it alone.

## Settings

**One `.env` for everything**, at the top of the repository: all five engines read it, from whatever folder you start them, and a worktree reads the one of the main folder. It is optional and only for live mode. `cp -n .env.example .env` starts one (and never overwrites); `.env.example` lists every setting. What is set in the terminal wins over it. Never paste it anywhere. `just doctor` says which names are set and whether the database answers, never a value.

## On a Mac

There may be no PostgreSQL on the computer. Point `MDE_PG_BIN` at a `bin` folder with `initdb`, `pg_ctl` and `postgres` ([compass](compass.md), section 1).

## On Windows

- `just` runs its recipes with PowerShell. The Bash tool of Claude Code is Git Bash; a bare `bash` in PowerShell is the WSL launcher, avoid it.
- A heredoc eats backslashes: write files that hold Windows paths with an editor.
- psycopg's async mode needs the selector event loop. In a new script call `mde_persistence.db.ensure_selector_loop_policy()` before any loop exists.
- Hindi text in a pipe: set `PYTHONUTF8=1`.
