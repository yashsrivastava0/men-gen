# Make an app: from an idea to a running app

Written 2027-01-01. Every command runs from the repository root unless it says otherwise. Walked line by line
in a new clone on Linux on 2027-01-02, in practice mode: the set-up, `check`, the website from the idea to the book, and a
build up to its first preview and a changed text. A practice build of the coffee book ran to its very end, second preview
included, in 21 minutes. Not tried: a Mac, `phone`, `approve` and `--inputs`.

## The short way, when you already have a book

A "book" is the folder agent 3 writes (it holds `records.json`). You need Node 24.3 or later and pnpm, and for agents 1
to 4 also uv: `node --version`, `pnpm --version` and `uv --version` must each print a number. For real models you need a
key in the `.env` at the top of the repository. If there is no such file yet, `cp -n .env.example .env` makes one; write
your key behind `META_API_KEY=`. Nothing else has to be set: with that key every job runs on a Meta model, the
cheap one for most work and the strong one for the look, the kit and the review. An Anthropic key
(`ANTHROPIC_API_KEY=...`) works too and costs more; with both, Meta is used first.
`node src/cli/main.ts models` shows which model each job would use.

Once:

```bash
cd harness && pnpm install && (cd template && pnpm install) && pnpm exec playwright install chromium
```

You are in `harness/` now; stay there for the rest of this part. If pnpm ends with "Packages awaiting approval", there is
nothing to do.

First ask whether the book and this computer are ready. This is free and takes up to a minute. A try with the coffee book
that comes with the project:

```bash
node src/cli/main.ts check ../docs/spec-agent/outputs/stand-in-2027-01-02/coffee-preorder/book --country IN --currency INR --allow-unverified-hash
```

It must say **Ready: this book can be built**. Near the end stands a guess of the money and the time (for the coffee book on
Meta: USD 1.34 and 67 minutes). "Blocked" comes with a list of what to solve first, and what to do about it.

Then build:

```bash
LLM_MODE=live node src/cli/main.ts build "<book folder>" --country IN --currency INR --max-usd 2.50
```

It prints what the build will likely cost and what is left of the money limit, prints a line `Page:
http://127.0.0.1:...`, and builds. **Open that address yourself**: the browser does not open by itself. Use your own
country and currency codes (two and three letters, such as `IN` and `INR`). `--max-usd` is the most this build may spend;
when it is reached the build pauses and nothing is lost. For a stand-in book from `docs/` add `--allow-unverified-hash`, and
add `--answers yes` if nobody will be there to answer its questions. Leave the terminal open. Ctrl+C once
pauses: a paid step is finished first, which can take minutes (free checks are cut at once); Ctrl+C again stops at once, and what is published stays.

How long: a live build of 6 screens on 2027-01-02 had all six after 33 minutes, for about USD 1.03, and its first preview
after about an hour. In practice mode the first preview came after 11 minutes on a busy machine. A practice app looks crude
on purpose: it shows texts such as "Loading" and "did not load" all at once. The page shows your `--max-usd`; `status` in a
second terminal shows the limit of the build (USD 60.00) instead.

## From an idea to a book (agents 1 to 3)

1. Once, from the repository root (`cd ..` if you are still in `harness/`), the packages of the website:

   ```bash
   (cd apps/web/app && pnpm install)
   ```

   Then start the website and the three agents. The first start also fetches the Python packages by itself. Wait for the
   line **All up**; Ctrl+C in that terminal stops everything. Free practice (the research is made up):

   ```bash
   uv run python scripts/flow.py
   ```

   Real models on Meta (costs money; **the website itself has not been run on them yet**, the questions and the plan by
   terminal have, see below). The limits are your money, so change the numbers as you like:

   ```bash
   LLM_MODE=live MODEL_ROUTES=muse-ember-1.1 LLM_BUDGET_USD=8.00 SPEC_LIVE_BUDGET_USD=10.00 SPEC_TRIPWIRE_USD=9.50 uv run python scripts/flow.py --memory
   ```

   `MODEL_ROUTES` names one model for every agent. Measured by terminal on 2027-01-02: USD 0.08 for the questions and the
   Brief, USD 0.45 and 25 minutes for the plan of 6 screens. A 12-screen plan is a guess, about 1; what Research costs on
   Meta nobody has measured.

   Without those two `SPEC_` settings a live Spec run is refused today: its record already holds USD 4.84 of 5.00.

2. Open <http://127.0.0.1:5180/>. Type your idea (name the city and country) and press **Build my app**. A sign-in box
   opens: it is an example, no account is made, any address like `test@example.com` passes it. (The very
   first page load can stay empty, or load itself again while you type: the dev server is still warming up.
   Your words come back by themselves.)
3. Answer Compass's cards (about 7), or press **Decide the rest for me**, then **Yes, decide the rest**.
4. Read the Brief and press **Approve the Brief**.
5. Research runs. When it ends, press **Write my plan**.
6. In live mode it first says what the plan will cost; press **Yes, write it**.
7. Pick one of the looks, then press **Approve the plan**. The page then shows the folder of the book and the command that
   builds the app, each with a button to copy it. The website ends here; the rest happens in a second terminal, in the top
   folder of the repository. Add your country and currency to the end of the command (`--country IN --currency INR`), or the
   build asks for them. After a practice walk the command has no `LLM_MODE=live`, and the texts in the plan are made up.

### The questions without the website

One scripted talk about a village bread oven, which ends with "Decide the rest for me" (practice: seen working 2027-01-02;
on Meta once, 2027-01-02: approved, 26 calls, USD 0.08, 4 minutes). For your own idea use the website.

```bash
LLM_MODE=live MODEL_ROUTES=muse-ember-1.1 LLM_BUDGET_USD=1.00 COMPASS_LIVE_BUDGET_USD=0.60 uv run python -m evals.compass.live_talk short --limit 0.50
```

Without the variables in front it is the free practice. It writes `data/package-talks/short/out/export.json`, which the next
part takes as `<export>`.

### From a saved Compass export, without the website

Seen working in practice mode (2027-01-02: book approved, the builder's `check` says Ready). With a real
model it ran once, on another vendor's cheap one (2027-01-01: about USD 2, over an hour, stopped for money before the last
five screens). On Meta's cheap model, 2027-01-02, six screens without research: 122 calls, USD 0.45, 25 minutes. The
builder refused that book for names that led nowhere; `book mend` (below) put it right and `check` says Ready. New runs
mend this before the yes; a live run since then has not been made. From the repository root:

```bash
uv run python -m mde_spec_agent bench run --input docs/compass/outputs/stand-in-package-small-laundry-room.json --no-research --offline
```

It prints the run folder; the book is `<run folder>/book`. The command approves the book and takes the recommended look by
itself, as a test. For real models leave out `--offline` and put the switch, the model and **Spec's own limits** in front:

```bash
LLM_MODE=live MODEL_ROUTES=muse-ember-1.1 SPEC_LIVE_BUDGET_USD=1.85 SPEC_TRIPWIRE_USD=1.75 uv run python -m mde_spec_agent bench run --input <export> --no-research
```

`LLM_BUDGET_USD` does not limit Spec. Spec does not start when its highest estimate is above what its limit leaves.
A run that stopped goes on with `--from-run <run id>` and pays only for the rest.
`--only SCR-001,SCR-002` writes only these screens: cheaper, and the builder builds such a part of a book too.

### The same on Meta, with research: what it costs

From a saved package (12 screens) to a checked book. Every command costs money unless it says free; write the spend down
after each. `META_API_KEY=dummy` is right in the cloud session only: its proxy adds the real key. The sums are the agents' own
estimates at Meta's prices. Measured so far: six screens without research, USD 0.45 (above).

**Use Ember alone.** With Spark for the routes `standard` and `deep` the estimates are USD 21.77 for Research and USD 13.23 to
23.53 for Spec; both refuse to start.

| On `muse-ember-1.1` | Estimate (USD) |
| --- | --- |
| Research, whole | 1.79, and it starts only with 2.24 left |
| Research, a slice (`--only F02,P02,S02,look --set pages=60`) | 0.40, starts with 0.50 left |
| Spec with Verify inside, all 12 screens | 0.98 to 1.79 |
| Spec, two screens only (not a book the harness builds whole) | 0.49 to 0.90 |

Once per terminal:

```bash
export LLM_MODE=live META_API_KEY=dummy MODEL_ROUTES=muse-ember-1.1
P=docs/compass/outputs/stand-in-package-small-laundry-room.json
```

1. **Research.** Needs a search key (`KEENABLE_API_KEY`, `TAVILY_API_KEY` or `SERPER_API_KEY`); without one it stops before the
   first model call. The cloud has none: skip to step 2, which uses a saved research book of the same package.

   ```bash
   LLM_BUDGET_USD=3.00 RESEARCH_LIVE_BUDGET_USD=2.40 uv run python -m mde_research_agent.book run --export $P --out data/book-runs/laundry-meta
   ```

2. **Spec**, with Verify inside it. Behind `--research` goes the run folder of step 1, or this saved one; `--no-research` works too.

   ```bash
   SPEC_LIVE_BUDGET_USD=1.85 SPEC_TRIPWIRE_USD=1.40 uv run python -m mde_spec_agent bench run --input $P --research docs/research-agent/outputs/stand-in-2026-12-25-book/small-laundry-room
   ```

   It starts only when its **highest** estimate (1.79) is left, so a limit of 1.50 refuses it. From 1.40 on no new wave of calls
   starts and the run ends unfinished; `--from-run <run id>` takes over what is written. `LLM_BUDGET_USD` does not limit Spec:
   `SPEC_LIVE_BUDGET_USD` does.
3. **Verify alone** (only to read a book again; about USD 0.04):

   ```bash
   LLM_BUDGET_USD=0.50 uv run python -m mde_verify_agent "$(ls -td agents/spec/.runtime/runs/*/book | head -1)"
   ```

4. **Check** (free), from `harness/`; without `--allow-unverified-hash`, because agent 3 stores the hash itself:

   ```bash
   node src/cli/main.ts check "<book>" --country IN --currency INR
   ```

What stops them: `agents/spec/.runtime/spend-record.json` with `data/.budget/spec/` (Spec), and the shared
`data/.budget/ledger.jsonl` (Research and Verify; ordinary calls end at 80% of `LLM_BUDGET_USD`, over all runs in that file).
They are not in git, so a new cloud machine starts at zero, and the owner's Mac has USD 4.84 booked for Spec: there `SPEC_LIVE_BUDGET_USD` must be that much higher.
`uv run python scripts/spec_spend_check.py` and `just budget` show what is booked.

### A book from before 2027-01-02 that the builder refuses

A new run puts this right by itself before it asks for your yes. Only a book that was finished before this fix needs it once:

```bash
uv run python -m mde_spec_agent book mend <run id> --yes
```

It makes a copy, takes out or puts right by code what the builder cannot follow, says each thing, and prints the folder of
the copy. No model is asked. `--yes` approves the copy as a test; without it, it waits for your yes. If something is left
that code cannot settle, it says so and approves nothing.

### Find the book

```bash
ls -td agents/spec/.runtime/runs/*/book | head -1
```

A practice walk on the website writes to another place:

```bash
ls -td data/practice/spec/runs/*/book | head -1
```

"No matches found" means that there is no book of that kind yet. The newest folder is not always the one you
approved: check with `uv run python -m mde_spec_agent book show <run id>`. For a practice walk on the website give the
folder in place of the ID, here and in `book mend`: `book show data/practice/spec/runs/<run id>`. With the ID alone they
answer "no such run or folder".

## Check, build, look, change

From `harness/`.

| Step | Command |
| --- | --- |
| Is the book and this computer ready? (free) | `node src/cli/main.ts check "<book>" --country IN --currency INR` |
| Which models will work, and which keys are seen | `node src/cli/main.ts models` |
| Build | `LLM_MODE=live node src/cli/main.ts build "<book>" --country IN --currency INR` |
| Build with your own pictures or screen recordings | add `--inputs <folder>` to `build` |
| Where it is | `node src/cli/main.ts status <app>` |
| Open its page and preview again | `node src/cli/main.ts open <app>` |
| Say yes to what it asks | `node src/cli/main.ts approve <app>` or `answer <app> "<your answer>"` |
| Go on after a pause | `LLM_MODE=live node src/cli/main.ts resume <app>` |
| Change something (while it builds too: it is done after the first preview) | `LLM_MODE=live node src/cli/main.ts wish <app> "make the buttons round"` |
| Go back to a version (it is saved as a new one; "Try again in a moment" means just that) | `node src/cli/main.ts restore <app> v1` |
| Add the server and database | `LLM_MODE=live node src/cli/main.ts backend <app>` |
| What works and what does not | `node src/cli/main.ts report <app>` |
| What happened and what it cost | `node src/cli/main.ts trace <app>` and `eval <app>` |
| On a phone in the same Wi-Fi | `node src/cli/main.ts phone <app>` |

`<app>` is the name in the first line of `build` (`Build kadak-coffee in ...`). A name that does not exist is answered with
the names that do. One build at a time: a second one says that this computer already builds an app, and its `resume` command
starts it later. Is a port in use, the next free one is taken; the `Page:` line says which.

Without `LLM_MODE=live` a scripted practice model does the work: free, and no real AI. **For an app that real models build,
put `LLM_MODE=live` in front of `approve`, `answer`, `open` and `wish` too**: when the build is not running in another
terminal, these go on with the work themselves. If you forget it, nothing is spoilt: the practice model refuses an app that
real models built, the build pauses and says so. Looking and going back (`open`, `restore`) work without it. Near the top they
say `Live:` or `Practice model:`. In practice `status`, `trace` and `eval` still show an amount of money: it is pretend, nothing was spent.

A phone app of its own is described in [the phone design](../harness-study/design/10-phone-preview.md).

## When it stops

- **For money:** the message names the settings file and the line to raise. The limit over all builds is
  `budget.vendor_total` in `harness/config/settings.yaml`.
- **For a question or a stuck screen:** `status <app>` shows it; answer with `answer`.
- **"The builder was updated"** (after a `git pull`): `resume <app> --move-over`.
- **A screen with a placeholder:** `trace <app> <screen ID>` lists the tasks of that screen; `trace <app> <task ID>` shows what
  was tried.
