# Runbook: run one part alone

Every part starts alone with one command, from the repository's folder. Nothing else has to run. The commands below are
**practice**: free, no key, no database, no real AI. Ctrl+C stops what the command started, and nothing else.

| Part | Command | You get | Memory |
| --- | --- | --- | --- |
| Compass (1) | `just flow compass` | its page, <http://127.0.0.1:8110/ui/> | 0.1 GB |
| Research (2) | `just flow research` | its page, <http://127.0.0.1:8120/>. What it finds is made up | 0.15 GB |
| Spec (3) | `just flow spec` | its page, <http://127.0.0.1:8130/> | 0.15 GB |
| Verify (4) | `just flow verify <book>` | what it found, in the terminal; then it ends. The book is not changed | 0.1 GB |
| Harness (5) | `just flow harness <book or app>` | Studio, <http://127.0.0.1:5289/studio> | 0.3 GB to look at an app; about 1 GB and more while it builds |
| Website | `just flow web` | <http://127.0.0.1:5180/>. Without the agents it plays a recorded example | 0.7 GB |

`just flow` with no name starts Compass, Research, Spec and the website. Verify and the harness are never part of that, and
each wants a terminal of its own. Without `just`: `uv run python scripts/flow.py ...` with the same words.

Once before: `pnpm install` in `apps/web/app` (website) or in `harness/` and `harness/template/` (harness, Node 24.3 or later).

## Verify

`<book>` is the folder Spec wrote (it holds `records.json`), or the run folder around it. Left out, it is the book Spec wrote
last on this computer. To try it without a run of your own:

```bash
just flow verify docs/spec-agent/outputs/stand-in-2026-12-25/run_01MAPJBN8DD3ME1P9J6J4DM8ZH
```

- `--out <file>` also writes the whole review as JSON.
- In practice only code looks at the book: lost choices, open points, buttons that say nothing. The questions for a model are
  asked with `LLM_MODE=live` (about USD 0.04 for a six-screen book).
- It ends with 0 when everything was checked (findings or not), 1 when a question got no answer, 2 when the book or the
  settings cannot be used.
- It reads books in the form Spec writes today. The two hand-written stand-in books (`gym-classes`, `plant-shop`) are refused,
  with the places named.
- To let Spec's writers also answer what it finds, on a copy of a run: [spec-agent](spec-agent.md), `book verify`.

## The harness

- **The name of an app** opens it, paused. Left out, it is the app built last.
- **A book folder** starts a new build, which takes long and, live, costs money. So that never happens without a name. The
  example book:

  ```bash
  just flow harness docs/spec-agent/outputs/golden-2027-01-01/plant-shop/book --country IN --currency INR --allow-unverified-hash
  ```

- Everything after the name goes to the harness's own `studio` command: `--model`, `--settings`, `--port`, `--max-usd`.
- The first start prepares Studio's page (about a minute). Ctrl+C lets the running step finish, which can take minutes; a
  second Ctrl+C stops at once. Published work is safe either way.
- All its other commands (`check`, `build`, `status`, `models` and so on): [harness/README.md](../../harness/README.md).

## With real models

`LLM_MODE=live` in front of the same command, and a key in `.env`. That is the only switch. Live, Compass keeps its projects in
Postgres (`just db-up`, `just compass-migrate`) or takes `--memory`. What it may cost: [live-llm-budget](live-llm-budget.md).

**Which model.** Any maker, without a code change:

| For | Set |
| --- | --- |
| agents 1 to 4 | `MODEL_ROUTES=muse-spark-1.3` in `.env` or in front of the command |
| one agent alone | `VERIFY_MODEL_ROUTES=...` (also `COMPASS_`, `RESEARCH_`, `SPEC_`) |
| the harness | `--model muse-spark-1.3` behind the command |

Each maker has its own key: `ANTHROPIC_API_KEY`, `OPENAI_API_KEY`, `GEMINI_API_KEY`, `META_API_KEY`, and `OPENROUTER_API_KEY` for
the models of every maker. The names and examples are in `.env.example`; the harness's choices are in
[harness/README.md](../../harness/README.md#choosing-the-model). A missing key or an unknown name is said before any call.

```bash
LLM_MODE=live VERIFY_MODEL_ROUTES=muse-spark-1.3 just flow verify <book>
LLM_MODE=live just flow harness <book> --model muse-spark-1.3 --country IN --currency INR
```
