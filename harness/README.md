# The coding harness (agent 5)

Takes agent 3's build book and turns it into a working mobile app: Expo / React Native in front, a small Node server behind it, tests, a running preview, and changes by chat afterwards.

**What works today and what is not proven yet: [STATUS.md](../docs/harness-study/implementation/STATUS.md).** Read it before trusting anything here.

## Run it

```bash
pnpm install && (cd template && pnpm install)
```

```bash
node src/cli/main.ts help
```

Without `LLM_MODE=live` a scripted **practice model** plays the workers: no key, no cost, no real AI. For real models, put one AI key in the `.env` **at the top of the repository** (`.env.example` there lists the names) and set `LLM_MODE=live`. `node src/cli/main.ts models` shows which model each job will use. A git worktree reads the main checkout's. A `harness/.env` from before is still read and wins, so delete it once its keys are in the one at the top.

### Choosing the model

Nothing here needs a code change. `models` shows the result before anything is spent: each job's model and whether its key is there.

| You want | Do this |
| --- | --- |
| nothing special | put one key in the `.env` at the top of the repository. A job gets the first model of its tier whose vendor has a key, so a Meta key wins, for the backups too (the lists in `config/settings.yaml`; to turn back, move the muse names to the end of each list) |
| **one model for every job** | `--model <id>`, for example `--model muse-spark-1.3`. For every build: a line `model: <id>` in `config/settings.yaml` |
| one vendor only | `--settings config/vendors/<vendor>.yaml` (table below) |
| another model for one job | in a file of your own for `--settings`, for example `jobs: {screen: {model: muse-spark-1.3}}` |
| a model that is not listed | add its record to `config/models.yaml` (name, window, largest answer, prices), then `--model <id>`. OpenRouter sells models of every maker with one key: copy the last record of that file |

```bash
node src/cli/main.ts models --model muse-spark-1.3
```

`--model` and `--settings` work with every command that may call a model (`check`, `build`, `resume`, `studio`, `wish` and so on), and the build remembers them. With one model for every job there is no backup: when it stops answering, the build pauses. A name that is not in `config/models.yaml` and a key that is missing are said in one sentence, before any call.

| File | Key | Good for |
| --- | --- | --- |
| `config/vendors/anthropic.yaml` | `ANTHROPIC_API_KEY` | a whole build |
| `config/vendors/gemini.yaml` | `GEMINI_API_KEY` | a whole build, if the account's daily limit per model allows it |
| `config/vendors/meta.yaml` | `META_API_KEY` | the same as the default with that key: Ember does most, Spark the look, the kit, the review and the third try, and each is the other's backup. Every request says its level, largest answer and a random ID of the build (Meta's own service has no Llama; take a Llama from OpenRouter). |
| `config/vendors/openrouter.yaml` | `OPENROUTER_API_KEY` | `check` and a few small tasks (50 requests a day without bought credits) |

Groq has no file: its free account allows 8,000 tokens a minute, far below one worker's first request.

### Money

Every build has its own limit (`budget.build` in the settings). `--max-usd 3` allows one run no more than that. `budget.vendor_total` is the most all builds together may spend with a vendor (USD 5 each for Anthropic, OpenAI and Meta as shipped); it is added up in `data/harness/spend.jsonl` of the main checkout. To go on after it is reached, raise the number or delete that file.

### After a run

```bash
node src/cli/main.ts trace <app>           # what happened and where the money went
node src/cli/main.ts trace <app> <task>    # one worker: its conversation and why it stopped
node src/cli/main.ts eval <app>            # the score card as JSON
```

## Studio: watch a build in one window

A view-only, editor-like window on a running build: files, code, live preview, progress, problems, chat. On the Mac, after `git pull`:

```bash
pnpm install && (cd template && pnpm install) && pnpm exec playwright install chromium
```

```bash
node src/cli/main.ts studio ../docs/spec-agent/outputs/stand-in-2026-12-31/gym-classes/book --country DE --currency EUR --allow-unverified-hash
```

Open the same build again with `node src/cli/main.ts studio gym-classes`. **This practice build stops at phase 1 today, so it shows files, code and the fault, but no running app.** For a running app in the preview, use the Box by Box book (command in the status page). What works and what was not tried: [LANE-3.md](../docs/harness-study/implementation/LANE-3.md).

## How it works, in eight lines

1. **Intake** reads the book, checks it, and stops with plain sentences if something is missing.
2. The book becomes the **app model**: one JSON file for the app and one for each screen.
3. **Generators** (plain code) write everything the model says exactly: routes, types, server calls, words, theme, example data, a starter file for every screen.
4. **Workers** (AI, one role each) write only what needs judgement: the look, the rules, the server functions, the components, the screens, the tests. Each may write in its own folder and nowhere else.
5. Tests are written first, by another worker than the one who builds the screen.
6. One **gate** builds and tests finished work and is the only way into the app. "Did not run" is never a pass.
7. The **conductor** (plain code) decides who works on what, side by side, and survives a crash.
8. The **page** shows the screens as they appear, the preview, the money spent, and takes your wishes.

## Where things are

| Folder | What is in it |
| --- | --- |
| `src/` | the harness. One folder is one part; each has an `index.ts` that says what it offers |
| `src/contracts/` | the shared types. Start here to understand the parts |
| `src/compose/` | puts all parts together: the best map of who needs whom |
| `template/` | the fixed app every build starts from: folders, libraries, runtime, ready component behaviour, test kit |
| `skills/` | the working instructions the AI workers read |
| `config/` | `settings.yaml` (who uses which model, limits, budget, plug-ins), `vendors/` (one vendor each), `models.yaml` (prices and abilities) |
| `tests/` | `unit/<part>/`, `integration/`, `fixtures/` |
| `scripts/` | small helpers: the layer check, samples, demos |
| `builds/` | what a run makes (not in git): `builds/<app>/live/` is the app itself |

## Finding a problem

| You see | Look at |
| --- | --- |
| a build that stopped | `builds/<app>/state/build.json`, then the last lines of `builds/<app>/logs/build.jsonl` |
| a screen that failed | `builds/<app>/logs/faults/<fault>.md`: what was checked, expected, got, and what was tried |
| what a worker did, and why it stopped | `trace <app> <task>`; raw: `builds/<app>/state/transcripts/<conversation>.jsonl` |
| an error inside the app | `builds/<app>/logs/app.jsonl`, or `/debug` on the preview's address |

## Rules for changing it

- `pnpm check` must pass: types, layers, unit tests. `pnpm test:int` runs the slow whole-pipeline tests.
- A part imports only `contracts` and `core`. Everything else comes in as an argument.
- Vendor names and model names live only in `config/` and `src/models/`.
- Files marked `GENERATED` are made again from the model. Change the generator, not the file.

The design and its reasons: [docs/harness-study](../docs/harness-study/README.md). The plan and folder tree: [PLAN.md](../docs/harness-study/implementation/PLAN.md).
