# Mobigen

An AI mobile-app builder. You describe an app, answer a few questions, approve a plain-language Brief and then a plan, and get a working Expo / React Native app.

| # | Engine | What it does | Folder |
| --- | --- | --- | --- |
| 1 | **Compass** | asks and writes the Brief. You approve it | `agents/compass` |
| 2 | **Research** | looks up how good apps solve it, with a source for every find | `agents/research` |
| 3 | **Spec** | writes the build book. You pick a look and approve the plan | `agents/spec` |
| 4 | **Verify** | reads the finished book once more, inside Spec's run or alone | `agents/verify` |
| 5 | **Harness** | builds the app from the approved book, tests it and shows it | `harness/` |

The website in `apps/web/app` leads a person through steps 1 to 4; the harness is started by hand today. More on one page: [docs/architecture/overview.md](docs/architecture/overview.md).

## Start

You need `uv`, Node 24 and `pnpm`. Once:

```bash
uv tool install rust-just
```

```bash
uv sync --all-packages && (cd apps/web/app && pnpm install) && (cd harness && pnpm install) && (cd harness/template && pnpm install)
```

Then the agents and the website together, on <http://127.0.0.1:5180/>. Ctrl+C stops everything:

```bash
just flow
```

This is **practice mode**: no key, no network, no cost, made-up answers. From an idea to a running app, step by step: [make-an-app](docs/runbooks/make-an-app.md).

## Keys and settings: one file

All five engines read one `.env`, here in the main folder. It stays on your computer: git never takes it. This makes one, and leaves an existing one as it is:

```bash
cp -n .env.example .env
```

Fill in one key of a model maker. Real models cost money: read [live-llm-budget](docs/runbooks/live-llm-budget.md), then set `LLM_MODE=live`. Without that, everything stays practice.

## One engine alone

| Command | Starts |
| --- | --- |
| `just flow compass` | Compass with its own page, <http://127.0.0.1:8110/ui/> |
| `just flow research` | Research, port 8120 |
| `just flow spec` | Spec, port 8130 |
| `just flow verify <book>` | Verify reads one build book, prints what it found and ends |
| `just flow harness <book or app>` | the builder with its window (Studio) |
| `just flow web` | the website alone |

Ports, memory and what each needs: [run-one-part](docs/runbooks/run-one-part.md).

## Any model

No engine depends on a model maker. Anthropic, OpenAI, Google, Meta, and any other maker through OpenRouter: the model is a setting.

| For | Setting |
| --- | --- |
| all four agents | `MODEL_ROUTES=<model>` |
| one agent | `COMPASS_MODEL_ROUTES`, `RESEARCH_MODEL_ROUTES`, `SPEC_MODEL_ROUTES` or `VERIFY_MODEL_ROUTES` |
| the harness | `--model <model>` ([more](harness/README.md#choosing-the-model)) |

`just doctor` shows which model each agent would use and whether its key is there, never the key. All makers, keys and examples: [use-another-model](docs/runbooks/use-another-model.md).

## Work on it

| Command | Does |
| --- | --- |
| `just check` | the tests near your change, lint and types. Whole suites run on GitHub, each part on its own |
| `just check spec` | everything of one part: `compass research spec verify spec-core shared web harness repo` |
| `just ram` | what the project is running and how much memory it holds; `just ram --stop` ends leftovers |
| `just tidy` | old branches and worktrees that are fully in `main`; `just tidy --yes` removes them |
| `just --list` | all commands |

| You want | Go to |
| --- | --- |
| rules and commands (people and assistants) | [CLAUDE.md](CLAUDE.md) |
| what is being worked on, what is open | [CURRENT_STATE](docs/implementation/CURRENT_STATE.md), [PROGRESS](docs/implementation/PROGRESS.md) |
| set up, database | [local-dev](docs/runbooks/local-dev.md) |
| several sessions, cloud machines | [sessions-and-cloud](docs/runbooks/sessions-and-cloud.md) |
| the folders, and who may import whom | [repo-layout](docs/architecture/repo-layout.md) |
| something fails | [troubleshooting](docs/runbooks/troubleshooting.md) |
| every document | [docs/README.md](docs/README.md) |
