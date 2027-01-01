# Folders and who may import whom

| Folder | What is in it |
| --- | --- |
| `agents/compass`, `research`, `spec`, `verify` | one agent each: `src/`, `tests/`, its `README.md`; what it writes while running is in `.runtime/` (not in git) |
| `harness/` | agent 5, TypeScript, with its own `CLAUDE.md`, packages and tests |
| `apps/web/app` | the website (React, Vite) |
| `apps/web/console` | the plain test page that Compass serves at `/ui/` |
| `apps/research-console`, `apps/spec-bench` | the own pages of Research and Spec, served by them |
| `packages/core` | settings, logging, redaction, ids, hashing, money |
| `packages/contracts` | frozen models; the gateway part is what is used ([contracts](../packages/contracts.md)) |
| `packages/llm-gateway` | the only code that calls a model |
| `packages/persistence` | small PostgreSQL helpers |
| `packages/spec-core` | the build book and the Spec pack: models, checks, printing |
| `packages/compass-intake` | reads a Compass export and a research book, for Spec |
| `evals/` | measures the quality of results ([eval-plan](../evals/eval-plan.md)) |
| `tests/` | tests that span parts: `contract`, `edge`, `security`, `live` |
| `scripts/` | start, check, tidy, trace, database, exports |
| `docs/` | all documents |

Not in git: `data/` (practice runs, trace, budget ledger, the private Postgres), `.cache/`, `.venv/`, `node_modules/`, `agents/*/.runtime/`.

The Python packages are one `uv` workspace with one lock file. The website and the harness have their own.

## Who may import whom

`just layers` checks `.importlinter`. A line may import the lines below it, never its neighbours:

```
mde_compass | mde_research_agent | mde_spec_agent | mde_verify_agent
mde_llm_gateway | mde_persistence | mde_spec_core | mde_compass_intake
mde_contracts
mde_core
```

On top of that:

- Research may not import `mde_persistence`, `mde_spec_core` or `mde_compass_intake`; Compass only core, contracts, the gateway and persistence; Spec not persistence; Verify not persistence and not compass-intake.
- Spec starts Verify through an entry point (`mde.spec.verify`, `mde.spec.verify.book`), never by an import.
- Only `mde_llm_gateway` imports a vendor's SDK. No agent framework and no SQLite anywhere.
- `mde_core` and `mde_contracts` do no network, database or web work.

**Why.** An agent can be changed, replaced or tested alone. Two agents that need the same thing exchange a file; if they need the same code, it moves to `packages/`.

## A new agent

Follow [ADR 0012](../adr/0012-compass-package-boundaries-and-layering.md) (own folder, own tables, own pages) and [ADR 0014](../adr/0014-call-spec-registration-from-agent-packages.md) (model calls live in the agent). Add it to the workspace, to `.importlinter` and to `scripts/check.py`.
