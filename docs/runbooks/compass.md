# Runbook: Compass

Audience: anyone who wants to run, test or debug [Compass](../packages/compass.md) (`mde_compass`, port 8110). Everything below runs in **mock mode** unless the live section says otherwise: no OpenAI key, no network, no cost. For the rest of the repo see [local-dev.md](local-dev.md); for failure modes of the shared parts (database, gateway, ledger, worktrees) see [troubleshooting.md](troubleshooting.md); live spend is governed by [live-llm-budget.md](live-llm-budget.md).

## The short version

```bash
uv run python -m mde_compass --memory --port 8110       # API + test console, no database (nothing is kept), mock mode
just compass-dev                                        # the same with the private database
just compass-test                                       # offline unit tests, no database
just compass-test-int                                   # store tests against the private PostgreSQL
cd agents/compass && PYTHONPATH=src python -m evals.run_personas --no-write   # ten persona scripts, offline
uv run python agents/compass/scripts/compass_latency_report.py   # per-turn and per-call latency table
uv run python -m evals.compass.stand_in --help          # a whole talk with answers from files (repo root)
```

Every started app runs the talk of the complete package ([the talk](../packages/compass.md#the-talk)). `COMPASS_PACKAGE=off` gives the older talk with tiers.

## See the whole talk (mock mode)

Mock mode is the default (no `LLM_MODE`, or `LLM_MODE=mock`): the real gateway pipeline runs, every call answers from its mock handler, nothing leaves the machine, every cost is 0 and no key is read.

**In the test console.** Start the server and open <http://127.0.0.1:8110/ui/> (the console lives in `apps/web/console/`, [README](../../apps/web/README.md); dev auth defaults are in its Settings dialog):

```bash
uv run python -m mde_compass --memory --port 8110
```

**In the website.** Keep that server running and, in a second terminal (Node 24, pnpm), start the website and open <http://127.0.0.1:5180>. It talks to Compass on port 8110 through its own proxy ([website connection](../api/website-connection.md)):

```bash
cd apps/web/app && pnpm install && pnpm dev
```

**The walk.** Type an idea, for example "I want an app for my tiffin delivery service in Pune. Office workers order a daily lunch."

1. "Here is what I understood", then the first batch: the feature card first, plus a question or two.
2. The second batch.
3. The look: style, colours ("show me others" gives new sets), main screen, an app you like.
4. "I am writing everything down now", then the page to approve. Change a line, undo, type a sentence.
5. Say yes.

**What mock text looks like, and why it is thin.** Questions are labelled `[mock]` and built from the need's label and one word of your message. The feature card holds the usual lines of the ten areas. The package is what code can write without a model: every line marked `guess` ("written without the model, please look at it"), a name such as "Working name". That proves the way, the records, the checks and the pages. It says nothing about how good a real model writes.

## The stand-in: answers from files

`evals/compass/stand_in.py` runs the real service, prompts, checks and printer, but each model request goes to `<work>/requests/<name>.md` and its answer is read from `<work>/answers/<name>.json`. A person or a coding assistant plays the model. No network, no key, no cost. Its module docstring says how to write the talk script (`messages`, `documents`, `answers`, `otherwise`, `changes`).

```bash
uv run python -m evals.compass.stand_in talk  --work data/stand-in/a1 --script <talk.json>   # one round; repeat until "done"
uv run python -m evals.compass.stand_in check --work data/stand-in/a1                        # are the answers valid?
uv run python -m evals.compass.stand_in write --work data/stand-in/a1 --brief <brief.json>   # only the package
```

When it is done, `<work>/out` holds `package.md`, `package.json`, `brief.json`, `view.json` and `result.json`. Label such output **STAND-IN**: it is neither a mock run nor a live run.

Two finished ones are saved, as a document to read and as the full approved export the later agents take: a small app ([laundry room, 12 screens](../compass/outputs/stand-in-package-small-laundry-room.md)) and a medium one ([trek partners, 26 screens](../compass/outputs/stand-in-package-medium-trek-partners.md)). To take one through Spec offline:

```bash
uv run python -m mde_spec_agent bench run --input docs/compass/outputs/stand-in-package-small-laundry-room.json --no-research --offline
```

## 1. Start the private PostgreSQL

Compass shares the repo's private cluster on **port 54329** (data in `data/pg` of the main checkout, trust auth, 127.0.0.1 only; ADR 0008). Never use port 5432 and never touch Docker Desktop state.

```bash
just db-up                       # uv run python scripts/dev_db.py up
uv run python scripts/dev_db.py status
```

**On this Mac** there is no system PostgreSQL and Homebrew is not usable (D-084). The cluster binaries come from the `pgserver` wheel unpacked in a throwaway tool venv, and `scripts/dev_db.py` finds them through `MDE_PG_BIN`:

```bash
MDE_PG_BIN=~/.local/share/mde-pg-tools/lib/python3.12/site-packages/pgserver/pginstall/bin just db-up
```

(or `export MDE_PG_BIN=...` once per shell). Only the bundled `initdb`, `pg_ctl` and `postgres` are used. The default URL is `postgresql+psycopg://mde:mde@127.0.0.1:54329/mde`; override with `DATABASE_URL`. `just db-down` stops it, `just db-reset` wipes it.

## 2. Migrate

Compass has its **own** Alembic history and version table (`compass_alembic_version`), separate from the rest of the repo's `just migrate` ([ADR 0012](../adr/0012-compass-package-boundaries-and-layering.md)); its tables are all `compass_*`.

```bash
just compass-migrate             # uv run python -m mde_compass.store.migrate  (upgrade to head)
uv run python -m mde_compass.store.migrate downgrade     # one step back, development only
```

`just compass-dev` also upgrades the schema when the service is first composed (on the first request that needs it), so the explicit step is only for checking. Migrations are append-only: never edit an applied revision, add a new one. The head is `0002`, the Interview Memory (`compass_qa`, `compass_facts`, `compass_interview_summary`, `compass_batches` and the trigger that refuses to delete a fact); its downgrade drops those four tables, so a `downgrade` throws the interview memory away: development databases only.

## 3. Run the app

```bash
just compass-dev                                    # uv run python -m mde_compass --port 8110
uv run python -m mde_compass --port 8110 --memory   # in-memory store
COMPASS_MEMORY=1 uv run python -m mde_compass       # same as --memory
```

| Setting | Effect |
| --- | --- |
| `--host` | default `127.0.0.1`; a non-loopback host is **refused** (exit 2) unless `COMPASS_API_TOKENS` is set |
| `COMPASS_DEV_TOKEN` | the dev bearer token (default `dev-token`) |
| `COMPASS_API_TOKENS` | token mode: `tok=tenant:user[:role+role];...` |
| `COMPASS_MAX_BODY_BYTES` | request body limit (default 262144) |
| `COMPASS_MEMORY=1` | in-memory store |
| `DATABASE_URL` | PostgreSQL URL (default: the private cluster) |
| `COMPASS_INTERVIEW_ENGINE` | `legacy` or `planner`: which question engine runs (see below); read when the service is built, so restart the server after changing it |
| `COMPASS_PACKAGE` | `on` or `off`: the talk of the complete package. On in every started app; read when the service is built |
| `COMPASS_STRUCTURE` | `on` or `off`: draft the structure of the app (modules, screens, flows, entities, ADR 0017) while the Brief is built. On in live product runs; for a mock run set `COMPASS_STRUCTURE=on` (`COMPASS_STRUCTURE=on uv run python -m mde_compass --memory --port 8110`). Read when the service is built |
| `MDE_WEB_DIR` | the directory served at `/ui/` (default `apps/web/console`) |
| `COMPASS_LIVE_BUDGET_USD` | the Compass spend cap, at most 3.00 (live mode only matters; see section 5) |

**The structure draft (ADR 0017)** is on in every started app and can be switched with `COMPASS_STRUCTURE`. With a written package the structure sections are printed from the package, and structure actions point to the approval page.

Checks: `curl -s http://127.0.0.1:8110/healthz` returns `{"status":"ok"}`; `/readyz` is 200 as soon as the app has a service or a factory to build one; it does **not** check the database (the service is composed lazily on the first request that needs it). Create a session and read the stream with the curl walk-through in [api/compass.md](../api/compass.md). To follow what the model calls did, open the Developer drawer in the UI or `GET /v1/compass/sessions/{id}/calls`; in mock mode every call shows cost 0.0000.

### Choosing the engine

`COMPASS_INTERVIEW_ENGINE` is `planner` (default) or `legacy` (the older frame engine, one catalog card at a time, kept as a rollback). Any other value is ignored. The talk of the complete package needs `planner`. To check what a session did, read `GET /v1/compass/sessions/{id}/brief`: `meta.interview` holds counts and `brief.package` the records; `GET .../qa` lists the questions.

## 4. Run the tests

```bash
just compass-test                                    # pytest agents/compass -m "not integration and not live" -q
just compass-test-int                                # db-up, then pytest agents/compass -m integration -q
uv run pytest agents/compass                       # everything except live (integration needs the database)
uv run pytest agents/compass/tests/calls/plan_questions -q     # one call
uv run pytest agents/compass/tests/engine/test_interview_flow.py -q   # whole planner sessions (mock, in memory)
just ci-fast                                         # lint, typecheck, layers, unit tests for the repo
```

* The integration tests (`tests/store`) create an ephemeral database `mde_test_compass_<ulid>` inside the private cluster for the session, run Compass's own migrations in it and drop it afterwards; they cannot disturb `mde_persistence`'s tests (which assert a single head and an exact table set). They include migration `0002` (upgrade, downgrade round trip, no drift) and the database guard that refuses to delete a fact.
* The same shared contract suite runs against the in-memory store (offline, `test_contract_memory.py`) and PostgreSQL (integration, `test_contract_postgres.py`); `test_store_equivalence.py` runs random operation sequences on both and compares them.
* `tests/scenarios` drives a real `Service` end to end in mock mode (welcome, idea, cards, review, gate, changes, undo, hand-off). `tests/api` covers the HTTP layer; the console contract and smoke tests are in `apps/web/tests`.
* `tests/engine/test_interview_flow.py` drives whole sessions on the planner engine (it sets `engine="planner"` per test through `build_service(compass_config=...)`; the default is `planner` since the Phase 7 flip; `COMPASS_INTERVIEW_ENGINE=legacy` is the rollback). The pure modules have their own files in `tests/engine/` (`test_facts`, `test_quotes`, `test_fact_projector`, `test_needs`, `test_question_validators`, `test_interview_policy`, `test_context_pack`). To check exact behaviour without a model, a test injects a scripted gateway with hand-written outputs: `build_service(memory=True, gateway=...)`.
* `tests/intake` covers the parsers, chunking, the SSRF-safe URL reader and the ingest pipeline; `tests/engine/flows` the targeted flows; `tests/scenarios` the 46 named `SB-*` scenarios (`data/*.yaml`), the flows, intake and the personas. These still run on the legacy engine; their move to the planner is Phase 6.
* One test is marked `live`: `tests/live/test_live_smoke.py`. It skips itself unless `LLM_MODE=live` is already in the outer environment (the root `conftest.py` guard), so `just compass-test` never runs it; its offline twin, `tests/test_smoke_driver_offline.py`, runs the same driver in mock mode. Nothing else here needs a key.
* The persona eval prints the report and (without `--no-write`) writes `agents/compass/evals/reports/latest.json` and a dated copy; that folder is git-ignored. Measured results are on [the package page](../packages/compass.md#measured-behaviour-mock-mode).
* Layering: `just layers` must keep the `compass-isolated` contract.

## 5. Live calls (lead or the user only)

Subagents and everyday development stay in mock or replay. The one switch is `LLM_MODE=live` (rule 13). A live call also needs `MDE_FORBID_LIVE` unset (test fixtures set it) and the key of every vendor the routes use (never print, paste or commit it; `uv run mde doctor` reports presence only). Compass names routes, never a model; `MODEL_ROUTES` chooses the models.

A live talk, in the console or the website:

```bash
LLM_MODE=live uv run python -m mde_compass --memory --port 8110
```

The caps in the code: the Compass total is USD 3.00 at most (`COMPASS_LIVE_BUDGET_USD` can only lower it), a call stops at 95% of it, one session may spend USD 1.00, and all live spend of the repository is capped by `LLM_BUDGET_USD` (default 6.00, ceiling 8.00). To hold a trial under one dollar, start with `COMPASS_LIVE_BUDGET_USD` set to what the ledger already shows for Compass plus 1.00 (the counter includes earlier Compass spend, see below). Check `just budget` before and after.

Compass is tried on one model only for now (D-474): every live command carries `MODEL_ROUTES`, for example

```bash
LLM_MODE=live MODEL_ROUTES=claude-haiku-5-5 COMPASS_LIVE_BUDGET_USD=3.00 uv run python -m evals.compass.live_talk small medium
```

Thinking counts against a call's output limit, and a live call may run for several minutes (`C/config.py`, `LIVE_ROUTE_TIMEOUT_S`). Writing the package is the slow step.

The driver for it plays three scripted talks (small, medium, a whole document; `evals/compass/talks/`) from the first line to the yes, all together under USD 1.00 (`--limit`), and writes each package to `data/package-talks/<name>/out/`:

```bash
uv run python -m evals.compass.live_talk                    # offline first: the mock, free
LLM_MODE=live uv run python -m evals.compass.live_talk      # the same with the model
```

It ends with an error when a talk does not reach the yes or a live call fell back. Read `package.md` yourself: the numbers do not say whether it is good.

### Batch H: the structure drafted on a recorded ledger (ADR 0017)

`mde_compass.live_structure` runs only the structure calls (outline, module groups, critic, one repair pass) on the Brief and the active facts of a recorded session, so the structure can be calibrated for about USD 0.01 to 0.03 a run instead of paying for a whole interview. The inputs are `delhi` and `pune` (the two real exports of `docs/compass/outputs`) and `hospital` (a Thorough session with a ten-role document, the enterprise-size case), or the path of any export.

```
uv run python -m mde_compass.live_structure --replay pune --band medium --mock        # offline, free
uv run python -m mde_compass.live_structure --replay hospital --band large --dry-run  # plan only, no call
LLM_MODE=live uv run python -m mde_compass.live_structure --replay hospital --band large
```

It prints the wall-clock of every call, fallbacks, cost, the counts against the band, the checks that are left and the structure as plain text (every module with its screens and roles, the flows with their acceptance lines, the entities with fields and access) for a manual realism review; the full report goes to `agents/compass/evals/reports/` (git-ignored). A live run goes through the same `preflight` as every batch (allowance against the ledger, `LLM_MODE=live` in the outer environment).

### The numbers

| What | Value | Where it lives |
| --- | --- | --- |
| Repo-wide cap on all live spend | USD 6.00 default, ceiling 8.00 (D-125) | gateway ledger, `LLM_BUDGET_USD` (can only be lowered) |
| Compass cap | USD 3.00 at most (the owner's ceiling, D-093); `COMPASS_LIVE_BUDGET_USD` can only lower it; a larger, unparsable or non-positive value is ignored | `config.BudgetPolicy.cap_usd` |
| Aim for all Compass live batches together | under USD 2.00 | `target_usd`: planned and reported against, not enforced |
| Stop | 95% of the cap: USD 2.85 | `effective_stop_micros`; the call falls back instead of spending (fails closed) |
| Per session | USD 1.00 (was 0.50: a Thorough interview with a document starved its own Brief and structure, D-124) | `per_session_cap_usd` and the gateway `budget.yaml` |
| Kept for the owner's manual sessions | USD 0.30 | `reserve_usd`: declared for the batch plans, not enforced by the guard |

Planned allowances (D-093): batch E (planner quality) about USD 0.50, F (full interviews) about 0.70, G (rich input and language) about 0.40; each is printed with an expected cost before it runs and stopped at its allowance.

### How Compass spend is remembered

`CompassBudget` is a counter in the process, so on its own it would start from zero in every new process and a series of batches could overspend the cap. In live mode `compose.build_service` therefore starts it from the gateway ledger (`ledger_spend.compass_spent_micros`, `CompassBudget.reconcile`):

* It reads `data/.budget/ledger.jsonl` of the **main checkout** (the setting `LLM_BUDGET_LEDGER`; relative paths are anchored there, whichever worktree you run from), read-only. It never locks, writes or creates the file; a missing ledger counts as 0 and a line it cannot read is skipped (the gateway's own guard is what refuses a damaged ledger).
* It adds up the **committed** cost of every reservation whose `spec_id` starts with `cmp.`, that is, all Compass calls, whoever made them. Other agents' calls (`C1`, `S1` ...) do not count towards the Compass cap, only towards the USD 6.00 total.
* The counter adopts that total if it is larger than its own, then adds this process's calls. This happens once, at start-up.
* So `COMPASS_LIVE_BUDGET_USD` is a cap on **all Compass spend in the ledger**, not on one run. A later run with a small figure (the smoke test sets USD 0.10) stops spending at once if earlier Compass batches already passed 95% of it, and every call falls back.
* Spend by another process while this one runs is not seen until the next start. `just budget` (read-only) prints spend by scope from the ledger at any time; check it before and after any live work. `GET /v1/compass/budget` shows this process's counter (`mode`, `cap_usd`, `effective_stop_usd`, `spent_usd`, `remaining_usd`); it is hidden in token mode.

### The smoke driver (batch A)

`mde_compass.live_smoke` runs one real session (the idea, taps on the recommended option until the review, a question, a chat change, a disliked assumption) plus one direct call of each intake-side call (`cmp.read_chunk`, `cmp.merge_claims`, `cmp.scan_ambiguity`), and reports per call the outcome, tokens, cost and latency, which calls fell back, the spend against the cap, and that vision and streaming are unsupported by the gateway. It follows whichever engine `COMPASS_INTERVIEW_ENGINE` selects. The test that runs it is `tests/live/test_live_smoke.py`:

```bash
uv run pytest agents/compass/tests/live -m live -q -s
```

It skips itself unless `LLM_MODE=live` is in the environment, so it is the lead's or the owner's to run.

* The allowance is USD 0.10: the test sets `COMPASS_LIVE_BUDGET_USD=0.10` for itself and asserts the spend stays under it (see "How Compass spend is remembered": that is a cap on the Compass total in the ledger). The root `conftest.py` runs `live`-marked tests only when `LLM_MODE=live` is set in the outer environment.
* The report is printed (`-s`) and written to `agents/compass/evals/reports/live-smoke.json` (git-ignored). Read it for `fallbacks` (a call that fell back is a call the model could not satisfy: fix the prompt or the validator offline), `errors` and `cost_usd`; then `just budget` and write the new total in `docs/implementation/PROGRESS.md`.
* The test passes only if the driver reports no errors, spend is at most 0.10 and the session ends in `BRIEF_REVIEW`, `INTERVIEWING` or `PROBING`.

### Live batches E, F, G

Live batches E, F, G: runner documented when merged.

### First live checks after prompt 13 (when credits return; owner or lead)

The prompt 13 fixes (D-215 to D-222, [package page](../packages/compass.md#context-fixes-prompt-13-2026-12-23)) are proven offline only. Run these in order, cheapest first; each line says what it proves. With Claude instead of OpenAI, put `MODEL_ROUTES=claude-haiku-5-5` (or a `fast=..,standard=..,deep=..` mapping) in the launch environment and have `ANTHROPIC_API_KEY` set; nothing else changes.

1. `uv run python -m mde_compass.live_structure --replay docs/compass/research-inputs/thorough-freight-fleet-india.json --dry-run`, then the same with `LLM_MODE=live` in front and without `--dry-run`. Proves the outline call gets all 152 freight facts (no `structure_fact_digest_cut` warning in the log) and every module call the cross-cutting ones. Read the structure text: driver flows should now carry a weak-network path (CMP-09). A call that fails must leave its records marked `structure:floor` in the report, not silently templated (CMP-01).
2. `LLM_MODE=live uv run pytest agents/compass/tests/live -m live -q -s` (batch A, at most USD 0.10). Proves every call's schema is accepted by the vendor the routes use and nothing falls back.
3. One large interview in the test console (`just compass-dev`), an idea of the freight kind: two sign-in methods in one answer, a language typed by name, one feature said to "come later", one said to be "needed on day one", an uploaded document that repeats a role in the singular. Then check the review: both sign-in methods kept (CMP-02), the language as a code (CMP-02), the features `later` and `must` (CMP-04), one role, not two (CMP-14), no `structure:floor` record left after a second review open, and "Approve all" leaving any "these two do not fit together" item for you (CMP-05). This is SCL-08: export the session and replace the freight file's evidence only after the owner agrees.

### Rules that apply to any live run

1. A fallback is a failure: in a live batch `meta.interview.fallback_count` must be 0 and no call may show `outcome: fallback` ([package page](../packages/compass.md#fallbacks-are-failures)). A fallback is a bug to fix offline, never something to hide.
2. A recorded run needs `MDE_RECORD_CASSETTES=1`; replays are free (`LLM_MODE=replay`). No Compass cassettes exist yet, and a prompt edit invalidates older ones.
3. **This page has no live result.** Nothing here says how fast, how costly or how well the real model does Compass's jobs; the numbers on [the package page](../packages/compass.md#measured-behaviour-mock-mode) are mock-mode numbers.

## 6. Troubleshooting

| Symptom | Cause | Fix |
| --- | --- | --- |
| `[Errno 48] address already in use` or the app exits at start on 8110 | another process holds the port (often a previous `just compass-dev`) | `lsof -nP -iTCP:8110 -sTCP:LISTEN` (macOS) or `netstat -ano \| findstr :8110` (Windows), stop that process, or start with `--port 8111`. Never kill processes that are not yours |
| `Refusing to listen on <host>: this server is using dev authentication` (exit 2) | non-loopback `--host` without `COMPASS_API_TOKENS` | bind `127.0.0.1`, or configure a token table |
| `401 unauthorized` from every call | missing or wrong bearer token, or `X-Tenant-Id` or `X-User-Id` missing or malformed (all failures look the same on purpose) | send all three headers; check `COMPASS_DEV_TOKEN` |
| `404 not_found` on a session you just created | the session belongs to a different tenant or user header than the one you are using | use the same `X-Tenant-Id` every time |
| `connection refused` / `OperationalError` in the log, `/readyz` 200 but session calls answer 500 `internal_error` | the database is not running or not migrated | `just db-up`, check `uv run python scripts/dev_db.py status`, `just compass-migrate`; or use `--memory` |
| `No PostgreSQL available: ...` from `db-up` | `scripts/dev_db.py` found no `pg_ctl` | set `MDE_PG_BIN` to a PostgreSQL 16 `bin` folder (see section 1) |
| Integration tests fail with a database error | the private cluster is down or on another port | `just db-up` (the `compass-test-int` recipe already does); `MDE_PG_PORT` must match |
| `just compass-test-int` leaves `mde_test_compass_*` databases behind | a run was killed before cleanup | drop them with `psql` on port 54329; never touch databases you did not create |
| A turn ends with an `error` event `turn_failed` | an exception inside the turn: when live calls are forbidden (`MDE_FORBID_LIVE`) the gateway raises `LiveCallForbidden`, which Compass does not hide behind a fallback; otherwise read the server log line `compass_turn_failed` | in mock mode this should not happen: report it with the log. In live mode check `LLM_MODE` and `MDE_FORBID_LIVE` |
| `CassetteMissing: no cassette for cmp.<call> v1 (key ...)` | `LLM_MODE=replay` and the rendered request has no recorded cassette (none exist for Compass yet; any prompt, schema, model or effort change invalidates old ones). Replay never goes live | use `LLM_MODE=mock` (the default) for development; record only in an authorised live batch. A worktree replays only cassettes already in the main checkout |
| `budget_exceeded` (429) or calls showing `fallback` with a budget reason | the Compass cap (USD 2.85, which is 95% of 3.00, in total, or 1.00 per session) or the gateway cap was reached; in live mode the counter starts from the ledger, so spend of earlier batches counts; the engine used the deterministic fallbacks | read the call log and `GET /v1/compass/budget`; `just budget`; raise nothing: caps only go down |
| The page says a part is thin (`package_thin`), or the package says "written without the model" | a package call failed and the floor wrote its piece (always so in mock mode) | live: read the call log for `outcome: fallback` |
| The Brief does not become approvable | a `must` slot is empty, a high-impact assumption has no decision, a hand-off probe has not passed, or the hash is stale | read `blockers` in the `brief_ready` event or `footer.blockers`; decide the assumption or edit the slot, then approve the **latest** version and hash |
| Enterprise gate says "Waiting for approval from: approver" | an approval counts only from a contributor with the role `approver` | send the gate decision with `contributor_id: "approver"` (created with the session); approving does not change the hash |
| An upload answers with a plain message instead of reading the file | that is the designed failure path (HTTP 200, one bad file never stops the rest): password protected, damaged, unsupported type, too many pages or files, a duplicate (same sha256), a scanned PDF page with no text layer (never OCRed) | send an unprotected copy, a PDF with a text layer, or paste the text; a message over 3000 characters is read as a document |
| `413 too_large` on an upload | the file is over 15 MB | send a smaller file or split it |
| A link is refused ("not a public web page", "needs a sign-in") | the SSRF guard: private or internal address, credentials in the URL, odd port, or a page behind a sign-in | paste the text or upload the file |
| The metrics report shows 8 of 9 targets | the median of questions per Brief is 8 against a target of 7 (see [the package page](../packages/compass.md#measured-behaviour-mock-mode)); not a failure of the run | none needed; the lever is a catalog decision on `auth.account_model` |
| UI shows English strings only or a blank page | the strings call failed or the browser blocked inline script (CSP) | open `/v1/compass/strings/en`; the UI has no inline script and needs no build step |
| psycopg async errors on Windows (`ProactorEventLoop`) | Compass's launcher does not set the selector loop policy before uvicorn starts its loop (unverified on Windows) | use `--memory`, or run on macOS or Linux |

### Troubleshooting the interview

The checks below use the API of the planner engine ([api/compass.md](../api/compass.md)); `GET .../brief` is the Brief with `meta.interview`, `GET .../qa` the questions and answers, `GET .../calls` the call log.

* **A fallback was used (`meta.interview.fallback_count` above 0, a card with `fallback: true`, a call with `outcome: fallback`).** A fallback is a failure. The server log line `compass_call_fallback` names the call and the reason (a validator message, a timeout, an empty output, or a budget stop). In mock mode the count must be 0; a non-zero count there is a bug, report it with the log. In a live batch fix the prompt, schema or validator offline and run the batch again; never hide it. The count covers the planner, auditor, rephraser, summary and compile; a fallback of `cmp.understand_turn` or another call is only in the call log.
* **The first questions are plain catalog cards, not about the project.** The planner's questions were all rejected (code validators, then the auditor, then one repair) and the engine took the flagged registry cards (`origin: "fallback"`). The reasons are stored with the run: in PostgreSQL, table `compass_batches`, columns `rejected` (each question id with its reasons, written as `<issue code>: <message>`) and `verdicts`, plus `used_fallback` and `repaired`. Fix the prompt (`calls/plan_questions/system_package.jinja`, or `system_batch.jinja` with the package off) or the rule it trips offline; do not loosen a validator to make a batch pass.
* **Budget reached.** `GET /v1/compass/budget` shows `spent_usd` at or past `effective_stop_usd` (or the session at 1.00): every further call falls back with a budget reason. The counter starts from the ledger in live mode (section 5), so spend of earlier batches counts. Only `just budget` and the owner can say what is left; the caps do not go up.
* **Still seeing the catalog's questions.** The legacy engine is on. Unset `COMPASS_INTERVIEW_ENGINE` (read when the service is built, so restart).
* **Too many or too few questions.** Read `meta.interview`: the ceiling for this talk (`package_target`), `questions_asked`, `stop_reason`. The number is a ceiling, never a number to fill; the rules are in `config.InterviewPolicy.package_*` and `engine/question_checklist.py`. With `COMPASS_PACKAGE=off` the tiers apply (`budget_quick` / `_standard` / `_thorough`, `ask_more`).
* **No follow-up after a vague answer.** With the package on, answers are not followed up one by one; what stayed unclear is kept for the one last question. With it off: a high-impact need that is `partial` or `vague` gets one follow-up, once.
* **"I do not understand" or "I do not know" does nothing.** It works on the planner engine, for a pending planned question, with a short phrase from the phrase tables (at most 8 words). The first requests re-word or simplify; the next one makes "You decide" assume visibly.
* **A thing the person said is missing from the Brief.** `GET .../qa` shows the facts each answer produced; `domain_facts` in `GET .../brief` must hold every active fact that no slot cites. `meta.interview.facts_unreferenced` above 0 means the compile left a fact out and code placed it anyway (report it); `facts_not_used` counts facts the compile dropped with a reason.

## Where things are

| What | Where |
| --- | --- |
| Package and its README | `agents/compass/`, [README](../../agents/compass/README.md) |
| Catalog data (slots, frames, families) | `agents/compass/src/mde_compass/catalog/` |
| Call folders | `agents/compass/src/mde_compass/calls/<name>/`, [catalog page](../prompts/compass-calls.md) |
| Migrations | `agents/compass/src/mde_compass/store/migrations/` |
| Test UI (global front end, not in the agent) | `apps/web/console/` (`agents/compass/` screens, `shared/`, `index.html` shell), [README](../../apps/web/README.md); tests in `apps/web/tests/` |
| Engine modules | `agents/compass/src/mde_compass/engine/`, listed on the [package page](../packages/compass.md#package-modules) and [interview modules](../packages/compass.md#interview-modules) |
| Build prompt 02 and the "before" evidence | `docs/compass/build-prompts/`, `docs/compass/evidence/before-first-questions.json` |
| The package: design and order | [AGENT-1-DESIGN](../frontend-engine/AGENT-1-DESIGN.md), [prompt 14](../build-prompts/14-compass-complete-package-prompt.md) |
| Decisions | D-084 to D-086 (first build), D-282 to D-285 (the complete package) and D-090 to D-099 (AI-planned interview) in [DECISIONS.md](../implementation/DECISIONS.md), [ADR 0015](../adr/0015-ai-planned-interview-and-interview-memory.md); status in the Compass sections of [PROGRESS.md](../implementation/PROGRESS.md) |
