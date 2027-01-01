# Phase 5 report: finish the harness

The brief: [PHASE-5.md](PHASE-5.md). Kept current while the work runs, so a new session can continue from it.

## Verdict

**Not finished yet. Work is running.** Nothing below counts as done until it says what was seen.

## Pick up here (paused 2027-01-02)

The owner asked for a pause to discuss a few things, then for these notes and `main` brought up to date.
**On "continue": start at "What is left, in order". Until then, start no build.** Nothing is running.

### Where the code is

- `main` holds all of it: this phase, agent 5's session A (the whole flow in practice mode), and Compass's old code
  removed (D-520 to D-522). Others had merged this branch into `main` up to `cfe97d12`; the rest went in on 2027-01-02
  on the owner's word.
- Work goes on in `claude/agent-5-phase-5-c1d1fc`, in the worktree of the same name, now level with `main`.
  `feat/combined-work` was moved up to the same commit (the owner's yes, 2027-01-02). Restore point from before the phase: tag `pre/agent5-phase5-20270101-1709`.
- Checks on the combined code: `pnpm check` 1,392 passed, 31 skipped, 0 failed; security tests 148 passed, 1 skipped (the
  comparison with real keys, which needs a `.env`); docs check clean. Not run on it: integration tests and the long walk.

### Done, and how it was seen

| What | Where | Seen |
| --- | --- | --- |
| Both branches of the brief merged | `2652c85c` | `pnpm check` green, 1,237 tests |
| Four helpers' work: speed, cost, app bugs, missing features, hand-off | the item tables below | unit tests; **no real model** |
| Builds fit a 16 GB Mac (D-509) | `6d7f08df` | peak 7.2 to 7.3 GB, swap did not grow |
| First preview in 33.7 minutes, against more than 53.9 | `c2ac07d8` | two timed Box by Box practice builds |
| A book that keeps its own sign-in codes keeps them | `23e32a09` | the route on the built app; not a whole build |
| The whole gym app in practice, build to database | on `23e32a09` | 16 of 16 in 30 minutes; **before** `main`'s newer work |
| A busy backup model no longer blocks the start (D-510) | `7b9d6e15` | unit tests |
| Golden input, runbook (`make-an-app.md`), phone design | `docs/` | `check` says Ready for the golden book |

### What is left, in order

Run from `harness/`. One build at a time. Stop a build with Ctrl+C once (it saves; a second stops at once).

1. **The whole gym walk on the combined code** (30 to 85 minutes, free). The other sessions checked it with unit,
   integration and the gym practice app, not with this long walk:
   `LLM_MODE=practice PRACTICE_BOOK=gym node_modules/.bin/vitest run --project integration tests/integration/practice-build.test.ts`
   (without `PRACTICE_BOOK` it walks Box by Box for up to 4 hours; that is step 6).
2. **Gym book on free models**, to meet what only a real model does. Google's two larger models answered "busy" twice,
   so set every tier (`strong`, `middle`, `cheap`, `other`) to `[gemini-3.5-flash-lite]` in a copy of
   `config/vendors/gemini.yaml`, with `workers: {max: 2}` and `retry: {per_request: 8, first_wait_s: 5, max_wait_s: 600}`:
   `LLM_MODE=live node src/cli/main.ts build ../docs/spec-agent/outputs/stand-in-2026-12-31/gym-classes/book --name p5-free-gym --country DE --currency EUR --allow-unverified-hash --answers yes --settings <copy> --no-web`
   The one attempt that started was stopped at phase 1, so it has shown nothing about screens.
3. **Claude gym build** (D3):
   `LLM_MODE=live node src/cli/main.ts build ../docs/spec-agent/outputs/stand-in-2026-12-31/gym-classes/book --name phase5-gym --country DE --currency EUR --allow-unverified-hash --answers yes --settings "<main checkout>/data/harness/phase5-claude.yaml" --max-usd 2.70`
   When it stops or a screen fails: `trace phase5-gym <screen>`, fix the harness with a test, `resume` (`--move-over` if
   the template changed). Wanted: 8 of 8 published. After two screens, work out the whole cost.
4. **On that app** (D3, D4): every screen opened light and dark and every journey tapped (pictures in `shots/phase5/`);
   five wishes (a text; a colour or corners; a new field; a removed button; a new screen); one restore; Build backend;
   second preview; restart with the data still there; `eval`; cost and minutes per screen.
5. **Golden plant shop** (D7): practice build 10 of 10, then live as far as the money left and free models go; mark each
   line of `golden-pass-list.md`. Never change the book.
6. **Box by Box whole practice walk** on the combined code (up to 4 hours); it also shows the Welcome screen fix.
7. **Close:** try the runbook's remaining commands during the builds (`status`, `open`, `approve`, `answer`, `resume`,
   `wish`, `restore`, `backend`, `report`, `trace`, `eval`, `phone`, `models`); `template/eas.json` (optional);
   decide the vendor total (below); final report with D1 to D8; `DECISIONS.md`, `STATUS.md`, `PROGRESS.md`; push; then
   `main` and `feat/combined-work` (the owner's yes for the latter, given for when the phase is finished).

**Vendor total (O3), open:** with default settings the gym app is estimated at USD 5.35, over the shipped USD 5.00
Anthropic total, of which 3.41 is used. The owner's next build would stop on it. Decide after the paid build shows the
real cost, then write the line to change and the first command for the owner's own app here.

### Settings that are not in git

`<main checkout>/data/harness/phase5-claude.yaml`: tiers `strong`, `middle`, `cheap`, `other` all
`[claude-haiku-5-5]`; `jobs: {art-director: {model: claude-sonnet-5-6, backup: claude-haiku-5-5}}`;
`budget: {vendor_total: {anthropic: 6410000}}`. Check with `models --settings <file>`: no Opus anywhere.

### Standing rules for the rest

Anthropic: at most USD 3 for the whole phase, aim for 2; **nothing spent yet** (the ledger still reads 3.41). Free
models first. Fix the harness, never a generated app by hand; a fault a real model hits gets a test. Don't weaken a
check. Never read or print a key. Free runs with `LLM_MODE=practice`. One build or test run at a time (the owner works
on the same Mac, and saw builds take too much memory).

### For the discussion

The owner has not yet said what they want to discuss. Asked so far: how long the rest takes (a rough guess given:
6 to 10 hours of running), these notes, and `main`.

## Money

| | USD |
| --- | --- |
| Anthropic in `data/harness/spend.jsonl` of the main checkout at the start | 3.41 |
| Most this phase may add | 3.00 (aim 2.00) |
| Added so far | 0.00 |

Live settings for Claude are written outside git with `budget.vendor_total.anthropic: 6410000`.

## Speed

| Box by Box, practice, to the first preview | Baseline (`2652c85c`) | First run (`6d7f08df`) | After the gate fix (`c2ac07d8`) |
| --- | --- | --- | --- |
| Minutes | more than 53.9 (stopped there by an app restart, not yet at preview) | 45.2 | **33.7** |
| Screens written at once, most | 3 | 8 | 7 |
| Peak memory of the build | not measured | 7.2 GB | 7.3 GB (swap did not grow) |

**D5 is shown:** 33.7 minutes against more than 53.9 is at least 37% faster, and the screens were written 7 or more at
once. Both runs of the new code did the same work: 753 checks with the same results (729 passed, 2 failed, 22 did not
run), 19 screens published and 1 left as a placeholder. Not a like-for-like number for the baseline, which never got
there; this is one run each, on a Mac that had other work in the first two.

What was slow in the first run and is fixed in `c2ac07d8` (D-509): the gate takes one batch at a time and everything
waits for it. Its tries of new tests on an empty screen waited out 10 s and 5 s for each missing thing (one screen 71 s,
now 26 s, same ten failures; a test that proves nothing is still refused); the whole check re-ran 206 component tests on
unchanged inputs (35 s, now 3 s); and it built a copy of the published app only to run its unit tests.

**Found by these runs and fixed:** the placeholder was the Welcome screen, broken by this phase's own sign-in fix (B2):
Box by Box keeps sign-in codes in its own record, the gym book does not, and the practice handler assumed the second.
Seen fixed on the built app (the route answers 200 with the saved row); **not yet seen in a whole build**.

## Memory on the owner's Mac, and the cloud

The owner saw builds take too much RAM (16 GB Mac). Measured on the gym app (2027-01-01): a cold web bundle 2.5 GB,
a whole-app check 2.6 GB, a type-checking thread 1 to 1.6 GB. Under 24 GB the harness now runs one web bundle at a
time, 2 trial and 2 check seats and 1 type thread (`6d7f08df`). With this the timed Box by Box build peaked at **7.2 GB**
and the Mac's swap did not grow.

The first timed build was stopped by force after 30 s and left four test servers behind (1.3 GB); they were stopped
by hand. A normal stop leaves none (seen in the second run), but it first lets the step in progress finish, which in
the backend stage takes minutes; a second Ctrl+C stops at once.

A Claude cloud session does not give more room: about 4 processor cores, 16 GB of memory and 30 GB of disk, with no
stated way to raise them, and it keeps `ANTHROPIC_API_KEY` from commands
([Anthropic's page](https://code.claude.com/docs/en/cloud-environments), read 2027-01-01). It could run the practice
builds off the Mac. Real-model builds refuse on Linux until the harness has a Linux safety box.

## The proofs so far

- **Practice walk of the whole gym app** (2027-01-01, code `23e32a09`): 16 of 16 passed in 30 minutes: build, both
  previews, change requests, going back, backend, database. `pnpm check` on the same code: 1,343 passed, 31 skipped.
- **A fault that would have stopped the owner's own build**, found by the first free-model start and fixed (`7b9d6e15`):
  with a Google key beside the Anthropic one, Gemini models are Claude's backups, and one "busy" answer from a backup
  blocked the start. A busy main model is now asked up to 3 times; a backup only warns. Unit tests; not yet seen with a
  busy backup beside Claude.
- Google's two larger free models answered "busy" for both starts, so the free trial uses `gemini-3.5-flash-lite` alone.

## D1 to D8

| | Wanted | Now |
| --- | --- | --- |
| D1 | The owner's way on one page, each command tried | page written; not every command tried |
| D2 | A build needs only `ANTHROPIC_API_KEY` | unit tests; not seen in a real build |
| D3 | Gym app by Claude, all screens, all journeys | **not done** |
| D4 | Five wishes, going back, backend, restart | **not done** with Claude; practice walk passed |
| D5 | 4+ screens at once, first preview a third faster | **shown** (33.7 min against more than 53.9) |
| D6 | A real agent 3 book passes `check` | **not met**: needs a new agent 3 run (below, H) |
| D7 | Golden app: Ready, practice 10 of 10, live | `check` says Ready; not built |
| D8 | Every item done or written down | open |

## Items

Filled in as helpers report. "Done" means code and unit tests; **nothing here has been seen with a real model yet**.

### Cost (C), B4, O2, O3

| Item | State | What was done |
| --- | --- | --- |
| B4 | done | a test writer can say "the test stands" (once); disputes about code-made checks go to starting states or `cannot`; tests may not use screens not built yet |
| C1 | done | the test writer gets an exact list: needed lines, money/permission/saved-data lines, starting states; nothing else |
| C2 | done | rules as signatures; the given lists are said to be complete |
| C3, C4 | done, then mended by the lead | old tool results are cut near 100,000 tokens; handover only if that frees too little. Review found a screen worker (opens at 59,000 to 74,000) would have handed over at 80,000, a step or two in; 5,000 is now kept before the price step instead of 20,000 (`16159857`) |
| C5 | done | editor and fixers list rare skills instead of pasting them |
| C6 | done | no Opus in default or Anthropic-only settings; a refused request is asked once more of the same model |
| C7 | done | fault pictures go with the task, not the cached group message |
| C8 | done | the prompt asks for independent calls in one reply |
| O2 | done | with only an Anthropic key every job asks Anthropic (unit tests) |
| O3 | done | the estimate prices each job at its model; a live build prints what is left of each total; a stop names file, line and value |

- With default settings the gym book is estimated at **USD 5.35, more than the shipped USD 5.00 Anthropic total**
  (the total counts all builds ever; 3.41 is already used). The owner's next build would stop unless this changes.
  Decided after the paid proof shows the real cost.
- A Gemini key in `.env` now lets a spent Anthropic total move work to Gemini instead of pausing.
- Expected on Haiku, from the failed real run: USD 0.05 to 0.07 a screen (a projection, not measured).

### Speed (S), B1, B3, B10

All committed, offline tests only. No full build has timed them yet.

| Item | State | What was done |
| --- | --- | --- |
| S1, S2, S3 | done | one lane per journey, up to 10 workers, only a running task holds a lane, a screen waits only for its own tests |
| S4, S5, S7, S8 | done | 3 check and 3 trial seats, type checking off the main thread, one rerun of the failing file, no wait for an empty batch |
| S6 | partly | a batch of screens and tests skips the whole-app check; each task is still checked at `done` and at the gate |
| S9 | partly | a warm bundler cache (a run took 14.8 s, then 1.9 s); "one build where possible" not done |
| S10, S11, S12 | done | one place retries "did not run"; a backend task re-tests only its screens; steps log durations |
| B1, B3, B10 | done | a stopped task frees its files; starting data must be written; paused workers go on in their conversation |

Screens at once on Box by Box, **from a simulation of the scheduler, not a build**: at most 5 before, 7 after; 7 rounds
before, 4 after.

### Layout, looks, recordings (M2, M4, M10)

Committed, offline tests only; no real model has run them.

| Item | State | What was done |
| --- | --- | --- |
| M2 | done | the recommended layout is built with its reason stored; the art director may switch; a wish switches it |
| M4 | done | the check could never have bitten (it read one file of a split model); fixed and on |
| M10 | done | four frames from up to three recordings reach the art director, kit worker and reviewer (needs macOS) |

### Hand-off from agent 3 (H) and the golden input (O4)

- H, partly: every fault found in the real books was in how agent 3 printed them, and the printing is fixed. **No real
  book on disk passes yet.** Left: one button does two writes (`SCR-004.reminder_yes`); nothing gives
  `Phone.device_token` or `Phone.locked_until`. That needs a new agent 3 run, which this phase did not do.
- O4, done: a 10-screen plant shop in `docs/spec-agent/outputs/golden-2027-01-01/plant-shop/`, with its pass list.
  `check` says Ready. Not built yet. Its plant photos need `PEXELS_API_KEY`; without it every plant shows a stand-in.

### App bugs (B2, B5 to B9, B11)

| Item | State | What was done, and what was seen |
| --- | --- | --- |
| B2 | done | sign-in by code works from the gym book; the 7 call tests of a practice gym app passed |
| B5, B6 | done | new demo rows reach the preview and typed rows stay; a failure code can be added (unit tests) |
| B7 | done | titles and the bar; seen in a browser (the hidden one-item bar: unit test only) |
| B8 | done | the report reads as a report (unit test) |
| B9 | shown harmless | a command stopped by shutdown looks like a failed `git ls-tree`; that this was the logged one is not proven |
| B11 | done | the web export writes source maps, so app errors name the app's file and line; asserted on Morning Bread |
| TC-14 | fixed (found on the way) | the practice gym app failed it on three screens before this phase; now 6 of 6 |

### Missing features (M1, M3, M5 to M9, M11 to M14)

Offline tests only, except where a browser or a server is named. No real model has run any of them.

| Item | State | What was done |
| --- | --- | --- |
| M1 | done | a setting adds a library; the app gets it and the import check allows it |
| M3 | done | side menu and hub, both seen in a browser |
| M5 | done | four motion styles always filled in; the special moment is checked |
| M6, M7, M8 | done | a big new piece gets a short spec and is built; a vague wish gets one question; early wishes are applied |
| M9 | done | tapping an element opens its file and line (Studio browser test) |
| M11 | done | check TC-20 catches a field under the keyboard (a browser page with 320 px taken off, not a real keyboard) |
| M12 | done | initials and a figure, or the owner's logo (needs a `manifest.json` entry, kind `logo`) |
| M13 | done | Playwright's own server was run for real and its screenshot reached the worker |
| M14 | done | plural rules are used on phones; ten unused libraries are removed from the template and agent 3's list |

Agent 3's capability sheet still offers "canvas drawing" (Skia). A book that asks for it now needs the library added
through the new setting.
