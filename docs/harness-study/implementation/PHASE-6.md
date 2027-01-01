# Phase 6: the first real app, on Meta's models (the last phase)

Written 2027-01-02. Phase 5 is paused; **this phase takes over everything it left**, so don't resume it.

**Run by:** one new Claude Code session **on the Mac**, Auto mode, model Opus, effort high, with several helpers.

## The goal

The next morning the owner can, with only a Meta key:

1. build an app from a ready book with one command, and trust it, because this phase **saw** it work: a 5 or 6 screen app built end to end by Meta models with no help;
2. go from their own idea to a book to an app, or be told exactly where that still breaks.

## Where things stand

| | State |
| --- | --- |
| Harness in practice (no AI) | whole flow works: preview, changes, backend, database; 20 screens to first preview in 33.7 minutes |
| A real model | **no app has ever been built**; the best run published 2 of 8 screens (Claude) |
| Meta | wired into the harness and the agents' gateway, **never called once** |
| Agents 1 to 4 to the harness | **no real book has passed `check`** |
| Phase 5's work | done in code and unit tests; almost none seen with a real model |
| The website | ends after "Approve the plan"; its build step is an example |

Read: [PHASE-5-REPORT](PHASE-5-REPORT.md) ("Pick up here" and the item tables), [CURRENT_STATE](../../implementation/CURRENT_STATE.md), [PROGRESS](../../implementation/PROGRESS.md), [make-an-app](../../runbooks/make-an-app.md).

## Meta's models

Read from Meta's pages (dev.meta.ai) on 2027-01-02. USD per million tokens.

| Model | Input / cached / output | Stands for | Use |
| --- | --- | --- | --- |
| `muse-spark-1.3` | 1.25 / 0.15 / 4.25 | Sonnet (2 / 0.10 / 10) | only where Ember is not good enough |
| `muse-ember-1.1` | 0.07 / 0.002 / 0.35 | Haiku (0.10 / 0.01 / 0.50) | everything it can do |
| `muse-wonder-1.0` | 4 / 0.20 / 20 | Opus | **not used** |

The prices are like Claude's or lower. **That the models are as good is not known.** Find out in part 3.

- 1M context. Effort: minimal to max, sent as `reasoning.effort`; **Ember's default is max**, so always send one.
- Caching is automatic; cached tokens show in `usage.input_tokens_details.cached_tokens`. Keeping it 24 hours can be asked for (`prompt_cache_retention`), as a hint.
- 3,000 requests and 4M tokens a minute. The asked-for `max_output_tokens` counts against that when a request starts. Traffic that rises fast gets a 429 with `Retry-After: 60`.
- Pictures: up to 50 a request, read only in user messages (the harness moves them).
- Meta may demand a `safety_identifier` on a request (HTTP 400). Use a random per-build ID, nothing personal.
- The key is read from `META_API_KEY` (Meta's own pages call it `MODEL_API_KEY`).
- **Meta has no spending limit of its own**, only an email alert. Our limits are the only stop.

**What money means here.** The one real build (1,164 calls, a part of 8 screens) re-priced at Meta's prices with `config/vendors/meta.yaml`: **USD 10.61, of it 96% Spark** (example screens 6.45, third-try fixer 2.34); all Ember jobs together 0.43. Everything on Ember would be about 0.92. Spark's cached price is half again Sonnet's, and builds are about 90% cached tokens. **So make Spark calls few and small.**

## Money

**USD 10 of Meta for this whole phase, harness and agents together. Up to 15 only if the proof app (D1) cannot be finished without it**, and then the report says why, first. This is the owner's word for this phase; log it in `DECISIONS.md`.

- Two records: `data/harness/spend.jsonl` (harness) and the agents' ledger. Add both, after every live command.
- Harness: `budget.vendor_total.meta: 10000000` (micro-dollars) in a settings file that is **not committed**, with `--settings`, and `--max-usd` on every build.
- Agents: their records are almost full (`make-an-app.md` shows the variables to set per command). Set them so a run stops at its share. Don't raise limits in files.

| Part | Most (USD) |
| --- | --- |
| 2 First real calls | 0.30 |
| 3 Which jobs Ember can do | 0.70 |
| 4 Build, fix, build again | 3.00 |
| 5 The clean proof run, changes, backend | 3.00 |
| 6 Idea to book | 2.00 |
| Held back | 1.00 |

Never start the clean run with less than 3.00 left. Never pay to repeat a failure you have not understood and fixed. After the first two screens of any build, work out what the whole app will cost.

## Done means

Each line **seen**, not only written.

| # | Done when |
| --- | --- |
| D1 | A 5 or 6 screen app, Meta models only, one clean run from its book: every screen published, no placeholder, **nobody touched anything** during the run |
| D2 | On it: every screen opened light and dark, every journey tapped; three changes by chat (a text, a colour, a new field) and one restore; Build backend; data still there after a restart |
| D3 | The screens are judged from pictures against the owner's references and are not generic; the faults seen are fixed in the harness (the owner decides "premium") |
| D4 | A helper who built nothing follows the runbook with only `META_API_KEY`, and every command works as written |
| D5 | Idea to book on Meta: agents run, the book passes `check`, and it is built as far as money allows; or the exact blocker is named |
| D6 | Money in the limit; cost and minutes per screen known |
| D7 | `pnpm check` green, the practice gym walk passes, every item below is done or written down with the reason |

A clean run means a fresh build from a green commit. A change by hand to the app, a resume after a fix, or an answer typed that `--answers yes` would not give, and the run does not count: fix the harness and run a fresh one, if the money allows.

## Work

### Part 1. Free, before any money (side by side)

a. **The practice walk of the gym app** on today's code (`make-an-app.md`, PHASE-5-REPORT step 1).
b. **A hunt for blunders.** A fresh helper reads the path of a first real build (command, intake, art director, examples, workers, tests, gate, publish, preview) and ranks what would make it fail or waste money. Fix the top ones.
c. **Ready for Meta, in code:**
   - Meta is the default without a flag: put the Muse models first in the tiers of `settings.yaml` (easy to turn back).
   - A backup when there is one vendor: Ember falls back to Spark; a busy answer is retried as Meta asks; workers start a few at a time.
   - Errors in plain words: 402 (billing), 400 (`safety_identifier`), 429.
   - Effort and `max_output` sent on purpose; one cache key per build; cached tokens in our ledger; `models` and the estimate right.
   - Make the dear work smaller: example screens and the third-try fixer (fewer turns, smaller context, Ember first if part 3 allows).
d. **The proof book:** 5 or 6 screens with demo data, in the format of the gym stand-in, at `docs/spec-agent/outputs/stand-in-2027-01-02/`. It has a list, a detail, a form that saves, a state that changes, and empty and failed states. `check` says Ready and a practice build publishes all of it. Use the app the owner's message names, else a coffee pre-order app.
e. **Agents' known book blockers** (one button doing two writes; no source for a device token or lock time), fixed with offline tests.

### Part 2. First real calls

For both models: a tool call, several at once, a picture in and one returned by a tool, a long prompt sent twice (is it cached?), each effort level we use, one error. Every tool the workers have (`read`, `grep`, `glob`, `write`, `edit`, `look`, `check`, `try`, `done`, `request`) is called by a Meta model at least once before part 5. Each fault gets a test.

### Part 3. Which jobs Ember can do

On the proof book, one real task of each job now on Ember (screen, test writer, rules, calls, data, fixer, backend), measured: finished or not, turns, tokens, cost. Then the two dear Spark jobs (example screens, third-try fixer) on Ember. A job goes to the cheapest model that finishes it twice out of two. Write the table into the report and the choices into `config/vendors/meta.yaml`.

Weak models are helped by the harness, in words no vendor is named in: smaller tasks, shorter and concrete prompts with one worked example, fewer tools per job, tool arguments repaired where the meaning is clear, errors that say the next step.

### Part 4. Build, fix, build again

Build the proof book. When it stops or a screen fails: `trace`, find the cause, fix the harness with a test, `resume`. Read the conversations that failed or ran long and improve the prompts, skills and tool texts from what they show. Check on the real run how many screens are written at once, and why when it is few.

### Part 5. The clean run

From a detached worktree of a green commit:

```bash
LLM_MODE=live node src/cli/main.ts build <proof book> --country IN --currency INR --allow-unverified-hash --answers yes --settings <file> --max-usd 3
```

Then D2. Pictures under `shots/phase6/`. Then `eval`.

### Part 6. From an idea to a book

Agents on Meta, set per command: `LLM_MODE=live MODEL_ROUTES=fast=muse-ember-1.1,standard=muse-spark-1.3,deep=muse-spark-1.3`. Start from `docs/compass/outputs/stand-in-package-small-laundry-room.json`: Research, Spec, Verify, `check`, build. Then one short Compass talk with scripted answers, so the front is seen too. Web search uses the search keys in `.env`; they are not models. Where an agent and the harness disagree, fix the wrong side, with offline tests. Write the working commands into `make-an-app.md`.

### Part 7. Improve, only after D1

In this order, and only what a real run or the morning rehearsal showed:

1. Wasted calls, slow steps, tools used wrongly.
2. Design quality (art director and kit prompts, design skills).
3. Phase 5's work never seen live, where runs reach it: sign-in by code, pause and resume, the question for a vague wish, a big new piece, the layout switch, tap to file and line, the keyboard check.
4. The golden plant shop, 10 of 10 in practice (live only with money over).
5. A small join to the website: after approval it shows the book's folder and the build command. No more.

**Not in this phase:** a phone app or preview app (needs the owner's accounts), new agents, cloud, new kinds of navigation, rewrites. A structure is changed only to cure a fault you saw.

## Helpers

Agents with model `opus`, effort `high` (`xhigh` to diagnose a real failure). Searching and fact checks go to `sonnet`. At most four at once (16 GB, and your own plan's limits). Each owns folders; the lead owns `src/contracts/`, shared files, the money, reads every diff, and **alone runs anything live**.

| Helper | Owns |
| --- | --- |
| Models and money | `src/models`, `config`, `runner`, model config |
| Worker quality | `src/context`, `roles`, `skills/`, `checks`, `tools` |
| Pipeline and app | `conductor`, `gate`, `trial`, `workspace`, `template/`, `generators`, `changes`, `studio`, `web` |
| Idea to book | `agents/`, `packages/llm-gateway`, `src/intake`, the books |
| Morning tester (later, fresh) | `docs/runbooks` |

## Start

1. `git fetch origin && git merge claude/agent-5-progress-3a2db3 && git merge origin/main`.
2. Tag `pre/harness-phase6-<yyyymmdd-hhmm>`.
3. Read `harness/CLAUDE.md`, the pages above, and from [START-HERE](START-HERE.md) how to work.
4. `pnpm install` where needed, then `pnpm check` green.
5. `node src/cli/main.ts models --settings config/vendors/meta.yaml` (from `harness/`): is the Meta key seen? If not, do all free work, look again before each live step, and say so in the report.

## Rules

- Don't ask and don't stop. Write what needs the owner into the report and go on.
- **Every live call is a Meta model**, harness and agents, backups too. No other vendor, free ones included. Check `models` before each build. The practice model is fine.
- Fix the harness, never a generated app. Don't weaken a check to pass or to save money.
- Commit after every fix. Stay on your branch and push it. Nothing into `main`.
- One heavy job at a time. Long runs under `caffeinate -i`.
- Stop only processes you started, by PID. Never read or print `.env` or a key.
- Keep `PHASE-6-REPORT.md` current from the first hour, with "Pick up here", so a new session can go on if this one stops.

## At the end

`PHASE-6-REPORT.md`: the verdict first; D1 to D7; money by part and by job; minutes per screen; what is broken or unseen. Then **"Your morning"**: the folder to run from, the command to build the ready book, the commands from an idea, what each will likely cost, and where to look.

So the owner's build does not stop on a total, set the shipped `budget.vendor_total.meta` to 15000000 (the owner's most) at the end, and say so. Bring `STATUS.md`, `PROGRESS.md`, `CURRENT_STATE.md` and `DECISIONS.md` up to date.
