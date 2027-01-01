# Phase 5: finish the harness

The last of the [five phases](STATUS.md). Written 2027-01-01, after the night sessions of Phases 2 to 4 were merged and two code audits.

**Run by:** one Claude Code session **on the Mac** (live builds need its safety box and the keys), in Auto mode, with several helpers.

## The goal

When this phase ends, **the owner gives the harness an input, runs one command with only an Anthropic key, and gets a working app.** Everything below serves that.

## Where things stand

| | State on 2027-01-01 |
| --- | --- |
| Checks of the harness | types and layers clean, 1,237 tests passed, 31 skipped, 0 failed |
| Practice model | gym book: first preview, five changes, Build backend, database. Box by Box: 20 of 20 screens |
| Real model | 2 of 8 gym screens published; the book never ran through |
| Parallel work | in the real run, two or more models worked at once about 5% of the time; over half the time none did |
| Real run cost | USD 9.29 for a part of 8 screens: test writing 3.32, example screens 2.26 |
| Agent 3's real books | none passes the harness's intake |
| Phone | nothing has run on one |

Read: [REPORT-A](night/REPORT-A.md) (its verdict line was never filled in), [REPORT-B](night/REPORT-B.md), [REPORT-C](night/REPORT-C.md). The real run's logs: `harness/builds/night-c-gym/` in the worktree `harness-study-implementation-56fb04`.

## Done means

Each line needs to be **seen**, not only written.

| # | Done when |
| --- | --- |
| D1 | The owner's way from an idea to an app is one page, each command on it tried |
| D2 | A build needs only `ANTHROPIC_API_KEY`, with default settings |
| D3 | The gym app (8 screens), written by Claude: every screen published, no placeholder, every journey tapped in the browser |
| D4 | On it: five change wishes land, going back works, Build backend, data still there after a restart |
| D5 | A 20-screen practice build works on at least 4 screens at once, and reaches the first preview at least a third faster than at the start of this phase |
| D6 | A real agent 3 book passes `check`, or what is left is named as needing a new agent 3 run |
| D7 | The golden input (10 screens): `check` says "Ready", practice build 10 of 10; built live as far as money and free models go |
| D8 | Every item in the lists below is done with its proof, or written down as not done with the reason |

Only the owner can close: whether it is premium, and the app on a phone.

## Order, when something has to give

1. What stops a build (B, H).
2. Speed and cost (S, C), **before any Claude money**.
3. The practice proof, then the paid proof (D3, D4).
4. Missing features (M), by a helper, alongside 3.
5. The golden app.
6. The phone design and tidying.

## Helpers

Use them from the start. Each owns folders and edits nothing else; all work in this checkout and commit only their own paths. The lead owns `src/contracts/`, shared files and the money, reads every diff, and runs `pnpm check` after each batch.

| Helper | Owns | Items |
| --- | --- | --- |
| Speed | `src/conductor`, `gate`, `trial`, `checks`, `tools`, `workspace`; the scheduling block of `config/settings.yaml` | S, B1, B3, B10 |
| Cost | `src/context`, `roles`, `runner`, `models`, `skills/`; the model block of `config/` | C, B4 |
| The app | `template/`, `src/generators`, `app-model`, `changes`, `plugins`, `web`, `studio` | M, B5 to B9, B11 |
| Hand-off | `src/intake`, the book printing in `agents/spec`, the golden input | H, O4 |

Helpers that only search or check facts use a cheaper model. The same folder never has two writers; an item that needs another's folder goes to that helper.

**Run builds from a separate copy.** A proof or live build runs from a detached worktree of a green commit (`git worktree add --detach <folder> HEAD`), so helpers' edits don't change a build while it runs. Remove it after.

## Start

1. `git fetch origin`, `git merge claude/agent-5-progress-3a2db3` (the night branches are already merged there), `git merge origin/main` (newer agents 1 to 4; no harness files). In `DECISIONS.md` and `PROGRESS.md` keep both sides and renumber the harness's rows.
2. Tag `pre/harness-phase5-<yyyymmdd-hhmm>`.
3. Read `harness/CLAUDE.md`, [START-HERE](START-HERE.md), the reports, and sections 5 to 18 and 22 of the [requirements](../requirements/OWNER-REQUIREMENTS.md).
4. `pnpm check` in `harness/`; it must be green.
5. **Measure before changing:** from a detached copy, a practice build of Box by Box to the first preview. Note the minutes and how many screens were in progress at once. This is the baseline for D5.

## Rules

- Don't ask and don't stop. Write what needs the owner into the report and go on with what doesn't depend on it.
- Stay on your branch. No new branches, no force push, nothing into `main`.
- Commit after every fix, `type(scope): summary` with a body.
- **Fix the harness, never a generated app by hand.** A fault a real model hits gets a test.
- Don't lower a check to get green, or to get faster. A check that is wrong is fixed, with one sentence saying why.
- Items marked (audit) come from reading code: confirm each before changing it.
- Stop only processes you started, **by PID**. Never `pkill` by a name pattern.
- Never read or print `.env` or a key.
- Keep `PHASE-5-REPORT.md` current as you go, so a fresh session can continue from it.

## Money

**Anthropic: USD 3 at the very most, for this whole phase, all builds together. Aim for 2.** Gemini, Groq and OpenRouter: as much as wanted.

`data/harness/spend.jsonl` of the main checkout holds USD 3.41 of Anthropic and the shipped total is USD 5. Set `budget.vendor_total.anthropic: 6410000` (micro-dollars: 3.41 spent and 3 more) in a settings file that is **not committed**, and pass it with `--settings` on every live command that uses Claude.

**Free models first,** to find where the harness breaks (`config/vendors/gemini.yaml`, `openrouter.yaml`). They were weak on 2027-01-01: the light Gemini model stalls and writes tests that prove nothing, the larger one allows 20 requests a day, Groq's free limit was too small for a worker. Their apps prove nothing about quality. Gemini calls are counted at list price against the per-build limit, so don't give a free run a small `--max-usd`.

**Then Claude, only for what free models cannot prove:**

- Every job on `claude-haiku-5-5`; the art director may use Sonnet. No other Sonnet and no Opus, not even as a backup. Check with `node src/cli/main.ts models --settings <file>`.
- Keep Haiku requests under 100,000 tokens (five times the price above it).
- Never pay to repeat the same failure: read `trace`, fix, resume.
- After the first two screens, work out the whole app's cost. If it passes what is left, stop and fix why.

| Gate | Most it may use |
| --- | --- |
| Proving single fixes | USD 0.30 |
| The gym app with its changes and backend | what is left, at most 2.70 |
| The golden app | only what is still left |

When the money is gone, stop using Claude, finish everything else and say what was not proven. Agents 1 to 4 are not run on Claude.

## S. Speed and parallel work

| # | Now | Wanted |
| --- | --- | --- |
| S1 | `roles.*.parallel` (screen: 15) is never read; the limit is `workers.max: 6` with `lanes_per_group: 1`; groups are link clusters, 2 in the gym app, 5 in Box by Box (`config/settings.yaml`, `conductor/decide/start.ts`, `intake/convert/groups.ts`) | one worker for each user journey, as the owner asked, or more lanes; `parallel` read; many screens at once where their files don't collide |
| S2 | A task waiting for a shared change or the gate still holds its lane (`decide/view.ts`, `gate/index.ts`) (audit) | waiting frees the seat and the lane |
| S3 | All other screens wait for the hardest one, its tests and the first writer of any shared value (`conductor/phases/screens.ts`) (audit) | only what truly depends on it waits |
| S4 | 2 check seats and 2 trial seats for 6 workers; tests on one app server take turns with one Playwright worker (`settings.yaml`, `trial/run-tests.ts`) | enough seats; servers or data per worker so tests run side by side |
| S5 | Type checking runs on the main thread and stalls every worker (`checks/steps/types.ts`) (audit) | off the main thread |
| S6 | Each task is checked at `done`, at the gate, then the whole app with all unit tests per batch (`tools/done.ts`, `gate/judge/still.ts`, `gate/steps/build-batch.ts`) (audit) | only what changed is checked again |
| S7 | A failing test runs 4 times; a failing unit test reruns the whole unit suite (`tests.reruns: 3`, `trial/units.ts`) | rerun the failing one once; unsteady tests still caught |
| S8 | A batch of one waits up to 30 s (`gate/batch.ts`) (audit) | no wait when nothing else is coming |
| S9 | Each test task builds and tests two apps in turn with a cold cache (`gate/judge/red-first.ts`, `trial/build-web.ts`). In the real run `done` took 83 minutes over 54 calls | warm cache, one build where possible |
| S10 | "Did not run" retries stack across `done`, gate, build and conductor (audit) | one place retries |
| S11 | Each backend task re-tests all finished screens on both stores (audit) | only what it touches |
| S12 | Gate and test steps log no duration | every step does, so idle time can be explained |

## C. Cost and screen optimization

| # | Now | Wanted |
| --- | --- | --- |
| C1 | Test writing is the largest cost (3.32 of 9.29). 27 to 42 checks a screen (audit), though the requirement is "only the necessary ones"; 29 of 41 `try` runs failed | the necessary tests only (requirements 14), written right the first time |
| C2 | About 70% of tool calls in the real run were `read`, `grep`, `glob`; the same files were read again and again | workers are handed what they look for |
| C3 | Old tool results are never trimmed (`runner/worker.ts`) (audit) | trimmed |
| C4 | Haiku requests passed 100,000 tokens (28% of Haiku spend, audit) | they stay under it |
| C5 | A role's skills are pasted whole (`context/role-block.ts`; editor about 42,000 characters) | names listed, opened on demand, where quality holds |
| C6 | The backup of every cheap job is Sonnet; Sonnet jobs back up to Opus | a second cheap try first; no Opus by default |
| C7 | A task's fault pictures sit inside the cached group message, so the cache is rewritten per task; 33 of 79 chats started with no cache read (audit) | the shared part stays identical and cached |
| C8 | Most replies make one tool call though the prompt asks for groups | several independent calls at once |

## B. Bugs

| # | Fault | Done when |
| --- | --- | --- |
| B1 | A task that stops with a question keeps its files locked (`conductor/worker.ts`) | others go on |
| B2 | Sign-in by code cannot be written from the gym book: nothing keeps a sent code and its time; the task asks for what the runtime does under another name (`digits`, not `code`) | it works in any book that has it |
| B3 | A check whose starting data nobody wrote is "not run" and does not block the screen, sign-in, money and saving included (`checks/typed/head.ts`, `gate/results.ts`) | the data gets written; such a screen is not called done without them |
| B4 | A test writer cannot confirm a right test; a dispute about a check made by code goes to a role that cannot change it; early screens' tests need screens not built yet | each has a way out |
| B5 | The preview keeps the first version's data, so new demo rows are missing | new rows appear, typed data stays |
| B6 | "Add a failure code" answered with "the call already exists" | the code is added |
| B7 | Titles touch the left edge; long tab names crowd the bar; one main place shows a bar with one item | seen right |
| B8 | The report shows raw tool errors and faults of old tries | a person can read it |
| B9 | One shutdown logged "git ls-tree failed" | cause found or shown harmless |
| B10 | After a pause, unfinished workers start over (`conductor/worker.ts`, `recovery.ts`) (audit) | they continue |
| B11 | App errors carry no file and line (no source maps) (audit) | the fixer gets file and line |

The Morning Bread stand-in does not build; look last.

## H. The hand-off from agent 3

The 15 newest real books (`agents/spec/.runtime/runs/*/book` of the main checkout; one app, 12 screens, none from a finished run) are **all blocked**. The newest, `run_01MB78G61WAJZK4GDJPHE65S50`: B6 an ID used twice; B10 two calls named in one field; B12 sentences where a name belongs and values from fields that don't exist; words listing other placeholders than their text holds.

For each kind decide which side is wrong, and fix that side. In `agents/spec` only how the book is printed and checked, with offline tests. Prove with `node src/cli/main.ts check <book> --country IN --currency INR --allow-unverified-hash`.

## M. Asked for, missing or half done

| # | Missing | Done when |
| --- | --- | --- |
| M1 | Libraries added by settings (versions pinned, a new one needs a request) | a setting adds one, the app gets it, the import check allows it, workers are told what it is for |
| M2 | Only one of the book's 2 or 3 layouts per screen is built (`intake/convert/screens.ts`, `context/sheet/layout.ts`) | the choice is made with a reason and can be changed by a wish |
| M3 | Navigation is a bottom bar or nothing (`app-model/schema-records.ts`, `generators/app/routes.ts`) | at least two more kinds (for example a side menu, a hub) |
| M4 | The "looks different from earlier apps" check is off (`quality.look_axes_min: null`) | on, and it bites |
| M5 | 4 motion styles and one special moment per journey are only asked in prompts | checked |
| M6 | A big new feature is only "kept for later" (`changes/wishes/service.ts`) | it gets its own short spec (from agent 3 or a worker) and is built through `add` |
| M7 | A vague wish gets no question unless it is risky (`changes/wishes/read-wish.ts`) | one short question |
| M8 | Before the first preview only the look can change and examples are not rebuilt (`conductor/actions.ts`) (audit) | the user's early wishes are applied |
| M9 | Tapping an element does not lead to its file and line | it does |
| M10 | Screen recordings given as references are never looked at (`intake/inputs.ts`) | workers see frames |
| M11 | Layout with the keyboard open is never checked | checked |
| M12 | Icon and splash are one drawn letter | a better mark; the owner's logo used when given |
| M13 | Plug-ins: tried on a fake server only; pictures a tool returns are dropped | one real server tried; pictures reach the worker |
| M14 | Libraries pinned in the template that nothing uses | used or removed |

## O. The owner's way in

| # | Wanted |
| --- | --- |
| O1 | `docs/runbooks/make-an-app.md`: from an idea to an app (agents 1 to 3, approve, find the book, `check`, `build`, open, change, backend), every command tried with what costs nothing |
| O2 | A build with only an Anthropic key, default settings and the fewest flags |
| O3 | The owner's next build must not stop on this phase's spend total. Don't raise the shipped total without saying so: at the start of a build say what it will likely cost and what is left, and when a total stops it name the exact line to change. Put that line in the report |
| O4 | The golden input, and a short note on how to copy and edit it |

## The proofs

### Practice (no money)

The whole walk on the gym book (`PRACTICE_BOOK=gym node_modules/.bin/vitest run --project integration tests/integration/practice-build.test.ts`, about 84 minutes, background) and on Box by Box, changes included (the same without `PRACTICE_BOOK`, up to 4 hours). Then the speed measure against the baseline. Type `approve`, `answer` and `backend` at a running build once.

### Claude: the gym app

First the same book on free models until nothing in the harness stops it. Then a fresh build:

```bash
LLM_MODE=live node src/cli/main.ts build ../docs/spec-agent/outputs/stand-in-2026-12-31/gym-classes/book --name phase5-gym --country DE --currency EUR --allow-unverified-hash --answers yes --settings <file> --max-usd 2.70
```

Run; when it stops or a screen fails its tries, read `trace phase5-gym <screen>`, fix the harness with a test, `resume` (`--move-over` if the template changed). Then: 8 of 8 published; every screen opened light and dark and every journey tapped, pictures under `shots/phase5/`; five wishes (words, colour or corners, a new field, a removed button, a new screen), then `restore`; `backend`, second preview, restart, data still there; `eval`; cost and minutes per screen.

### The golden input and app

A **10-screen plant shop with care reminders**, in the format of the gym stand-in book, at `docs/spec-agent/outputs/golden-2027-01-01/plant-shop/book/`, marked as a stand-in (another app if the owner's message names one). Screens: welcome; sign in by code; shop with photos and filter; plant with add to cart and out of stock; cart; checkout with a pretend payment that can be refused; order status with steps and a map; my plants with a care ring and chart; me (sign out, delete account); orders to pack, for shop staff, whose changes the customer sees. Demo data: a customer, a staff member, 12 plants with pictures, 6 orders in different states, a customer with nothing yet.

With it, `golden-pass-list.md`: every button and state per screen, every journey, five wishes with what must be true, and the lines only the owner can judge. Build it live after D3: Claude only with money left, else free models. Never change the book to make it pass. Mark each line `pass`, `fail` or `did not run`.

## Phone

The browser preview needs nothing more. For a phone, Expo's viewer app does not serve end users: on iPhone it loads a local project only for the same Expo account, and published ones only for members of the owner's organisation. So the product needs **its own preview app that loads any generated app**, built once in the cloud. Write that one-page design, with the accounts the owner must open (Expo, Apple developer) and what each costs, and prepare what needs no account. Xcode is not needed by users; for testing on a simulator the owner can install it.

## At the end

- `PHASE-5-REPORT.md`: the verdict first; D1 to D8; every item with done, not done and why; money by app and screen; minutes per screen, before and after; how to open each app; **the exact first command for the owner's own app**; whether it is ready to go into `main`.
- Fold the night's decisions (A1 to A23, B1 to B16, C1 to C22) into `DECISIONS.md`; bring `STATUS.md` and `PROGRESS.md` up to date.
