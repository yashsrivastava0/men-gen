# Phase 5: make it real, then the golden test

The last of the [five phases](STATUS.md). Written 2027-01-01, after the three night sessions of Phases 2 to 4 were merged.

**Run by:** one Claude Code session **on the Mac** (live builds need its safety box and the keys), in Auto mode, with up to 3 helpers.

## Where things stand

| | State |
| --- | --- |
| Whole harness, checks | types and layers clean, 1,237 tests passed, 31 skipped, 0 failed (merged code, 2027-01-01) |
| Practice model | the gym book walked from first preview through five changes, Build backend and database (session A); Box by Box built 20 of 20 screens |
| Real model | 2 of 8 gym screens published; the book never ran through (session C) |
| Look | two apps with different looks, on screens written by hand (session B) |
| Phone | nothing has run on one |
| Agent 3's real books | **none passes the harness's intake** (below) |

Sources: [REPORT-A](night/REPORT-A.md), [REPORT-B](night/REPORT-B.md), [REPORT-C](night/REPORT-C.md). REPORT-A's verdict line was never filled in; trust its table.

## What the five phases still owe

| Phase | Done by | By its own "done when" |
| --- | --- | --- |
| 1 Context | before the night | done |
| 2 The whole flow | session A | a 20-screen app builds and changes land, but changes were seen only on the 8-screen one (F15) |
| 3 Premium look | session B | built; its test is the owner's word "premium", not given yet |
| 4 Plug-ins and watching | session C | met: a worker uses a plug-in tool in a test, against a fake server. Libraries added by settings were never built (F14) |
| 5 Real testing | this session | not started |

## Done means

In this order of importance. Each needs to be **seen**, with a real model unless it says otherwise.

1. The gym app (8 screens), written by Claude: every screen published, **no placeholder**, every journey tapped through in the browser. This is the one paid proof.
2. Five change wishes land on it, and going back works.
3. "Build backend", the second preview, and the data still there after a restart.
4. The golden app (10 screens): written, `check` says "Ready", and a practice build reaches the first preview with 10 of 10. Live on free models as far as they get; on Claude only with money left. Every pass-list line marked.
5. A real agent 3 book passes `check`, or what is left is named as needing a new agent 3 run.
6. Pictures of each app built, light and dark. Don't spend Claude money only for this.
7. A score card (`eval`), cost per screen and time per screen.

Only the owner can close: the app on a phone, and whether it is premium.

## Start

1. `git fetch origin`, then `git merge claude/agent-5-progress-3a2db3` (the three night branches are already merged there) and `git merge origin/main` (newer agents 1 to 4; no harness files). In `DECISIONS.md` and `PROGRESS.md` keep both sides and renumber the harness's rows.
2. Tag `pre/harness-phase5-<yyyymmdd-hhmm>`.
3. Read `harness/CLAUDE.md`, [START-HERE](START-HERE.md), the top of [STATUS](STATUS.md), the three reports, and sections 6, 7, 11 to 13 and 22 of the [requirements](../requirements/OWNER-REQUIREMENTS.md).
4. `pnpm install` if needed, then `pnpm check` in `harness/`. It must be green before anything else.

## Rules

- Don't ask and don't stop. Write what needs the owner into the report and go on with what doesn't depend on it.
- Stay on your branch. No new branches, no force push, nothing into `main`.
- Commit after every fix, `type(scope): summary` with a body.
- **Fix the harness, never a generated app by hand.** A fault a real model hits gets a test.
- Don't lower a check to get green. A check that is wrong is fixed, with one sentence saying why.
- Stop only processes you started, **by PID**. Never `pkill` by a name pattern (a night session did, and may have stopped another session's servers).
- Never read or print `.env` or a key.

## Money

**Anthropic: USD 3 at the very most, for this whole phase, all builds together. Aim for 2.** Gemini, OpenRouter and Groq: as much as wanted.

`data/harness/spend.jsonl` of the main checkout already holds USD 3.41 of Anthropic, and the shipped total is USD 5. So set `budget.vendor_total.anthropic: 6410000` (micro-dollars: 3.41 spent and 3 more) in a settings file that is **not committed**, and pass it with `--settings` on every live command that uses Claude.

**Free models first,** to find where the harness breaks (`config/vendors/gemini.yaml`, `openrouter.yaml`).

- They were weak on 2027-01-01: the light Gemini model stalls, repeats a failing try and writes tests that prove nothing; the larger one allows 20 requests a day; Groq's free limit was too small for a worker. A stall there is a harness fault only if `trace` says so, and their apps prove nothing about quality.
- Gemini calls are counted at list price against the per-build limit (C9), so don't give a free run a small `--max-usd`.

**Then Claude, only for what free models cannot prove.**

- Every job on `claude-haiku-5-5`. The art director may use Sonnet, which is one short task. No other Sonnet and no Opus, **not even as a backup**: the default backup of a Haiku job is Sonnet, at 20 times the price. Check with `node src/cli/main.ts models --settings <file>`.
- A Haiku request over 100,000 tokens costs five times as much. Put the soft cap of the screen and test jobs near 100,000, and raise it only if workers run out of room.
- `tests.reruns: 1`.
- Never pay to repeat the same failure: read `trace`, fix the harness, then resume.
- After the first two screens, work out the whole app's cost. If it passes what is left, stop and fix why.

| Gate | Most it may use |
| --- | --- |
| Proving single fixes (step 1) | USD 0.30 |
| The gym app with its changes and backend (step 4) | what is left, at most 2.70 |
| The golden app on Claude (step 6) | only what is still left |

When the money is gone, stop using Claude, finish everything else with the practice and free models, and say in the report what was not proven.

## Work, in order

Steps 3 and 5 need no money and can run beside the others, each with its own helper and files.

### 1. Fix what stops a real build

From the night reports. Each gets a test; most need no live call.

| # | Fault | Done when |
| --- | --- | --- |
| F1 | A task that stops with a question keeps its files locked, so the writers behind it never start (B) | a parked task no longer holds up other work |
| F2 | The sign-in calls cannot be written from the gym book: nothing keeps a sent code and its time. The task also asks for something the runtime does already under another name (`digits`, not `code`) (B) | sign-in by code works in the gym app and in any book that has it |
| F3 | A failing screen is slow: each failing test runs four times (`tests.reruns: 3`). One round took 12 minutes, under 5 with 1 (C) | fewer reruns by default, and an unsteady test is still caught |
| F4 | A test writer asked "is this test right?" cannot just say yes: `done` refuses a task with nothing written (C) | it can confirm, with a reason |
| F5 | A dispute about a check made by code (TC-…) goes to the test writer, who cannot change it (C) | it goes to someone who can settle it |
| F6 | A check whose own starting world nobody wrote is "not run" and does not block the screen (C15, weaker than design 7.5) | the test writer is asked for those worlds; `eval` counts what did not run; a screen with a money, sign-in or saving check not run is not called done |
| F7 | The first screens' tests ask for things of screens not built yet (C) | they don't, or the check waits for the other screen |
| F8 | The preview keeps the data of its first version, so demo rows added later are missing (C) | a new version shows its demo rows and keeps what the user typed |
| F9 | "Add a failure code to `cancelBooking`" is answered with "the call already exists" (C) | the code is added |
| F10 | A screen title touches the left edge; long tab names crowd the bar; one main place shows a bar with one item (B, C) | seen right in the browser |
| F11 | The report shows raw tool errors under "Degraded" and faults of old tries under "Not fixed" (C) | a person can read it |
| F12 | One shutdown logged "git ls-tree failed" (C) | cause found or shown harmless |
| F13 | `approve`, `answer` and `backend` were tested as code, never typed at a running build (A) | each typed once in step 2 |
| F14 | Left over from Phase 4: a library cannot be allowed by settings. The rule: versions are pinned and a new library needs a request (requirements, section 20) | a setting names a package and version, the app gets it, the import check allows it and workers are told what it is for; seen in a practice build |
| F15 | Left over from Phase 2: change requests were seen to land only on the 8-screen app | the walk through changes passes on Box by Box (20 screens) in practice: `practice-build` without `PRACTICE_BOOK`, in the background, up to 4 hours |

The Morning Bread stand-in does not build (A). Look only if everything else is done.

### 2. Practice proof of the merged harness (no money)

Run the whole walk on the gym book in the background (`PRACTICE_BOOK=gym node_modules/.bin/vitest run --project integration tests/integration/practice-build.test.ts`, about 84 minutes; `PRACTICE_SAVE=<folder>` keeps a copy at the first preview), and a Box by Box build to its first preview. Both green before any live build.

### 3. The real hand-off from agent 3

The 15 newest real books are in `agents/spec/.runtime/runs/*/book` of the main checkout: one app (Laundry Plan, 12 screens), none from a run that finished (6 stopped, 5 crashed, 3 hit their money tripwire, 1 had failed parts). **Every one is blocked.** So some faults may go away with a finished run, but the four below are in the text itself. Only the practice-made book is "Ready". The newest (`run_01MB78G61WAJZK4GDJPHE65S50`) fails on:

| Check | What is wrong |
| --- | --- |
| B6 | one ID is used twice (`SCR-003.dryer_tick`) |
| B10 | one field names two calls, with words around them |
| B12 | sentences where a name belongs, and values from fields that don't exist (`Phone.device_token`) |
| model | some words list other placeholders than their text holds |

For each kind, decide which side is wrong: the harness reads too strictly, or agent 3 prints badly. Fix that side. In `agents/spec` touch only how the book is printed and checked, with offline tests. Run `node src/cli/main.ts check <book> --country IN --currency INR --allow-unverified-hash` on the real books. Do not run agents 1 to 4 live; if a fresh real book is needed, say what that run would cost.

### 4. The gym app, live

First the same book on free models until nothing in the harness stops it. Then on Claude, a **fresh** build, not `night-c-gym` (older code):

```bash
LLM_MODE=live node src/cli/main.ts build ../docs/spec-agent/outputs/stand-in-2026-12-31/gym-classes/book --name phase5-gym --country DE --currency EUR --allow-unverified-hash --answers yes --settings <file> --max-usd 2.70
```

The loop: run; when it stops or a screen fails its tries, read `trace phase5-gym <screen>`; fix the cause in the harness, with a test; `resume` (with `--move-over` if the template changed). Then, in this order:

1. 8 of 8 screens published, 0 placeholders.
2. Open every screen in the browser, light and dark, tap every journey, save pictures under `shots/phase5/`.
3. Five wishes: other words; another colour or corner style; a new field; a removed button; a new screen. Each lands as a version. Then `restore` to the first.
4. `backend`, the second preview, the journeys again, restart the server: the data is still there.
5. `eval phase5-gym`; note cost and minutes per screen.

### 5. The golden input (no money)

A **10-screen app with test data**, written by this session in the format of the gym stand-in book, at `docs/spec-agent/outputs/golden-2027-01-01/plant-shop/book/`, marked as a stand-in. If the owner's message names another app, write that one instead.

The default, a plant shop with care reminders:

| # | Screen | It tests |
| --- | --- | --- |
| 1 | Welcome | first view, pictures, motion |
| 2 | Sign in by code | form, wrong code, sending again |
| 3 | Shop | list with photos, filter, empty and failed |
| 4 | Plant | details, add to cart, out of stock |
| 5 | Cart | change amounts, remove, empty |
| 6 | Checkout | address form, pretend payment that can be refused |
| 7 | Order status | steps, map, a state that changes |
| 8 | My plants | care plan, ring and chart, "watered" that stays |
| 9 | Me | name, sign out, delete the account |
| 10 | Orders to pack (shop staff) | second role: what staff change, the customer sees |

Demo data: a customer and a staff member, 12 plants with pictures, 6 orders in different states, and a customer with nothing yet.

Beside it, `docs/harness-study/implementation/golden-pass-list.md`: for each screen every button and state; every journey; five change wishes with what must be true after each; and the lines only the owner can judge. Done when `check` says "Ready" and a practice build reaches the first preview with 10 of 10.

### 6. The golden app, live

Only after line 1 of "Done means" passed, and on Claude only with money left; else on free models, with the unreached lines marked `did not run`. The same loop as step 4. **Do not change the golden book to make it pass**; a real defect of the book is fixed and listed. Mark every pass-list line `pass`, `fail` or `did not run`.

### 7. Looks and phone

- Pictures of the apps side by side. If two look alike, fix the cause.
- The phone: **Xcode is not installed** (command line tools only, 28 GB free on 2027-01-01). If it is there by now, `phone <app> --platform ios` and the iOS Simulator tool, with pictures. If not, write the owner the exact steps and what it needs.

## At the end

- `PHASE-5-REPORT.md` in this folder: the verdict first; each line of "Done means"; money by app and by screen; minutes per screen; what is left; how to open each app; whether it is ready to go into `main`.
- Fold the night's decisions (A1 to A23, B1 to B16, C1 to C22) into `DECISIONS.md`, and bring `STATUS.md` and `PROGRESS.md` up to date.
