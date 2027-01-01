# `mde_persistence`

Small PostgreSQL helpers (`packages/persistence`). No tables, no migrations: each agent owns its own ([data model](../architecture/data-model.md)). Compass uses it; Research has its own copy of the engine code, because its package may not import this one.

```python
from mde_persistence import create_engine, normalize_url, redact_url
from mde_persistence.db import ensure_selector_loop_policy
from mde_persistence.jsonutil import clean_text, dump, strip_nul, utc, utc_required
```

| Helper | What it does |
| --- | --- |
| `create_engine(settings, url=None)` | the async engine: five connections, no overflow, a ping before use. The address comes from `DATABASE_URL` unless `url` is given |
| `normalize_url` | makes every address use psycopg 3; refuses any other database or driver (no SQLite) |
| `redact_url` | the address without its password, for logs and errors |
| `ensure_selector_loop_policy` | Windows only: psycopg's async mode needs the selector event loop. Call it before the loop exists |
| `strip_nul`, `clean_text`, `dump` | remove NUL characters, which PostgreSQL refuses in `text` and `jsonb` |
| `utc`, `utc_required` | a database time as timezone-aware UTC |

Never use port 5432. Test, no database needed: `uv run pytest packages/persistence`.
