# `mde_contracts`

Pydantic models and `Protocol`s only, **no I/O** (`packages/contracts`). It depends on `mde_core` and Pydantic. Frozen at v1 (`CONTRACTS_VERSION` is `1.0.1`); only the lead changes it: [ADR 0011](../adr/0011-contract-evolution-additive-only.md), `docs/ai/rules/contracts.md`.

## What is used today

| Module | Holds | Used by |
| --- | --- | --- |
| `gateway` | `CallSpec`, `CallContext`, `CallResult`, `Usage`, `Citation`, `BudgetStatus`, the `GatewayClient` protocol | every agent and the gateway |
| `common` | `Frozen` (the base model), `CONTRACTS_VERSION` | the gateway |

The other modules (`slots`, `cards`, `events`, `brief`, `research`, `plan`, `spec`, `gates`, `policy`, `content`, `calls`, `registry`, `engines`, `records`, `ports`) are the vocabulary of the first version of the pipeline, whose code was removed on 2027-01-01 (D-524). No agent imports them. Do not build on them:

- the Brief of today is `mde_compass.domain` (Compass), read through [`mde_compass_intake`](compass-intake.md);
- the build book of today is `mde_spec_core.book` ([spec-core](spec-core.md)).

Their comments still name removed packages, because the package is frozen. `docs/api/schemas/` holds their JSON Schemas.

## Rules every model obeys

- No network, database, file or subprocess (`.importlinter` forbids the libraries).
- Output models of a model call must convert to a strict schema: no open objects, no free-form JSON, depth 5 or less, closed lists as `Literal`.
- Ids are prefixed ULIDs; money is integer micro-dollars; times are timezone-aware UTC.

## Change and test

After a change: `just export-schemas`, and commit `docs/api/schemas/` (`uv run python scripts/export_schemas.py --check` reports a difference).

```bash
uv run pytest packages/contracts
```
