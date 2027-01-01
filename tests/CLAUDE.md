# tests/ (tests that span parts)

The tests of one agent or package are in its own `tests/` folder. Here is only what belongs to none of them.

- `contract/`: one agent reads what another really writes. Both Compass readers agree; every field of the package reaches Research.
- `edge/`: 200 hard cases for Spec (broken input, sizes, languages, money, stops). `edge_support/` holds the helpers.
- `security/`: scans over the whole repository (secrets, banned code, slow patterns, `LLM_MODE=live` as the only way to live) and the tests of `scripts/`.
- `live/`: the gateway against a real model. Lead or owner only: `LLM_MODE=live just live-smoke`.
- `cassettes/`: recorded model answers; the format is in `FORMAT.txt`. None yet.

`conftest.py` puts the repository root on the path, so `evals` can be imported.

**Run:** `just check` picks the tests a change needs. By part: `just check repo` has `security/`, `just check spec` has `edge/`, `just check shared` has `contract/`. One file: `uv run pytest <file>`.

**Rules:** `docs/ai/rules/tests.md`. Offline, no SQLite, never read `.env`. A planted secret carries `# secret-scan: allow` on the same line. Never print a secret, also not in an assertion.
