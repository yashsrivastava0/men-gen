# Morning note, 2026-12-31

**Verdict:** a practice build of Box by Box now reaches the first preview, but it writes only 2 of its 20 screens; the other 18 are placeholders. No real model has ever answered, and nothing ran on a Mac or a phone.

| | What |
| --- | --- |
| **Seen working** (Linux, no key) | offline checks (1094 passed, 33 skipped); the reference app builds, serves and passes its browser tests; every screen of the sample books opens (placeholder pages); database switch; one AI key is enough (fake keys); **a clean Box by Box build to the first preview** (about 85 minutes; killed once for lack of memory, then resumed) |
| **Not done** | the whole-build test `practice-build.test.ts` has not run to its end; the gym app (your first test) has not reached the first preview: two faults in its sample book are fixed, and the free practice run still stops at the shared parts, because the practice script writes a skipped test for the sign-in calls and the harness refuses it; five changes and a restore were never tried; the backend step is fixed but no whole build has gone through it |
| **Not proven** | any real model; the Mac's safety box; any phone; a whole app on a PostgreSQL server; screens written by a real model |

The second session's work is in [LANE-2](LANE-2.md) (the unwritten items) and [LANE-3](LANE-3.md) (Studio, a window on a running build).

## Test it on your Mac

Run everything from `harness/`. Node 24.3 or newer. Expect faults: your first run is also the first on a Mac after this night, and the first with a real model.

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
(cd .. && cp -n .env.example .env)
```

Put `ANTHROPIC_API_KEY` or `OPENAI_API_KEY` in the `.env` at the top of the repository. Never paste a key into a chat. This next command calls no model and shows which model each job gets:

```bash
LLM_MODE=live node src/cli/main.ts models
```

### 3. The small app first (8 screens)

No run of this app has got past the shared parts, and no real model has been tried. Watch the first minutes. If it keeps asking about the same step, pause with Ctrl+C and send me the logs. Do not add `--answers yes`: it answers "Try again" without end.

```bash
LLM_MODE=live node src/cli/main.ts build ../docs/spec-agent/outputs/stand-in-2026-12-31/gym-classes/book --country DE --currency EUR --allow-unverified-hash
```

Open it again later (or use `studio` in place of `open` to watch files and faults):

```bash
node src/cli/main.ts open gym-classes
```

Pause with Ctrl+C once. A paused or stopped build goes on with `LLM_MODE=live node src/cli/main.ts resume gym-classes`. A build that was killed can leave its preview server running on port 5290; stop it before the next build.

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

Screen pictures: [shots](shots/) (the newest build: `box-by-box-preview1/`, taken during the fixing run).
