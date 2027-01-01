# Where data lives

Each agent owns its own store. No agent reads another's tables or folders; they exchange files ([flow-and-gates](flow-and-gates.md)).

| Who | Store by default | Other |
| --- | --- | --- |
| Compass | PostgreSQL, tables `compass_*` | `--memory`: nothing is kept after the stop |
| Research | files, `agents/research/.runtime/runs/<run>/` | PostgreSQL with `RESEARCH_STORE=postgres`, tables `rsch_*` |
| Spec (with Verify) | files, `agents/spec/.runtime/runs/<run>/` | none, no database |
| Gateway | the ledger `data/.budget/ledger.jsonl` with its guard file | the trace `data/trace/calls.jsonl` |
| Harness | its own folders | see `harness/README.md` |

`just flow` in practice mode keeps runs apart in `data/practice/`.

## PostgreSQL

One private cluster on port **54329** (`just db-up`, [ADR 0008](../adr/0008-private-postgres-and-docker-paused.md)). Never 5432, never SQLite. Tests make a database of their own and drop it.

Each agent has its own tables, its own Alembic folder and its own version table, so agents can share a database without knowing each other:

| Agent | Migrations | Version table | Migrate |
| --- | --- | --- | --- |
| Compass | `agents/compass/src/mde_compass/store/migrations/versions/` | `compass_alembic_version` | `just compass-migrate` |
| Research | `agents/research/src/mde_research_agent/store/migrations/versions/` | `research_alembic_version` | `just research-migrate` |

Migrations are append-only: a released one is never edited ([rules](../ai/rules/migrations.md)).

### Compass

| Tables | Hold |
| --- | --- |
| `compass_sessions`, `compass_events` | the talk; outgoing events have a gapless `seq`, which the event stream replays |
| `compass_brief_versions` | every version of the Brief with its hash. A trigger refuses a change of its content; one baseline for a label in a session |
| `compass_slots`, `_features`, `_assumptions`, `_research_requests`, `_glossary`, `_contributors`, `_change_sets` | parts of the Brief, for searching |
| `compass_sources`, `_chunks`, `_claims` | uploaded documents and what was read in them |
| `compass_questions`, `_qa`, `_facts`, `_interview_summary`, `_batches` | the memory of the interview ([ADR 0015](../adr/0015-ai-planned-interview-and-interview-memory.md)). A fact is never deleted |
| `compass_call_log` | one line for each model call, without prompt text |

### Research

`rsch_runs` (one active run for a program, by a partial unique index), `rsch_events`, `rsch_results`, `rsch_decisions`. The last three are append-only by trigger.

### Rules for both

- The Brief, an event or a result is one `jsonb` value; that is the truth. Other columns are there for searching.
- Every query filters by `tenant_id`; in Compass the keys between tables include it too. An id of somebody else looks exactly like one that does not exist.
- Times are `timestamptz` in UTC, money is integer micro-dollars, ids are prefixed ULIDs.
- Never hold a transaction during a model call.
- The memory store and the PostgreSQL store pass the same contract tests (`store/contract.py`).

## A Spec run folder

`run.json` (state, hashes, chosen look), `events.jsonl`, `checkpoints/` (the saved answers), and the printed book with `records.json`. What each file means: [api/spec-agent](../api/spec-agent.md) and [packages/spec-agent](../packages/spec-agent.md).
