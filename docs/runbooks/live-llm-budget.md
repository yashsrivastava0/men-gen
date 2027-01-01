# Runbook: live runs and their budget

For the lead and the owner. Subagents never run live. How the guard works: [llm-gateway](../architecture/llm-gateway.md), [ADR 0005](../adr/0005-budget-guard-fails-closed.md).

**`LLM_MODE=live` is the only switch.** It stands in the environment of the process that makes the calls. Tests set `MDE_FORBID_LIVE=1`, so a test never goes live by accident.

## The limits

| What | Setting | Default |
| --- | --- | --- |
| all live calls that use the shared ledger | `LLM_BUDGET_USD` | 6.00; more than 8.00 is cut to 8.00 |
| Compass alone | `COMPASS_LIVE_BUDGET_USD` | at most 3.00 |
| Research, its app | `RESEARCH_LIVE_BUDGET_USD`, `RESEARCH_TRIPWIRE_USD` | 5.00, 4.50 |
| Spec and Verify | `SPEC_LIVE_BUDGET_USD`, `SPEC_TRIPWIRE_USD` | 5.00, 4.50 |

Research and Spec count by periods in ledgers of their own (`data/.budget/research/`, `data/.budget/spec/`). Each kind of scope (session, research run, eval, test) has a cap in `packages/llm-gateway/src/mde_llm_gateway/budget.yaml`. The harness counts its own money.

Set a limit in the vendor's dashboard too. Our guard cannot see what other programs spend.

## Before a live run

1. `uv run python scripts/doctor.py`: is the key of every vendor you use set? (Names only.)
2. `just budget`: what is left.
3. `MODEL_ROUTES` names the models, for example `MODEL_ROUTES=claude-haiku-5-5`, and `SPEC_MODEL_ROUTES` and the like those of one agent: [use-another-model](use-another-model.md). Prices are in `pricing.yaml`; check them against the vendor's page now and then.

## What can run live

```bash
LLM_MODE=live just live-smoke                                # the gateway alone, at most USD 0.30
LLM_MODE=live just flow                                      # all agents and the website
LLM_MODE=live uv run python -m evals.compass.live_talk       # whole Compass talks
LLM_MODE=live uv run python -m evals.spec_book.cases run --live   # the small cases of the build book
```

One agent alone: [compass](compass.md), [research-agent](research-agent.md), [spec-agent](spec-agent.md). The whole way to an app: [make-an-app](make-an-app.md).

One run at a time. Afterwards look at `just budget` and `just trace` (calls that failed, were repaired or cut off) and fix what they show before you pay for the next run.

To keep the answers, set `MDE_RECORD_CASSETTES=1` for the run. `LLM_MODE=replay` then plays them back for free, and never goes live: a changed prompt, model or schema is a `CassetteMissing`.

## Reading the budget

```bash
just budget                                                  # text
uv run python -m mde_llm_gateway.budget_cli --json
uv run python -m mde_llm_gateway.budget_cli --scope eval     # one kind of scope
uv run python scripts/spec_spend_check.py                    # Spec's own record
```

| Level (spent and reserved) | What happens |
| --- | --- |
| 50% | one warning in the log |
| 80% | only calls whose purpose starts with `must-run`; only our own code can say that |
| 95% | every call is refused |

An agent that gets `BudgetExceeded` uses its fallback or stops. It never tries again.

## When money was booked and not settled

A call reserves its worst case first. If the process dies, the reservation counts as spent after ten minutes and is never given back: the vendor may have billed it. A timeout or a cut connection also books the worst case. So the ledger can be a little ahead of the invoice.

## When the ledger is damaged

The ledger (`data/.budget/ledger.jsonl` in the main checkout) has a guard file. If the ledger was deleted, cut or changed, live calls stop with `LedgerIntegrityError`. Never reset it to "get budget back"; the steps are in [troubleshooting](troubleshooting.md#4-the-ledger).

## When something looks wrong

| Error | Meaning |
| --- | --- |
| `LiveCallForbidden` | `LLM_MODE` is not `live`, or `MDE_FORBID_LIVE` is set in your shell |
| `UnknownModelPrice` | the model has no row in `pricing.yaml`. Add the real price, never a guess |
| `BudgetExceeded` | `details` says which limit: a `scope`, a `tripwire`, or `unknown_scope_kind` |
| `CircuitOpen` | five failures in a row; the route rests for 30 seconds |
| `StructuredOutputError`, "cut off (max_output_tokens)" | thinking used up the answer's tokens, twice. Raise `max_output_tokens` of that call or lower its effort |
