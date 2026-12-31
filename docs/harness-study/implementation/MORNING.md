# Morning note, 2026-12-31

**Verdict (draft, 01:45 UTC):** the harness is written and its offline tests pass, but a whole app build has **not yet been seen finishing**. No real model has ever answered. Nothing ran on a Mac or a phone.

| | What |
| --- | --- |
| **Done, seen on Linux with no key** | `pnpm check` green; the reference app builds, serves and passes its browser tests; every screen of the sample books opens (placeholder pages); database switch 6 of 6; one AI key is enough (fake keys); the second sample app passes `check`; the items in [LANE-2](LANE-2.md) and Studio ([LANE-3](LANE-3.md)) |
| **Not done** | one whole practice build to the first preview (running now); five changes and a restore; a whole build of the gym app (it stopped at phase 1 when the third session tried it) |
| **Not proven** | any real model; the Mac's safety box; any phone; a whole app on a PostgreSQL server; real screens (all pictures so far are placeholders) |

## Test it on your Mac

Run everything from `harness/`. Node 24.3 or newer. Expect faults: your first run is also the first run on a Mac after this night, and the first with a real model.

### 1. Free

```bash
git checkout main && git pull
```

```bash
cd harness && pnpm install && (cd template && pnpm install) && pnpm exec playwright install chromium
```

```bash
pnpm check
```

```bash
node src/cli/main.ts check ../docs/spec-agent/outputs/stand-in-2026-12-31/gym-classes/book --country DE --currency EUR --allow-unverified-hash
```

### 2. Cap the money, add one key

In `config/settings.yaml`, line `budget:`, change `build: 60000000` (USD 60) to `build: 8000000` (USD 8, the repository's ceiling for live calls). The harness counts money from the prices in `config/models.yaml`, so look at your provider's page too.

```bash
cp .env.example .env
```

Put `ANTHROPIC_API_KEY` or `OPENAI_API_KEY` in `.env`. Never paste a key into a chat. This next command calls no model and shows which model each job gets:

```bash
LLM_MODE=live node src/cli/main.ts models
```

### 3. The small app first (8 screens)

```bash
LLM_MODE=live node src/cli/main.ts build ../docs/spec-agent/outputs/stand-in-2026-12-31/gym-classes/book --country DE --currency EUR --allow-unverified-hash
```

Open it again later (or use `studio` in place of `open` to watch files and faults):

```bash
node src/cli/main.ts open gym-classes
```

A paused or stopped build goes on with `LLM_MODE=live node src/cli/main.ts resume gym-classes`.

### 4. When it fails, send back

- `builds/gym-classes/logs/build.jsonl`
- `builds/gym-classes/state/build.json`
- the folder `builds/gym-classes/logs/faults/`

Do not send `.env`.

## Your decisions

1. Partial books: accept with a warning (as built) or block?
2. The same key sent twice with different values: the server answers `not_valid`; the design says to repeat the first answer.
3. The spend limit for a full real build (the design guesses USD 25 to 50 for 20 screens, maybe double).
4. Real builds on a cloud machine need a Linux safety box. Build one, or keep them on the Mac?
5. How many of 7 things a new app's look must differ in from earlier ones (not checked today).
