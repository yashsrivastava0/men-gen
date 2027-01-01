# mde_persistence

**Job:** the PostgreSQL helpers Compass shares with any later agent: `create_engine` (pool of five), `normalize_url` (PostgreSQL through psycopg 3 only, no SQLite), `redact_url`, `strip_nul`, `utc`. Page: `docs/packages/persistence.md`.

It holds no tables. Each agent owns its tables and its migrations (`agents/compass/src/mde_compass/store/`, `agents/research/src/mde_research_agent/store/`). Never use port 5432.

**Test:** `uv run pytest packages/persistence` (no database needed).
