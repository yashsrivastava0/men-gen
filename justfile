# Task entry points (brief 6.2). Windows uses PowerShell; recipes are plain `uv run ...` lines.
# Install just:  uv tool install rust-just
set windows-shell := ["powershell.exe", "-NoLogo", "-NoProfile", "-Command"]
set dotenv-load := false

# Python writes its bytecode into .cache/pycache, not into __pycache__ folders in the source tree (D-259).
export PYTHONPYCACHEPREFIX := justfile_directory() + "/.cache/pycache"

default:
    @just --list

# --- setup -----------------------------------------------------------------
bootstrap:
    uv sync --all-packages

hooks:
    uv run pre-commit install

# --- database (private PostgreSQL on port 54329; see scripts/dev_db.py) -----
db-up:
    uv run python scripts/dev_db.py up

db-down:
    uv run python scripts/dev_db.py down

db-reset:
    uv run python scripts/dev_db.py reset

# --- run ------------------------------------------------------------------
# the whole flow with the website, or only the parts named (compass research spec web); alone: verify [book], harness [book or app]; practice unless LLM_MODE=live
flow *PARTS:
    uv run python scripts/flow.py {{PARTS}}

# every model call of the agents: totals, or one agent, --follow (as it happens), --clear
trace *ARGS:
    uv run python scripts/llm_trace.py {{ARGS}}

# grade the newest research book and build book with the graders in evals/ (offline)
eval *ARGS:
    uv run python scripts/eval_latest.py {{ARGS}}

# Compass (the first agent): standalone app and test UI at http://127.0.0.1:8110/ui/
compass-dev:
    uv run python -m mde_compass --port 8110

compass-migrate:
    uv run python -m mde_compass.store.migrate

compass-test:
    uv run pytest agents/compass -m "not integration and not live" -q

compass-test-int: db-up
    uv run pytest agents/compass -m integration -q

# Research (the second agent): the standalone app (API and front end on 127.0.0.1:8120, live only)
research-dev:
    uv run python -m mde_research_agent --port 8120

research-app-start:
    uv run python scripts/research_app.py start

research-app-stop:
    uv run python scripts/research_app.py stop

research-app-restart:
    uv run python scripts/research_app.py restart

research-app-status:
    uv run python scripts/research_app.py status

research-app-logs:
    uv run python scripts/research_app.py logs

research-migrate:
    uv run python -m mde_research_agent.store.migrate

research-test:
    uv run pytest agents/research -m "not integration and not live" -q

research-test-int: db-up
    uv run pytest agents/research -m integration -q

# --- quality --------------------------------------------------------------
lint:
    uv run ruff check .
    uv run ruff format --check .

format:
    uv run ruff check --fix .
    uv run ruff format .

# one heavy job at a time on a computer under 24 GB (scripts/heavy.py)
typecheck:
    uv run python scripts/heavy.py "pyright"

layers:
    uv run lint-imports --cache-dir .cache/import-linter

# --- tests ----------------------------------------------------------------
# the tests, lint and types near the changed files; or every offline check of the parts named (--dry-run lists them):
# compass research spec verify spec-core shared web harness repo
check *ARGS:
    uv run python scripts/check.py {{ARGS}}

# every offline Python test: GitHub does this on each push to main; on a small computer use `just check`
test:
    uv run python scripts/heavy.py "pytest -q -n 3 --dist worksteal" -m "not integration and not live"

test-int: db-up
    uv run pytest -m integration -q

scan-secrets:
    uv run pytest tests/security -q

# Live batches: the lead or the owner only. Needs LLM_MODE=live in the OUTER environment,
# otherwise every live test skips itself (see root conftest.py).
live-smoke:
    uv run pytest tests/live -m live -k smoke -q

budget:
    uv run python -m mde_llm_gateway.budget_cli

# the set-up: tools, which keys are there (names only), which model each agent would use
doctor:
    uv run python scripts/doctor.py

# --- docs / schemas ---------------------------------------------------------
export-schemas:
    uv run python scripts/export_schemas.py

docs-check:
    uv run python scripts/docs_check.py

# what this project is running (in every checkout) and its memory; --stop ends leftovers, --stop-apps the agents too
ram *ARGS:
    uv run python scripts/ram.py {{ARGS}}

# worktrees and branches that are fully in main: lists them, --yes removes them, --remote also the ones on GitHub
tidy *ARGS:
    uv run python scripts/tidy.py {{ARGS}}

# remove caches and build output, nothing else (D-259); add --dry-run to only list, --web for the website's build output
clean *ARGS:
    uv run python scripts/clean.py {{ARGS}}

# --- aggregates -----------------------------------------------------------
ci-fast: lint typecheck layers test

ci: ci-fast test-int docs-check scan-secrets

# --- Spec (the third agent): the Spec Bench app (API and front end on 127.0.0.1:8130) ---------------------------
# The money cap comes from the launch environment (SPEC_LIVE_BUDGET_USD, SPEC_TRIPWIRE_USD), never from .env.
spec-dev:
    uv run python -m mde_spec_agent serve --port 8130

spec-app-start:
    uv run python scripts/spec_app.py start

spec-app-stop:
    uv run python scripts/spec_app.py stop

spec-app-restart:
    uv run python scripts/spec_app.py restart

spec-app-status:
    uv run python scripts/spec_app.py status

spec-app-logs:
    uv run python scripts/spec_app.py logs

spec-test:
    uv run pytest agents/spec agents/verify -m "not integration and not live" -q

spec-bench-test:
    uv run pytest apps/spec-bench -q

# The money wrapper and the budget endpoints (offline, free): the cap cannot be bypassed.
spec-spend-check:
    uv run pytest agents/spec/tests/spend agents/spec/tests/api/test_budget.py -q

# TEST ONLY: the real app over the gateway's mock mode with a TEST FAKE banner (port 8150); flags: --slow --not-ready ...
spec-fake:
    uv run python agents/spec/tests/e2e/fake_app.py --port 8150
