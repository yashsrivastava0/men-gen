# Phase 6: the first real app, on Meta's models (the last phase)

Written 2027-01-02, for the cloud. Phase 5 is stopped; **this phase takes over everything it left.** The owner's words on money, machine and git are D-535; the owner's start message wins where it differs from this page.

**Run by:** one Claude Code **cloud** session in environment `mem-gen2` (`env_01TCS3KEhfWENkkskxoewnTy`), Auto mode, model Opus, effort high, with several helpers. It is a **new** session, started with the owner's message. The old Phase 5 session does not run it.

## The goal

By the next morning:

1. a 5 or 6 screen app, built end to end by the harness with Meta models and **no help from anyone**, seen working;
2. the fixes on `main`, so the owner builds on their Mac with one command and their Meta key;
3. from their own idea to a book to an app, or exactly where that still breaks.

## Where things stand

| | State |
| --- | --- |
| Harness in practice (no AI) | whole flow works: preview, changes, backend, database; 20 screens to first preview in 33.7 minutes |
| A real model | **no app has ever been built**; the best run published 2 of 8 screens (Claude) |
| Meta | wired into the harness and the agents' gateway. Only the Python gateway has made live calls; **the harness never** |
| Linux | **the harness refuses a live build**: its safety box is macOS only |
| Agents 1 to 4 to the harness | **no real book has passed `check`** |
| Phase 5's work | code and unit tests; almost none seen with a real model |
| The website | ends after "Approve the plan"; its build step is an example |

Read: [PHASE-5-REPORT](PHASE-5-REPORT.md), [CURRENT_STATE](../../implementation/CURRENT_STATE.md), [PROGRESS](../../implementation/PROGRESS.md), [make-an-app](../../runbooks/make-an-app.md).

## This machine

| | |
| --- | --- |
| Key | the environment's proxy adds it for `api.meta.ai`. Use `META_API_KEY=dummy`. Never ask for it |
| Every live command starts | `LLM_MODE=live MODEL_ROUTES=muse-ember-1.1 META_API_KEY=dummy LLM_BUDGET_USD=0.50` |
| What the harness reads of that | `LLM_MODE` and `META_API_KEY` only. **Not** `MODEL_ROUTES` or `LLM_BUDGET_USD`: its models and limits are settings and `--max-usd` |
| Harness commands also need | `export PATH=/opt/node24/bin:$PATH` and `NODE_USE_ENV_PROXY=1` (Node ignores a proxy without it; likely needed, not tried) |
| Setup | `bash scripts/cloud-setup.sh`, then `uv sync --all-packages` |
| Network | npm, PyPI and GitHub are open by default. The test browser needs `cdn.playwright.dev` and `playwright.download.prss.microsoft.com` allowed. Pictures need `images.pexels.com` and a key for `api.pexels.com`, else stand-ins. The web search keys are not here. A changed setting reaches a running session within about a minute |
| Size | 4 cores, 16 GB, 30 GB disk. One heavy job at a time |
| A command | is cut off after 10 minutes: run builds and walks in the background |
| Pauses | the machine pauses after a few minutes without activity and can be reclaimed; unpushed work and running jobs are then lost. **Commit and push after every step**, and keep checking on a long build in waits under 10 minutes |
| Not possible | pushing tags; PostgreSQL as root (use PGlite, run agents in memory); the phone; the Mac's `data/`, `harness/builds/` and `.env` |

## Step 0: the first 20 minutes

The owner is still awake. Find out, **tell them in one short message**, then go on without waiting:

- setup done, and what the network blocks;
- whether a Linux box can be made (`uname -r`, `bwrap`, `unshare`);
- one tiny Meta call from the harness, without and with `NODE_USE_ENV_PROXY=1`, and one from the Python gateway;
- anything else only the owner can fix or decide.

## Meta's models

Read from Meta's pages (dev.meta.ai) on 2027-01-02. USD per million tokens.

| Model | Input / cached / output | Use |
| --- | --- | --- |
| `muse-ember-1.1` | 0.07 / 0.002 / 0.35 | **every job** |
| `muse-spark-1.3` | 1.25 / 0.15 / 4.25 | the art director, kit and reviewer (they set the look), and a job Ember failed twice |
| `muse-wonder-1.0` | 4 / 0.20 / 20 | not used |

- 1M context. Effort: minimal to max, sent as `reasoning.effort`; **Ember's default is max**, so always send one.
- Caching is automatic; cached tokens show in `usage.input_tokens_details.cached_tokens`. Keeping it 24 hours can be asked for (`prompt_cache_retention`), as a hint.
- 3,000 requests and 4M tokens a minute. The asked-for `max_output_tokens` counts against that when a request starts. Fast-rising traffic gets a 429 with `Retry-After: 60`.
- Pictures: up to 50 a request, read only in user messages (the harness moves them).
- Meta may demand a `safety_identifier` (HTTP 400). Use a random per-build ID.
- Meta has no spending limit of its own. Our limits are the only stop.

**Why mostly Ember.** The one real build (1,164 calls, a part of 8 screens) re-priced at Meta's prices with `config/vendors/meta.yaml`: **USD 10.61, of it 96% Spark** (example screens 6.45, third-try fixer 2.34). All on Ember would be about 0.92. Whether Ember is good enough is not known; finding that out is the main work.

## Money

**At most USD 10 of Meta, harness and agents together** (the owner's budget was 15, capped at 10).

- Harness, at most 8.50: a settings file that is **not committed**, passed with `--settings`, plus `--max-usd` on every build. Run `models --settings <file>` before each build.

```yaml
tiers: {strong: [muse-ember-1.1], middle: [muse-ember-1.1], cheap: [muse-ember-1.1], other: [muse-ember-1.1]}
jobs:
  art-director: {model: muse-spark-1.3, backup: muse-ember-1.1}
  kit:          {model: muse-spark-1.3, backup: muse-ember-1.1}
  reviewer:     {model: muse-spark-1.3, backup: muse-ember-1.1}
budget: {vendor_total: {meta: 8500000}}
```

- Agents, at most 1.50: the owner's `LLM_BUDGET_USD=0.50` per command, raised to 1.50 only for the idea-to-book run.
- The spend records are lost with the machine: **write the spend in the report after every live command.**

| Part | Most (USD) |
| --- | --- |
| Step 0 and part 2, first calls | 0.30 |
| 3 Which jobs Ember can do | 1.00 |
| 4 Build, fix, build again | 3.50 |
| 5 The clean run, changes, backend | 2.50 |
| 6 Idea to book | 1.50 |
| Held back | 1.20 |

Never start the clean run with less than 2.50 left. Never pay to repeat a failure you have not understood and fixed. After the first two screens of a build, work out what the whole app will cost.

## Done means

Each line **seen**, not only written.

| # | Done when |
| --- | --- |
| D1 | A 5 or 6 screen app, Meta models only, one clean run from its book: every screen published, no placeholder, **nobody touched anything** during the run |
| D2 | On it: every screen opened light and dark, every journey tapped; three changes by chat (a text, a colour, a new field) and one restore; Build backend; data still there after a restart |
| D3 | The screens are judged from pictures against the owner's references and are not generic; faults seen are fixed in the harness (the owner decides "premium") |
| D4 | The owner's commands for the Mac are written and were rehearsed here in practice, by a helper that built nothing |
| D5 | Idea to book on Meta: agents run, the book passes `check`, and it is built as far as money allows; or the exact blocker is named |
| D6 | Money within the limit; cost and minutes per screen known |
| D7 | `pnpm check` green, the practice gym walk passes, everything pushed to `main`, every item below done or written down with the reason |

A clean run is a fresh build from a green commit. A change by hand to the app, a resume after a fix, or an answer typed that `--answers yes` would not give, and it does not count: fix the harness and run a fresh one, if money allows.

## Work

### Part 1. Free, side by side

a. **The box, first: everything live waits for it.** The harness refuses to run a real model's code on Linux (`src/workspace/sandbox.ts`, `src/compose/parts.ts`; the machine check in `src/intake/checks/machine.ts`). Build a Linux one (`bubblewrap` or `unshare`) and prove by test that a boxed command cannot reach the network, read what is secret or write outside its folders. No new approval variable or switch. If none can be made, follow the owner's start message; without their yes there, run no real model's code without a box.
b. **The practice walk of the gym app** on today's code.
c. **A hunt for blunders.** A fresh helper reads the path of a first real build (command, intake, art director, examples, workers, tests, gate, publish, preview) and ranks what would make it fail or waste money. Fix the top ones.
d. **Ready for Meta, in code:**
   - The proxy is honoured without the owner having to remember a variable.
   - Meta is the default without a flag, on the owner's Mac too: Muse first in the tiers, each job on the cheapest Meta model that passed part 3.
   - With one vendor: Ember falls back to Spark; a busy answer is retried as Meta asks; workers start a few at a time.
   - Errors in plain words: 402 (billing), 400 (`safety_identifier`), 429.
   - Effort and `max_output` sent on purpose; one cache key per build; cached tokens in our ledger; `models` and the estimate right.
   - The dear work smaller: example screens and the third-try fixer (fewer turns, smaller context).
e. **The proof book:** 5 or 6 screens with demo data, in the format of the gym stand-in, at `docs/spec-agent/outputs/stand-in-2027-01-02/`: a list, a detail, a form that saves, a state that changes, empty and failed states. `check` says Ready and a practice build publishes all of it. Use the app the owner's message names, else a coffee pre-order app.
f. **Agents' known book blockers** (one button doing two writes; no source for a device token or lock time), fixed with offline tests.

### Part 2. First real calls

For both models: a tool call, several at once, a picture in and one returned by a tool, a long prompt sent twice (is it cached?), each effort level used, one error. Every tool the workers have (`read`, `grep`, `glob`, `write`, `edit`, `look`, `check`, `try`, `done`, `request`) is called by a Meta model at least once before part 5. Each fault gets a test.

### Part 3. Which jobs Ember can do

On the proof book, one real task of each job (screen, test writer, rules, calls, data, fixer, backend, kit, example screens, reviewer), measured: finished or not, turns, tokens, cost. A job Ember fails twice goes to Spark. Write the table into the report.

Help a weak model through the harness, in words no vendor is named in: smaller tasks, shorter and concrete prompts with one worked example, fewer tools per job, tool arguments repaired where the meaning is clear, errors that say the next step.

### Part 4. Build, fix, build again

Build the proof book. When it stops or a screen fails: `trace`, find the cause, fix the harness with a test, `resume`. Read the conversations that failed or ran long and improve the prompts, skills and tool texts from what they show. Check on the real run how many screens are written at once, and why when it is few.

### Part 5. The clean run

From a detached worktree of a green commit:

```bash
LLM_MODE=live META_API_KEY=dummy NODE_USE_ENV_PROXY=1 node src/cli/main.ts build <proof book> --country IN --currency INR --allow-unverified-hash --answers yes --settings <file> --max-usd 2.50
```

Then D2. Pictures under `shots/phase6/`, committed small. Then `eval`.

### Part 6. From an idea to a book

Agents on Meta with the owner's line above. Start from `docs/compass/outputs/stand-in-package-small-laundry-room.json`. The search keys are not here: run Spec without research (`--no-research`) or on a saved research result under `docs/research-agent/outputs/`, then Verify, `check`, build. One short Compass talk with scripted answers, if the money allows. Where an agent and the harness disagree, fix the wrong side, with offline tests. Write the working commands into `make-an-app.md`.

### Part 7. Improve, only after D1

In this order, and only what a real run or the rehearsal showed:

1. Wasted calls, slow steps, tools used wrongly.
2. Design quality (art director and kit prompts, design skills).
3. Phase 5's work never seen live, where runs reach it: sign-in by code, pause and resume, the question for a vague wish, a big new piece, the layout switch, tap to file and line, the keyboard check.
4. The golden plant shop, 10 of 10 in practice (live only with money over).
5. A small join to the website: after approval it shows the book's folder and the build command. No more.
6. The whole Box by Box practice walk (20 screens), and a practice build of 40 screens or more to see that it holds.
7. `scripts/dev_db.py` must not start a Docker container.

**Not in this phase:** a phone app or preview app (needs the owner's accounts), new agents, new kinds of navigation, rewrites. A structure is changed only to cure a fault you saw.

## Helpers

Agents with model `opus`, effort `high` (`xhigh` to diagnose a real failure). Searching and fact checks go to `sonnet`. At most four at once. Each owns folders; the lead owns `src/contracts/`, shared files, the money, reads every diff, and **alone runs anything live**.

| Helper | Owns |
| --- | --- |
| Box, models and money | `src/workspace`, `intake/checks`, `models`, `config`, `runner`, model config |
| Worker quality | `src/context`, `roles`, `skills/`, `checks`, `tools` |
| Pipeline and app | `conductor`, `gate`, `trial`, `template/`, `generators`, `changes`, `studio`, `web` |
| Idea to book | `agents/`, `packages/llm-gateway`, the rest of `src/intake`, the books |
| Morning tester (later, fresh) | `docs/runbooks` |

## Start

1. On another machine than `mem-gen2`: move there (the owner approves).
2. `git fetch origin && git merge origin/claude/agent-5-progress-3a2db3 && git merge origin/main`. A local tag `pre/harness-phase6-<yyyymmdd-hhmm>`.
3. Read `harness/CLAUDE.md`, the pages above, and from [START-HERE](START-HERE.md) how to work.
4. Setup, then step 0. `pnpm check` in `harness/` green.

## Rules

- Don't ask and don't stop. Step 0 is a report, not a wait. Write what needs the owner into the report and go on.
- **Every live call is a Meta model**, harness and agents, backups too. The practice model is fine.
- Fix the harness, never a generated app. Don't weaken a check to pass or to save money.
- Commit after every fix. After each checked step `git push origin HEAD:main`, never by force; if refused, fetch, merge, check, push.
- Stop only processes you started, by PID. Never print a key or a proxy value.
- Keep `PHASE-6-REPORT.md` current from the first hour, with "Pick up here" and the spend, so a new session can go on if this one stops.

## At the end

`PHASE-6-REPORT.md`: the verdict first; D1 to D7; money by part and by job; minutes per screen; what is broken or unseen. Then **"Your morning"**, for the Mac (the Meta key is in its `.env`): `git pull`, the one-time installs, the command to build the ready book, the commands from an idea, what each will likely cost, and where to look.

Bring `STATUS.md`, `PROGRESS.md`, `CURRENT_STATE.md`, `DECISIONS.md` and `NEEDS-A-REAL-MODEL.md` up to date.
