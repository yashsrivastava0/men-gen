# Start here: make the harness work, one phase at a time

Written 2026-12-31 for the next implementation sessions, on a Claude Code cloud machine or the Mac. What works today: [STATUS.md](STATUS.md). The design behind the code: [design/](../design/README.md). The folder map: [PLAN.md](PLAN.md).

## The idea

The code is mostly written. Its parts pass alone and were never made to work together. So the job is **joining, not writing**, and joining is done in order: each fix shows the next fault.

Do not rewrite, do not redesign, do not add features.

## How to work

- **One lead session.** It does the phases in order, itself.
- **A phase is done when its proof has been seen.** "The code is written" and "the unit tests pass" are not proof.
- **At most 3 subagents, and only for separate faults in separate files.** No crew of builders. Searching and checking facts may go to a cheaper model.
- **Small commits.** Commit and push after every fix, on the branch you are on. Tick the phase in `docs/implementation/PROGRESS.md` and change [STATUS.md](STATUS.md) in the same commit.
- **Run only the proof of the phase you are on**, plus `pnpm check` before you close it.
- **No real model.** `LLM_MODE` stays unset: a scripted practice model plays the workers. It proves the machine, not the quality of an app.
- **Do not stop to ask.** Write what needs the owner under "For the owner" below and go on with what does not depend on it.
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

**What is different on a cloud machine** ([Anthropic's page](https://code.claude.com/docs/en/cloud-environments), read 2026-12-31):

- Node 22 is the default. Start every command with `export PATH=/opt/node24/bin:$PATH`.
- A command is cut off after 10 minutes at most. Run proofs 3 and 4 in the background.
- Tags cannot be pushed. Skip the `pre/` tags there; the commit before is the way back.
- The session works on its own branch. Stay on it and push it; it goes to `main` when the owner says so.
- GitHub may refuse the three studied harnesses, which are not this session's repository. The script says so. Go on with the study pages.
- There is no macOS safety box. In practice mode the harness runs its build, lint and test steps without it. With a real model it refuses, and the cloud keeps some model keys from commands, so **a real-model build runs on the Mac**, for now.

## The phases

All commands from `harness/`. `V` stands for `node_modules/.bin/vitest run --project integration`.

| # | Phase | The proof | Command | Known at the start |
| --- | --- | --- | --- | --- |
| 1 | Green ground | types, layers and unit tests all pass | `pnpm check` | 3 unit tests fail: `changes/wishes` (failed gate and undo), `generators-data` (`structuredClone` in upgrade steps), `intake` B17. Never run on Linux |
| 2 | One app opens | the hand-written reference app builds, serves, and its browser tests pass | `V tests/integration/reference-app.test.ts` | 2 of its 14 browser tests failed on an export older than a later fix |
| 3 | Every screen opens | both sample books: every route opens with a clean console | `V tests/integration/skeleton.test.ts` | every route showed the error page at the last look; the fix since has not been seen |
| 4 | One whole build | a practice build of Box by Box reaches the first preview | `V tests/integration/practice-build.test.ts`, then `node src/cli/main.ts build ../docs/spec-agent/outputs/stand-in-2026-12-25/run_01MAPJBN8DD3ME1P9J6J4DM8ZH/book --country DE --currency EUR --allow-unverified-hash --answers yes` | phase 1 of a build did not end in 86 seconds on an overloaded Mac; no complete check has ever passed |
| 5 | Changes land | five different wishes on that app, then `restore` | `node src/cli/main.ts wish <app> "<text>"` | never run with the real gate |
| 6 | Data survives | the database switch passes, and the data is there after a hard stop | `V tests/integration/backend-join.test.ts` | 2 of 4 fail. Its files are separate (`src/backend`, `template/runtime/server/store`), so one subagent may do it beside phases 2 to 5 |
| 7 | A real model | one small live build with a spend limit | | **needs the owner:** keys, limit, the Mac |
| 8 | A real phone | the app opened and tapped through on a phone | | **needs the owner:** not possible in the cloud |

**For one night:** phases 1 to 4 are the target, 5 and 6 if there is time, 7 and 8 are not for a night.

After phases 3 and 4, save a picture of every screen under `docs/harness-study/implementation/shots/`, so the owner can see the result without running anything.

## At the end of a session

In [STATUS.md](STATUS.md), at the top: the date, what was **seen** working, what fails with its error, what was not run, and the next phase. Commit, push.

## For the owner

Open decisions. Sessions add to this list.

1. Partial books: accept with a warning (as built) or block (design 2.4)?
2. The same key sent twice with different values: the server answers `not_valid`; design 3.5 says to repeat the first answer.
3. A real-model build needs a spend limit from you. The design guesses USD 25 to 50 for a 20-screen app, and it could be double. The repository's own ceiling for live calls is USD 8.
4. Real-model builds on a cloud machine need a Linux safety box first. Build one, or keep real builds on the Mac?

## The message to start a session with

```text
Read harness/CLAUDE.md and docs/harness-study/implementation/START-HERE.md.
Run the setup, then do the phases in order until you cannot go further.
A phase is done only when you have seen its proof. Commit and push after every fix.
No real model calls. Do not stop to ask me: write open decisions on that page and go on.
At the end, tell me in plain words what works, what does not, and show me the screen pictures.
```
