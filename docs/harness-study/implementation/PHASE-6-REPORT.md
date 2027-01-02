# Phase 6 report: the first real app, on Meta's models

**Does app generation work? Yes, up to a tapped and working app of 6 screens; the last stretch of an untouched run was not seen.**

- **Seen:** clean run 6, a fresh build from a green commit that nobody touched, made all 6 screens with Meta's models in 33 minutes for USD 0.63, no placeholder. By 57 minutes and USD 1.03 it had also repaired its look and written its four journeys. In a browser all 25 screens and states are right in light and dark, and all 8 journeys work.
- **Not seen in that run:** the first preview, the backend and the changes by chat. I stopped it there because the money was used up. The run before it (clean run 5) did reach the preview, the real database and the second preview, but I had stopped it three times and repaired the harness in between.
- **The limit of USD 10 was passed by 0.16** (see Money). Nothing paid has run since 03:02 UTC, and nothing will without your word.

Pictures: [light](shots/phase6/clean-run-six-screens-light.jpg), [dark](shots/phase6/clean-run-six-screens-dark.jpg), [empty, failed, sold out, closed, cancelled](shots/phase6/clean-run-states-light.jpg).

The brief: [PHASE-6.md](PHASE-6.md). The owner's start message wins where it differs. Times are UTC, 2027-01-01/02.

## Your morning

On your Mac, with `META_API_KEY=...` in the `.env` at the top of the repository. Once:

```bash
git checkout main && git pull
```

```bash
cd harness && pnpm install && (cd template && pnpm install) && pnpm exec playwright install chromium
```

**1. The ready app**, a coffee shop's pre-orders with 6 screens. From `harness/`. About USD 1.30; about 35 minutes to all screens and an hour to the preview on this cloud machine, your Mac was not measured.

```bash
LLM_MODE=live node src/cli/main.ts build ../docs/spec-agent/outputs/stand-in-2027-01-02/coffee-preorder/book --country IN --currency INR --allow-unverified-hash --max-usd 2.50 --answers yes
```

Open the address it prints after `Page:`. The page shows every step, and the app in a phone frame as soon as there is one.
Without `--answers yes` it asks you twice: a look at the first three screens, and "Is it right?" at the end, where yes builds the
server and the database. Ctrl+C once pauses, and this goes on:

```bash
LLM_MODE=live node src/cli/main.ts resume kadak-coffee --allow-unverified-hash
```

Then say a change in the page, or here (a look or a new row cost well under a cent; a new field had cost 4 cents when I stopped it, so it has **not** been seen finished):

```bash
LLM_MODE=live node src/cli/main.ts wish kadak-coffee "make the buttons round"
```

**2. Your own idea:** [the runbook](../../runbooks/make-an-app.md), "From an idea to a book". The questions and the Brief cost about
USD 0.10, the plan about 0.45 for six screens, then the build as above with the folder the website shows. The website itself has
only been walked in practice mode; the agents behind it ran live by terminal. An app **with a sign-in** is the weak spot:
the laundry app stopped there, the cause is fixed (`78ef989`), and no live build has shown it since.

**The limits:** `--max-usd` is for one build. Over all builds of a machine at most USD 5 go to Meta (`budget.vendor_total` in
`harness/config/settings.yaml`); when that is reached it says so and where to raise it.

## What needs your word

About USD 1.50 more of Meta would show what is missing, in this order. From `harness/`, on the cloud machine while it lives:

| What | Command | About |
| --- | --- | --- |
| Clean run 6 to its end: one journey repaired, both previews, database | `LLM_MODE=live node src/cli/main.ts resume kadak-coffee --allow-unverified-hash` | 0.20 |
| Three changes and a restore on it: a text, a colour, a new field | `wish` and `restore`, as above | 0.15 |
| The laundry app, the first with sign-in and the first from an idea | `resume laundry-plan --move-over` | 0.60 to 1.00 |

If the machine is gone by then, a fresh build of the coffee app on your Mac (command 1) shows the same for about 1.30.

## Money

| Part | Planned | Spent |
| --- | --- | --- |
| First calls and tests of the models | 1.30 | 0.26 |
| Build and fix: live build 1, clean runs 1 to 5, wishes | 3.50 | 4.50 |
| Clean final run (6) | 2.50 | 1.01 |
| Idea to app: agents 1, 3 and 4 0.54, the laundry build 0.96 | 1.50 | 1.49 |
| **This session** | | **7.27** |
| The second session ("Agent 5 harness phase 5"), which built the gym book on Meta at the same time | | **2.89** |
| **Together** | **10.00** | **10.16** |

**Two mistakes of mine about money.** I counted the other session as part of the same 10 from 22:06 on, as I told you then, but let
both of my builds run on until it reported its sum; so the total is 0.16 over. And clean run 6 was started with less than the 2.50
you asked for, if the other session is counted. The other session has stopped too: it also saw Meta build a whole book there,
8 of 8 screens of the gym app, no placeholder, USD 2.33, stopped in the phase of the whole app.

## Time and cost per screen (clean run 6)

33 minutes for 6 screens is 5.5 minutes a screen, all shared work included: look and rules 2, parts and calls 11, three example
screens 12, the other three side by side 7. The writing of one screen with its tests and repairs:

| Screen | Worker minutes | Turns | USD |
| --- | --- | --- | --- |
| Menu | 1.7 | 47 | 0.017 |
| Drink | 1.5 | 34 | 0.015 |
| Pickup (the form) | 3.5 | 73 | 0.033 |
| Order | 2.1 | 36 | 0.020 |
| Orders | 0.7 | 17 | 0.007 |
| Favourites | 0.7 | 16 | 0.007 |

The screens cost 10 cents together. USD 0.86 of the 1.03 went to the strong model: the reviewer 0.39, the parts 0.33, the look 0.06,
a third try 0.07. Nine tenths of what both models read came from the cache.

## Every item

"Seen" means with a real model or in a browser. "Practice" means with the scripted model, which costs nothing and proves the machinery only.

| | Item | State |
| --- | --- | --- |
| 1 | Box on Linux | **Done**: bubblewrap; tests show that network, secrets and other folders are closed |
| 2 | Proxy by itself | **Done**, seen |
| 3 | Long builds in the background | **Done**, seen |
| 4 | Meta is the default | **Done**: every run since clean run 1 used the shipped settings (only the machine's total was raised) |
| 5 | Tools, pictures, effort, cache, errors, fallback | **Done**, measured below; an empty account (402) was only tested offline |
| 6 | Every worker tool used by Meta | **Done**, seen |
| 7 | Each job on the cheap model | **Mostly**: all but the reviewer, which was only run on the strong one; table below |
| 8 | Example screens and third tries cheaper | **Done**: three example screens USD 0.02 (clean run 6), third tries 0.07 |
| 9 | Workers stop exploring | **Done**: they open with the files they need; old tool results leave; 2 failed `done` in the whole clean run |
| 10 | Side by side | **Done**, seen: three screens, tests and journeys at once; not tried with more than 8 screens live |
| 11 | No double work, steps log their time | **Done**; slowest left: the very first web bundle, 48 to 80 s |
| 12 | A fresh helper walks the first build | **Done**: list below |
| 13 | Stop, pause, resume | **Done**, seen many times; a stopped task frees its files. Found last, on the real app: a **change** under way died at every restart; fixed (`2c81087`, `d1bb705`) and seen to go on |
| 14 | Errors in plain words | **Done**, as far as seen: the last one, a stop that repeated the worker's own "it is done" as its reason, is fixed (`728d2dd`), tested offline |
| 15 | Premium look | **Partly**: one clear own look, a drawn top, icons and states in light and dark. Still plain on the pages without a top, and without real photos |
| 16 | Prompts for a small model | **Done** |
| 17 | Proof book | **Done**: coffee pre-order, `check` says Ready, practice build 6 of 6 |
| 18 | Build it live and repair the harness | **Done** |
| 19 | Clean run | **Partly**: 6 of 6, no placeholder, untouched; not run to its end (money) |
| 20 | On that app | **Partly**: walk done, eval and pictures done. On clean run 5 instead: database, second preview, restart with the order still there, back to an older version (v9), three other wishes. **Not seen: a text, a colour and a new field by chat** |
| G | Seen with a real model | new demo rows in the preview; a vague wish with one question; the side menu |
| G | Practice only | sign-in by code; a big feature with its short plan; switching a layout; the keyboard check; a library by settings (added live, no worker used it); a plug-in tool (its own tests only); an element to its file and line |
| 21 | Idea to book to app | **Partly**: Compass, Spec and Verify live, the book is Ready; the build stopped in the shared parts (money) |
| 22 | The runbook | **Done**, walked by a fresh helper in a new clone |
| I | After A to H | the website shows folder and command: **done**; `dev_db.py` never starts Docker: **done**; the coffee book in practice to its very end (both previews, database), 21 minutes, no placeholder, no failed gate: **seen**; the golden plant shop (10 screens, sign-in, two roles) in practice from zero to its database without a stop, 43 minutes (first preview after 24), 10 of 10, no fault, no repair: **seen**, after the repair of the check that ran twice (below); the 20-screen book (Box by Box) in practice from zero to its database without a stop, 20 of 20, no fault, no repair, first preview after 48 minutes, 110 in all: **seen**; 40 screens: **running since 11:14**; the 20 screens walked by hand in a browser: **not done** |

## What is broken or weak today

- An app with a sign-in: two faults of ours were found in the laundry build and fixed, tried on the code the models had written (4, then 44 of its 123 server tests pass; the rest are calls nobody had finished), not in a new live build.
- A new field by chat was held twice, by two faults of ours, both fixed (`e655145` and before it; `2c81087`). Not seen finished since.
- After a `git pull` that changes the builder, an app must be moved over (`resume <app> --move-over`) before it takes a wish or goes back a version. It says so.
- `status` from a second terminal shows the money as "of USD 60.00", the limit of a whole build. The page shows your `--max-usd`.
- Small things in the pictures: "Sold out" can wrap, a drink that is not found offers "Try again", the order's facts stand without a card, the groups on the pickup page stand too close and the line between the order's steps was typed as dashes (a check and the prompt now stop both, `4976821`; not seen in a new build).

## Pick up here

- Machine: cloud, `mem-gen2`. Setup: `uv sync --all-packages`, `bash scripts/cloud-setup.sh`, `apt-get install bubblewrap`.
- The builds lie in the session's scratch folder and go with the machine: `clean6` (clean run 6, paused), `clean5` (finished app), `laundry`.
- Clean run 6 has one open fault, and it is a wrong test: it looked for a name of a row no sheet has. `check` now names that (`28f53e7`).

### Every live command (this session)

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
| 2027-01-02 02:15 to 02:43 | clean run 5 ends with its second preview; then wishes on it: a vague one, a new row, the side menu, and a new field that was not finished | 0.1238 | 5.2974 |
| 2027-01-02 02:04 to 03:01 | **clean run 6** from `8e0af6c`, default settings, nobody touches it: 6 of 6 screens after 33 minutes; **stopped by me for the money limit** in phase 5 | 1.0112 | 6.3086 |
| 2027-01-02 02:28 to 03:01 | **the laundry app**, from the book agents 1, 3 and 4 wrote: look, rules, kit and tests published, the calls of five areas written and none published; stopped by me for the money limit | 0.9567 | 7.2653 |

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
| Pickup: 33 of 34 tests passed, the last one was wrong (it found an equal order in the demo data), and the finished screen was thrown away for a placeholder | a test searched all rows; `cannot` with `--answers yes` took the placeholder | the test half `23f9bc9` (`world.added`), the conductor half `c8d0e5c` |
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

## Found in the last hours without a paid call, on the finished app

| Fault | Fixed in |
| --- | --- |
| A change under way died when the build was paused and resumed: its working copy was thrown away, and the build stood there as "running" | `2c81087` |
| A given-up change kept its files, so the next change waited for ever | `d1bb705` |
| Going back to an older version was refused over a style rule younger than that version | `f2b0df2` |
| Without `LLM_MODE=live` the practice model would have written made-up work into a paid app | `a570a85` |
| The journey test that held clean run 6 open looked for a name no sheet has; `check` did not see it | `28f53e7` |
| Server tests compared a row with an ID, a count was typed as an ID, and helpers were not awaited (laundry app) | `1840c21` |
| Finished work that a check held up asked its question with the worker's own "it is done" text as the reason | `728d2dd` |
| `look` called a list that scrolls on under the bottom bar an overlap, about 40 times in two builds, and workers spent turns on it | `b11a8cc` |
| Website: after a reload "Build my app" did nothing | `d1bb705` |
| Ctrl+C during the whole-app check or at the gate took 293 and 360 seconds: it waited for free tests that are made again anyway. Now 4 seconds; paid work is still finished first | `d546775` |
| A screen let in with a known open test kept the database out for ever, when another test on the same book line had passed (plant shop, practice) | `3219c4f` |
| A journey that failed from phase 5 on was named only in one message: "Build finished" spoke of two screens and not of it. Now every summary names it | `876a273` |
| The same journey fault, a fault of one screen, kept the app off the database although the database was right (D-548) | `f13f522` |
| The check of a staff call told its writer to look for "the caller's own row", where the book says "any open order": obeyed, the staff could pack nothing (golden plant shop, read, not seen live) | `efbd776` |
| An app server killed and started again at once could say its data folder is in use (GitHub's checks found it) | `06b3955` |
| **The worst one**: the whole-app check could start twice, in one data folder; each wiped the other's files, and four healthy screens were repaired 26 times in 100 minutes until the time was up (plant shop, practice). A live build would have paid for every round up to its `--max-usd`. The paid builds were looked at: none had it | `6eb89f2` |
| A test run was cut off after 25 minutes whatever the size of the app. 20 screens need 10 minutes on 4 cores; 40 on a slower machine would have been cut off as "did not run" and started again three times | `e3bc13a` |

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
