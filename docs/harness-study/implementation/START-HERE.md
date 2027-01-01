# Start here: the night run on the harness

**Since 2027-01-01 the work goes in the five phases near the top of [STATUS.md](STATUS.md)** (Phase 1, context, done). Phases 2 to 4 ran as three sessions at once ([night/COMMON.md](night/COMMON.md)) and are merged. Phase 5 ([PHASE-5.md](PHASE-5.md)) ran part of its way and was paused. **Next, and the last: [PHASE-6.md](PHASE-6.md).** The page below is the night run of 2026-12-31: its set-up and rules of proof still hold.

Written 2026-12-31 for a Claude Code cloud session that works while the owner is away. What works today: [STATUS.md](STATUS.md). The design behind the code: [design/](../design/README.md), whose [decisions page](../design/00-decisions.md) wins. The folder map: [PLAN.md](PLAN.md).

## The goal

By morning the harness is **completely written** and **works as far as it can without an API key**, so that the owner adds a key on the Mac and tests it.

Today: about 85% written, about 25% seen working. Raise both. The code exists mostly in parts that pass alone and were never made to work together, so most of the work is joining them. No rewrite, no redesign, nothing beyond what the requirements and the design ask.

## Who does what (usage is limited)

| Who | Does |
| --- | --- |
| the lead (the session) | gives out jobs with their files, reads every diff, runs the proofs, commits, keeps the pages current |
| Sonnet subagents | the important work: code, fixes, finding the cause of a fault |
| Haiku subagents | the cheap work: searching, listing, writing the sample app book, collecting results |

At most 4 subagents at once, each with its own files. They do not commit. No agent for what a few commands do. Ask for short reports. If a subagent fails twice on a job, the lead or a Sonnet agent does it.

## How to work

- **A phase is done when its proof has been seen.** "The code is written" is not proof.
- **Commit and push after every fix.** Take the finished item out of `docs/implementation/PROGRESS.md` and change [STATUS.md](STATUS.md) with it.
- **Run only the proof of what you are on**, plus `pnpm check` before closing a phase.
- **No real model.** `LLM_MODE` stays unset: a scripted practice model plays the workers.
- **Do not stop to ask.** Write what needs the owner under "For the owner" and go on with what does not depend on it. Stuck on a phase after real tries: write the error down and go on with work that does not depend on it.
- **Do not lower a check to make it pass.** A test that is wrong is fixed with a sentence saying why.

## Set up

```bash
bash scripts/cloud-setup.sh
```

It installs the libraries of `harness/` and `harness/template/`, the test browser and pnpm if it is too old, and fetches the three studied harnesses into `harness-references/` (read only). It is safe to run again. It has not run on a cloud machine yet.

**Once, by the owner, in the cloud environment's settings** (network, allowed domains), or the test browser cannot be downloaded:

```text
cdn.playwright.dev
playwright.download.prss.microsoft.com
```

**Looking at the studied harnesses.** If the whole copies cannot be fetched, take single files: `bash scripts/fetch-references.sh file pi packages/agent/src/agent-loop.ts`. Which files matter: [the blueprint](../analysis/blueprint.md). Pi is also installed under `harness/node_modules/@earendil-works/`. Copy code only with its licence notice.

**What is different on a cloud machine** ([Anthropic's page](https://code.claude.com/docs/en/cloud-environments), read 2026-12-31):

- Node 22 is the default. Start every command with `export PATH=/opt/node24/bin:$PATH`.
- A command is cut off after 10 minutes at most. Run long proofs in the background.
- Tags cannot be pushed. Skip the `pre/` tags there; the commit before is the way back.
- PostgreSQL 16 is installed, not running, and will not start as root. If a step needs a server, run a private one as the `postgres` user on port 54329, never 5432.
- There is no macOS safety box. In practice mode the harness runs its build, lint and test steps without it. With a real model it refuses, and the cloud keeps some model keys from commands, so **the real-model test is on the Mac**.

## Order of work

All commands from `harness/`. `V` stands for `node_modules/.bin/vitest run --project integration`.

### The main line, in order

| # | Phase | The proof | Command | Known at the start |
| --- | --- | --- | --- | --- |
| 1 | Green ground | types, layers and unit tests all pass | `pnpm check` | 3 unit tests fail: `changes/wishes` (failed gate and undo), `generators-data` (`structuredClone` in upgrade steps), `intake` B17. Never run on Linux |
| 2 | One app opens | the reference app builds, serves, and its browser tests pass | `V tests/integration/reference-app.test.ts` | 2 of its 14 browser tests failed on an export older than a later fix |
| 3 | Every screen opens | both sample books: every route opens with a clean console | `V tests/integration/skeleton.test.ts` | every route showed the error page at the last look; the fix since has not been seen |
| 4 | One whole build | a practice build of Box by Box reaches the first preview | `V tests/integration/practice-build.test.ts`, then `node src/cli/main.ts build ../docs/spec-agent/outputs/stand-in-2026-12-25/run_01MAPJBN8DD3ME1P9J6J4DM8ZH/book --country DE --currency EUR --allow-unverified-hash --answers yes` | phase 1 of a build did not end in 86 seconds on an overloaded Mac; no complete check has ever passed |
| 5 | Changes land | five different wishes on that app, then `restore` | `node src/cli/main.ts wish <app> "<text>"` | never run with the real gate |

After phases 3 and 4, save a picture of every screen under `docs/harness-study/implementation/shots/`.

### Side jobs, beside the main line (separate files)

**A. A key must be enough.** Today every job and its backup needs its own vendor's key, so a live build is blocked unless both an Anthropic and an OpenAI key are there (`src/models/probe.ts`, `config/settings.yaml`). One key of either vendor must be enough, by settings, and `models` must say which models will be used.

**B. The database (phase 6).** `V tests/integration/backend-join.test.ts`: 2 of 4 fail. Four proofs have no runner (`contract_memory`, `contract_pg`, `calls_pg`, `restart_killed`), so the switch refuses. Then: the same store on a Postgres server, PGlite staying the default. Files: `src/backend`, `template/runtime/server/store`.

**C. A second sample app.** A detailed book of about 8 screens for a different kind of app (for example booking gym classes), in the same format as Box by Box, under `docs/spec-agent/outputs/stand-in-2026-12-31/<name>/book/`. Every screen with its fields, buttons, states, errors, rules, words and demo rows. It is done when `node src/cli/main.ts check <folder> --country DE --currency EUR --allow-unverified-hash` shows no blocker and it passes phase 3 and 4. It is the cheap first test with a real model.

**D. What is not written.** First one Sonnet agent compares `design/00-decisions.md` with the code and adds what is missing to this list. Already known, most important first:

1. Type error in `template/runtime/shell/screenRoute.tsx` once a worker has written the rules; `say()` with plurals is a type error; the runner does not call the tools' `prepareArguments` (`src/runner/tools.ts`).
2. The gate does not restart a preview server that dies.
3. The conductor has no gallery review of the kit, no block when harness or book versions change, no hold on Mac sleep; cancel, restore and "change the look" have no test.
4. `try`, `tap` and `logs` have no test.
5. Intake checks that answer "did not run": B21, M6, font licences, free memory, the build lock.
6. Base components use React Native's own Modal; `template/` already lists TrueSheet, sonner and HeroUI Native.
7. Fonts without a font file; thin example data.
8. From the requirements, not in the code: phone preview by QR code, tapping an element to get its file, calendar, biometrics, keep-awake.

**Added by the comparison of the night run (2026-12-30: read from the code, about 110 rules of the design, nothing run).** Most important first:

| # | Not written or not wired | Where (`harness/src/`) | State |
| --- | --- | --- | --- |
| D1 | A fix task gets only the IDs of faults and findings, never their text, so review and preview fixes are blind | `context/task-block.ts`, `conductor/effects/verify.ts` | open |
| D2 | Errors of the running preview are read only when a gate batch runs; phases preview1, 6 and preview2 never repair | `gate/index.ts`, `conductor/decide` | open |
| D3 | The third-try prompt is never set (`brief.try3`) | `context/index.ts`, `conductor/worker.ts` | open |
| D4 | `brief.strong` and `stop_first` are read by nobody; two oscillation detectors can each make a task for one file | `conductor/decide`, `changes/requests/freeze.ts` | open |
| D5 | A test writer may skip a money, permission, no-call-button or rule-value line and still pass | `gate/judge/still.ts`, `checks/checklist.ts` | open |
| D6 | `checks.checklist()` has no caller; the report does not count book lines with no result | `web/report.ts` | open |
| D7 | The second model that compares money, permission and saved-data tests with the book is never called (`test-compare`) | `gate/judge/red-first.ts` | open |
| D8 | A change of looks: no check of the pointed element, before and after are not shown, no Keep and Undo | `changes/wishes`, `web/ui` | open |
| D9 | No journey runs with motion on and nothing is recorded | `trial` | open |
| D10 | The phone service (QR link, development build, flows) is written but no command or page calls it | `cli`, `web/actions.ts` | open |
| D11 | The art director is never given the looks of recent apps, though its prompt expects them | `conductor/phases/shared.ts` | open |
| D12 | No default reference pictures or taste rules; the owner's pictures are used only if placed in the build folder by hand | `harness/`, `cli` | open |
| D13 | After a restart the fixer and editor do not replay their conversation | `conductor/worker.ts` | open |
| D14 | The shared fixer makes no one commit for each request, so it cannot drop only the failing one | `gate/steps/apply-task.ts` | open |
| D15 | Child processes have a time limit and no memory limit | `workspace/processes.ts` | open |
| D16 | Four settings are read by no code (`look_axes_min`, `ready_ttl`, `builds_max`, `anchor_picture`) | `config` | open |
| D17 | Later: no outside tools (MCP) or plugins; no skills of their own for layout, depth, pictures, journeys | `harness/skills` | later |

What needs a phone to be seen is written and marked "not proven".

## What the owner finds in the morning

1. `docs/harness-study/implementation/MORNING.md`: a short table of done, not done and not proven; then the exact commands to test on the Mac with a key, cheapest first (the second sample app), with a money cap set (`budget.build` in `config/settings.yaml`, USD 60 today), how to open the app, and which log to send back when it fails.
2. [STATUS.md](STATUS.md) with today's measure at the top: how much is written, how many of the 12 steps were seen working (the count of 2026-12-31).
3. Screen pictures, and everything pushed.

## For the owner

Open decisions. Sessions add to this list.

1. Partial books: accept with a warning (as built) or block (design 2.4)?
2. The same key sent twice with different values: the server answers `not_valid`; design 3.5 says to repeat the first answer.
3. A real-model build needs a spend limit from you. The design guesses USD 25 to 50 for a 20-screen app, and it could be double. The repository's own ceiling for live calls is USD 8.
4. Real-model builds on a cloud machine need a Linux safety box first. Build one, or keep real builds on the Mac?

## The message to start the night session with

```text
This is a night run on agent 5, our coding harness in harness/. I am away until morning: do not stop to ask me anything.

Read harness/CLAUDE.md and docs/harness-study/implementation/START-HERE.md (on main), then run: bash scripts/cloud-setup.sh

Goal: by morning the harness is completely written and works as far as it can without an API key, so that I can add a key on my Mac and test it. Follow the order of work on that page.

Keep usage low. You lead: give out jobs, read every diff, run the proofs, commit. Important work (code, fixes, finding causes) goes to Sonnet subagents; cheap work (searching, listing, writing the sample app, collecting results) goes to Haiku subagents. At most 4 at a time, each with its own files.

For how Pi, Cline and the OpenHands SDK do a thing, use scripts/fetch-references.sh (its "file" mode if the whole copy fails) and docs/harness-study/analysis/blueprint.md.

PostgreSQL is there if a step needs it. No real model calls.

Commit and push after every fix. Each time a phase's proof passes, merge your branch into main and feat/combined-work and push: this is my yes. Never merge a state whose proof failed.

Before you end, write docs/harness-study/implementation/MORNING.md as that page describes, then tell me in a few plain lines what is done, what is not, and how to test it.
```
