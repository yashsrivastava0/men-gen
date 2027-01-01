# Mobigen

An AI mobile-app builder. You describe an app, answer a few questions, approve a plain-language Brief and then a plan, and get a working Expo / React Native app.

1. **Compass** asks and writes the Brief. You approve it.
2. **Research** looks up how good apps solve it, with a source for every find.
3. **Spec** writes the build book, **Verify** reads it once more. You pick a look and approve the plan.
4. The **harness** builds the app from the approved book, tests it and shows it.

More on one page: [docs/architecture/overview.md](docs/architecture/overview.md).

## Try it

Free practice: no key, no network, made-up answers. You need `uv`, Node 24 and `pnpm`.

```bash
uv sync --all-packages
(cd apps/web/app && pnpm install)
uv run python scripts/flow.py
```

Open <http://127.0.0.1:5180/>. Ctrl+C stops everything.

With `just` (`uv tool install rust-just`) the same is `just flow`. `just --list` shows all commands.

**Real models** cost money: read [live-llm-budget](docs/runbooks/live-llm-budget.md), then start with `LLM_MODE=live`. **From an idea to a running app:** [make-an-app](docs/runbooks/make-an-app.md).

## Work on it

| You want | Go to |
| --- | --- |
| set up, start, check, database | [docs/runbooks/local-dev.md](docs/runbooks/local-dev.md) |
| rules and commands (people and assistants) | [CLAUDE.md](CLAUDE.md) |
| what is being worked on | [docs/implementation/CURRENT_STATE.md](docs/implementation/CURRENT_STATE.md) |
| the folders, and who may import whom | [docs/architecture/repo-layout.md](docs/architecture/repo-layout.md) |
| the harness | [harness/README.md](harness/README.md) |
| something fails | [docs/runbooks/troubleshooting.md](docs/runbooks/troubleshooting.md) |
| every document | [docs/README.md](docs/README.md) |
