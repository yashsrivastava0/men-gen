# Phase 6 report: the first real app, on Meta's models

**Does app generation work? Not yet shown.** (Kept current while the work runs, 2027-01-01/02, UTC.)

The brief: [PHASE-6.md](PHASE-6.md). The owner's start message wins where it differs.

## Your morning

(Written while clean run 6 is still running; the last numbers come when it ends.)

On your Mac, with `META_API_KEY=...` in the `.env` at the top of the repository. Once:

```bash
git checkout main && git pull
```

```bash
cd harness && pnpm install && (cd template && pnpm install) && pnpm exec playwright install chromium
```

**1. The ready app** (a coffee shop's pre-orders, 6 screens; from `harness/`): about USD 1.30 and about an hour.

```bash
LLM_MODE=live node src/cli/main.ts build ../docs/spec-agent/outputs/stand-in-2027-01-02/coffee-preorder/book --country IN --currency INR --allow-unverified-hash --max-usd 2.50
```

Its page opens in the browser and shows every step. It asks you twice: a look at the first three screens, and "Is it right?" at
the end, where yes builds the server and the database. Add `--answers yes` if you will not be there. Ctrl+C pauses;
`LLM_MODE=live node src/cli/main.ts resume kadak-coffee` goes on.

**2. Your own idea**: [the runbook](../../runbooks/make-an-app.md), "From an idea to a book". Questions and Brief about USD 0.10,
the plan about USD 0.45 for six screens, then the build as above with the folder that the website shows.

**The limits**: `--max-usd` is for one build. Over all builds of a machine at most USD 5 go to Meta
(`budget.vendor_total` in `harness/config/settings.yaml`); raise it there when it says so.

## Pick up here

- Machine: cloud, environment `mem-gen2` (the session was started on "mem gen" and moved). Setup: `uv sync --all-packages`,
  `bash scripts/cloud-setup.sh`, `apt-get install bubblewrap`.
- **Live build 1** (the build that was repaired while it ran): 6 of 6 screens, journeys written; paused. It is the test bed
  for wishes and the features never seen with a real model.
- **Clean runs 1 to 4** were stopped by me at a fault of ours (see the money table). **Clean run 5** (began 00:53) has 6 of 6
  screens and all journeys, and is in phase 5 (review and repair of the look). It was paused and resumed on a corrected
  builder three times, so it is **not** the clean run of item 19.
- **Clean run 6** runs since 02:04 from `8e0af6c` in the folder `clean6`; nobody touches it. Next: the walk of item 20 on it,
  the wishes on live build 1, and the laundry book with what is left.
- **Idea to book**: Compass and Spec have both run live (see the money table). The Ready book:
  `agents/spec/.runtime/runs/run_01MB9Y21FW6DA9RJ828KJ5JAMW/book` (not in git; the harness guesses USD 4.84 for it).
- Helpers: one on the Linux box, libraries and plug-ins; one on conductor and gate; one on the books and agents 1 to 4.

## Money (Meta, USD; at most 10.00)

| When (UTC) | What | Cost | Sum |
| --- | --- | --- | --- |
| 2027-01-01 22:05 | one probe from the Python gateway | 0.0000 (a list call) | 0.0000 |
| 2027-01-01 22:08 | the harness's probe of Ember (5 calls) | 0.0002 | 0.0002 |
| 2027-01-01 22:15 | Ember: several tools at once, a tool's picture, cache, effort, errors (15 calls) | 0.0054 | 0.0056 |
| 2027-01-01 22:18 | Spark: the same without effort (8 calls) | 0.0541 | 0.0597 |
| 2027-01-01 22:24 | both: reading a real screenshot, from a user message and from a tool | 0.0102 | 0.0699 |
| 2027-01-01 22:17 | a live start that was blocked (the start check's picture was too small for Spark, a port was taken) | 0.0120 | 0.0819 |
| 2027-01-01 22:19 to 23:49 | live build 1 of the coffee app, **paused**: look, rules, data, calls, kit, tests; Menu, Drink and Favourites published, Pickup 33 of 34 tests (then wrongly replaced by a placeholder), Order 34 of 43 | 0.8947 | 0.9766 |
| 2027-01-01 22:57 | one call without `NODE_USE_ENV_PROXY`: the proxy is found by itself | 0.0001 | 0.9767 |
| 2027-01-02 00:08 to 00:22 | live build 1 went on: Orders published, two missing starting states added; stopped by itself although Order was still being repaired (`6fa8ed1`) | 0.0745 | 1.0512 |
| 2027-01-02 00:15 to 00:22 | **clean run 1**, stopped by me: the gate refused the look three times over a colour its own check had passed (`0547469`) | 0.1940 | 1.2452 |
| 2027-01-02 00:25 to 00:34 | **clean run 2**, stopped by me: look, rules, data and call tests published; the drinks calls could not pass a test without `await`, and the judge might not change that test (`d2cf03c`) | 0.4253 | 1.6705 |
| 2027-01-02 00:33 to 00:36 | **agent 1 (Compass) live on the cheap model**, a short talk: 3 questions, then "Decide the rest for me"; Brief approved, 7 features, 13 screens, 26 calls, no fallback, 3.8 minutes | 0.0825 | 1.7530 |
| 2027-01-02 00:36 to 00:39 | **clean run 3**, stopped by me in its first minutes: the checks would have typed 2 into "10 to 60" (`2a98b34`) | 0.0461 | 1.7991 |
| 2027-01-02 00:17 to 00:42 | **agents 3 and 4 (Spec and Verify) live on the cheap model**: the saved laundry idea, six of its screens, no research: 122 calls, one repeat, book approved; the harness's `check` still blocks it (names of rules that are not in the book, 4 other places) | 0.4543 | 2.2534 |
| 2027-01-02 00:36 to 00:51 | live build 1 goes on: Pickup tried again by itself; its own written test was wrong (the check of test files now names that slip), the judge was asked twice | 0.3007 | 2.5541 |
| 2027-01-02 00:40 to 00:51 | **clean run 4**, stopped by me in phase 2b: two tests of calls that nothing could pass (`4091649`); look, rules, demo data and half of the kit done | 0.5659 | 3.1200 |
| 2027-01-02 00:53 to 01:04 | live build 1: Pickup published, so **6 of 6 screens stand**; phase 5 (whole app) reached for the first time; its four journeys were written and passed, and were refused for a fault in another folder (`73a1d08`); paused | 0.7991 | 3.9191 |
| 2027-01-02 00:53 to 01:16 | **clean run 5** up to Menu: calls, rules, demo data, kit, kit review and the tests of all six screens went through at the first or second try; paused at two false faults of our checks and one dead end (`c67769a`, `8259f85`), then resumed | 0.6643 | 4.5834 |
| 2027-01-02 01:19 to 01:44 | clean run 5 goes on: **6 of 6 screens published, no placeholder** (Order without written tests), and **all four journeys written, tried and published at the first try** for USD 0.015 together; two stops for harness faults (`0e1e48a`, `6ccfaa9`); in phase 5 the whole check finds the lost coloured top by itself and repairs it | 0.3814 | 4.9648 |
| 2027-01-02 01:44 to 02:04 | clean run 5 to its end: look of the parts and of Menu improved from the reviewer's notes, **first preview offered (01:52, 59 minutes after the start, with my stops in it)**, tables written and **all screens with tests pass on the real database**; two more holes of ours closed (`74f2af2`, `8e0af6c`) | 0.2088 | 5.1736 |
| 2027-01-02 02:04 | **clean run 6** starts from `8e0af6c`, default settings, at most USD 2.50; nobody touches it | | |

**A second session spends from the same USD 10.** "Agent 5 harness phase 5" also works on Phase 6 (the owner told it to go on at 22:00 UTC). It said at 22:14: about 0.03 spent, one gym build running with a cap of 1.00, no further paid run until the owner says; its own total cap is 3.00. It is counted here as 3.00 until it says what it spent.

## First 20 minutes

| Question | Answer |
| --- | --- |
| A safety box on Linux? | yes: `bwrap` 0.9 installs with apt and works, network and file system closed |
| A Meta call from the harness? | yes, its first ever: answers, reads a picture, reads its cache, calls a tool |
| From the Python gateway? | yes |
| Blocked | `cdn.playwright.dev` (the browser already on the machine works), Expo's servers, Pexels, `dev.meta.ai` |
| Only the owner | real photos: `images.pexels.com` and a key for `api.pexels.com` (without them stand-in pictures) |

## How Meta behaves, measured through the harness

| | Ember | Spark |
| --- | --- | --- |
| Three tool calls in one reply | yes | yes |
| Two edits in one `edit` call | yes | yes |
| A picture given by a tool is seen | yes | yes (not a 32 px one: the start check's test picture was too small and would have blocked a build) |
| Long prompt sent again | 99.7% from the cache | 99.6% from the cache |
| Speed | about 350 output tokens a second; a small code task 3 to 6 s | about 100 to 150 |
| Effort low to max on a small task | 800 to 2,000 thinking tokens, no clear order | not measured |
| Errors | 400, 401, 404 and 429 come as JSON with a clear sentence | the same |

## Each job on the cheap model (clean run 5, item 7)

One line per kind of worker; "first try" means its first `done` was published. Every worker tool was used by a Meta model
in live build 1 or clean run 5: read, grep, glob, write, edit, look, tap, check, try, done, request, report, model_op.

| Job | Model | Workers | Turns each | New input, k tokens each | Out, k tokens each | USD each | Finished |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Art director | strong | 1 | 3 | 15 | 6.6 | 0.051 | first try |
| Rules | cheap | 1 | 9 | 18 | 8.5 | 0.0045 | first try |
| Demo data | cheap | 1 | 7 | 26 | 11 | 0.0059 | first try |
| Calls (backend logic) | cheap | 2 | 3 and 10 | 10 to 31 | 2 to 12 | 0.0015 to 0.0066 | first try |
| Tests of calls and screens | cheap | 8 | 3 to 10 | 6 to 22 | 3 to 12 | 0.0015 to 0.0056 | 6 of 8 alone; two went to the strong model (0.07 to 0.18 each) |
| Parts (kit) | strong | 1 | 18 | 65 | 30 | 0.33 | first try |
| Example screens | cheap | 3 | 22 to 40 | 29 to 78 | 14 to 31 | 0.009 to 0.020 | 3 of 3 |
| Screens | cheap | 4 | 7 to 22 | 20 to 46 | 7 to 14 | 0.005 to 0.010 | 3 first try, 1 after a fault of ours |
| Journeys | cheap | 4 | 7 to 8 | 13 to 29 | 5 to 8 | 0.0032 to 0.0051 | 4 of 4 first try |
| Repairs (own screen, shared parts) | cheap | 4 | 5 to 18 | 25 to 40 | 1 to 6 | 0.002 to 0.006 | all so far |
| Reviewer | strong | 3 | 8 to 9 | 33 to 61 | 6 to 10 | 0.09 to 0.16 | first try |

So three quarters of the money goes to the strong model: kit, reviewer, and a test that two cheap tries could not settle.

## Seen with a real model for the first time (items 17 to 20 and G)

All on clean run 5, the coffee app that the cheap model built (finished 02:15, backend and database in it).

| What | Result |
| --- | --- |
| The walk in a browser, 390 by 844 | 25 of 25 screens and states right in light and dark; 8 of 8 journeys, 45 of 45 steps tapped; no error in the browser. Order too, which had no written tests |
| Build backend | tables, two areas and the join published; every screen with tests passes on the database as in memory; 20 minutes, USD 0.005 |
| A vague wish, "Make it nicer" | one question with four answers; "How it looks" gave rounder corners, pill buttons, more room and lighter cream, in the app's own colours (v8), USD 0.0014 |
| A new row, "Add a hot coffee called Cortado ... for 170 rupees" | in the demo data and the preview (v9) |
| "Use a side menu instead of the bar at the bottom" | published (v10), no question asked |

## Live build 1: what the workers needed (kept as the list of causes)

| Seen | Cause | State |
| --- | --- | --- |
| 7 of the art director's 16 calls refused | `look.set` told the shape of a value only by refusing | `70a2867` |
| Writers of tests read 20 files before the first line | their task lacked the demo rows, the call types and the test API | `e6ed49f` for screens; the rest `7eb1425` |
| Every first `check` failed on the same slips: titles without the book line, `server` never answered, words in the kit's code, `delay` as an object | prompt or check did not show the form | `4a1048d`, `1431ef5` |
| A worker that came back after `resume --move-over` began its reading again (USD 0.09 in 15 s on Spark) | the handover was dropped | `7856c7a` |
| One check of the kit: 83 to 107 s | 17 Jest files, each loading React Native again | `b62474a`: one file, 6 s |
| A batch in the gate: 43 to 176 s | the same work done twice, bundling after checking | `17fe5c8`, `25b73d5` |
| The kit's repair tried itself on the tests of every screen nobody had built: over 4 minutes, each failure twice | `try` of a worker without a screen ran all tests | `f8ce2dc` (now 7 s), `27b146b` |
| Three tests of the loading view failed on "not idle" though the screen was right | an app without a sign-in asks for its first list before the test can park that call | `f93fff5` |
| White error words on cream; two icons drawn as nothing | the template took the letters of a red surface; Lucide had renamed the icons | `1743bb6` |
| The kit was judged half hidden by an open dialog, and on its normal state only | the gallery | `ec15276`, `40bb0be` |
| Every screen asked for the words "Try again" and waited 40 s | the worked example uses words no book gives | `6490375` |
| `--move-over` said "nothing has changed" though the template was repaired | it looked at three files only | `58d9d7e` |
| Pickup: 33 of 34 tests passed, the last one was wrong (it found an equal order in the demo data), and the finished screen was thrown away for a placeholder | a test searched all rows; `cannot` with `--answers yes` took the placeholder | the test half `23f9bc9` (`world.added`); the conductor half in work |
| Order: six checks waited for a button that stands there only while the order is ready | no starting state had such an order, and the failure said only "Timeout" | `de2d24d` |
| Screens correct but plain beside the reference pictures | nothing in the look decided the top of a page or the bar | `5ec0e8d` (coloured top with pattern and drawing, floating bar) |
| "Cups" and "Ready in" were bare text fields, the cafés plain radio dots | the old check typed into a stepper, so the worker took it out | `8e1308d`, `fcb9171` |
| The build said "Nothing can go on by itself" while Order was being repaired | work sent in by code left the list of open work before the gate's answer was worked in | `6fa8ed1` |
| Order: 42 of 43, and the last could not pass | the check of the question "Cancel this order?" wanted it open without a touch | `12a2503` |
| Pickup: 7 of 34 failed at a grey button; the worker widened the range of the field to please them | the checks made by code typed "2" into "10 to 60, in steps of 5" | `2a98b34` |
| Clean run 1: the look refused three times | the gate laid two names of the same quiet letters on each other; `look.set` did not say so | `0547469` |
| Clean run 4: the favourites test wanted `value: true`, and the judge called it right (USD 0.05) | the line of a call read `-> favourite: ..`, and no example showed a good answer | `4091649` |
| Clean run 4: "6 orders, next number 215" was wrong a minute later | the demo worker adds rows while the tests of the calls are written | `4091649`: tests of calls get the rows of the book only |
| Live build 1: the last test of Pickup found an equal order of the demo data; the judge called it right, twice | the judge never saw what the test had received | `4091649` and the commit before it |
| Clean run 5: a right test of Order was called wrong, by three writers in turn | its line in the book carried "no server call" for one of two buttons | `9ce3f7c` |
| Clean run 5: then the build waited for a person | the tests without the one left out were asked for it again, and were looked up in the published app | `c67769a` |
| Clean run 5: Menu's list and its line of chips were failed | the checks took a name in a row for a button, and a chip one moves into view for cut off | `8259f85` |
| Clean run 5: the first preview was offered with two open faults | a check of code names a file and no screen, and a fault without a screen was nobody's to repair | `74f2af2` |
| Clean run 5: the tables waited for a person | Order had no written tests, and the backend's check counted that as "did not run" | `8e0af6c` |
| Clean run 5: the loading state was called blank | the bones come after 300 ms of a clock that stands still in a trial | `71fa9fc` |
| Clean run 5: Order was finished and blocked | with one refused test all its tests and starting states were thrown away, and no check can open a screen without those | `0e1e48a` |
| Clean run 5: the green top was gone from every main place | the contrast check measured the hidden copy of the title, the worker of Menu took the top off, the others copied Menu | `6ccfaa9` |
| Clean run 5: fourteen refused writes | `try` told a screen's worker to write starting states, which only a test writer may | `87e0b86` |
| Clean run 5: two right tests of Drink could not run | they typed "Large" into a group of chips, which has no field | `523c6fa` |
| Clean run 5: Orders and Favourites stood still for three minutes | the tests of Order, tried again, had become work of the phase before | `67e2a4d` |
| Clean run 5: three cafés in chips of three widths | options with a whole sentence below them were chips | `af624b9` |
| Menu waited two minutes in the gate | the tests of three other screens were tried on two empty apps one after the other, and again | `c70faa7` |
| Live build 1: four journeys written, passed and given up | `check` named a fault in the tests of a screen, which their writers may not change | `73a1d08` |
| Clean run 2: the drinks calls could not pass | a test without `await`; the judge was sent to another folder | `d2cf03c` |

## Blunders found on the path of a first build, and fixed

Found by a fresh helper reading the path and by simulated weak models; most important first. Unit tests near each change; seen in a real build only where it says so.

| Fault | Fixed in |
| --- | --- |
| A server killed in the Linux box left a data lock that looked alive, so the next one did not start | `bcd82c5` |
| A preview that failed again while going back left the record behind and stopped the gate for good | `7c59970` |
| One test writer out of tries stopped the whole build. Now the screen goes on and the report names it as not proven by tests | `aa93d31` |
| A reviewer without an answer, a first "cannot", a refused request (400), a limit reached with nothing written: each stopped or blocked the build | `aa93d31` |
| `--answers yes` gave up at the first repeated question | `aa93d31` |
| Work blocked by the machine was paid for twice, and its worker talked on | `025e44a` |
| Three replies without a tool anywhere in a conversation counted as stuck; now three in a row | `bb868ff` |
| The model that compares tests with the book had to answer with a bare "yes" | `da97031` |
| The start check's test picture (32 px) was read as white by Spark and **blocked a live start** (seen) | `da55feb` |
| The first screen of an app without a sign-in stayed on "Loading" for ever in its tests, whatever a worker wrote (seen in the practice build, before a live fixer was paid for it) | `24219d9` |
| `look` broke on a page with a list row, and showed every button without its words: the kit worker could not see its own work (**seen live**) | `b47f3bc` |
| In the Linux box a build's saved data was hidden, so "Build backend" stayed on the file | `f7aba61` |
