# Own review of the fourth version

2026-12-27. The owner asked for an honest, blunt read: what is wrong, what imagination is missing, what could be added. All ten pages of [the design](../design/README.md) were read in full for this. Nothing was run. Where a line is an estimate of mine, it says so.

## In short, as told to the owner in the chat

**Yes, there are real issues. The design is strong where it is easy to be strong and thin where the product is decided.** It is a careful machine for building many screens at once without breaking anything. But the product will be judged on whether the app looks premium on a phone, how fast a change lands, and whether the app is right.

**The biggest flaws**

- **It checks in a browser, and the owner judges on a phone.** The browser cannot show glass, gradients, the keyboard, native tabs or haptics. Those are the premium parts, and this Mac has no phone tools.
- **Beauty has almost no mechanism.** It rests on one art-direction conversation, one model-built kit, three examples and one yes.
- **A model builds the component kit for every app.** That is expert work done in one go, and every screen depends on it.
- **The truth is prose read by a model.** Most conditions in the book are sentences. If the test writer and the screen writer misread one the same way, it passes.
- **Changes are slow.** "Make this button bigger" takes minutes and about a dollar or two (an estimate). "Add a feature" is answered "not now".
- **Parallel work is aimed at the wrong bottleneck.** Parallel screens are about a third of a build. Slow rebuilds are the real limit, and the hardest machinery exists only to ration them.
- **It has not converged.** It is about 5,000 lines with patches on patches, and each attack round found about 15 breaking faults.

**What imagination would add**

- **A book that can be run:** agent 3 writes test lines as data, so code writes most tests.
- **A ready kit with a fresh skin per app:** behaviour is written once by hand, and each app gets its own look. The owner's idea of a prebuilt template points the same way.
- **A look tournament:** three or four looks built at once on one real screen, and the owner picks. That is where 10 to 15 workers pay off.
- **Two speeds for changes:** colours, fonts and words change in seconds, and only data and behaviour take the full check.
- **Warm rebuilds:** a bundler that stays running. If it is fast enough, much of the scheduling machinery can go. This needs measuring.
- **A scoreboard:** the same few books built by every harness version, so it is known whether a change helped.

**What to do:** no fifth version. Widen the hand test (ready kit against model-built kit, on a phone), run agents 1 to 3 live once and fix the book's format, then write one short build page for the first version.

The detail behind each point follows.

## Verdict

**The design is strong where it is easy to be strong, and thin where the product is decided.** It is a careful machine for building many screens at once without breaking anything. But the product is judged on three other things: does it look premium on a phone, how fast does a change land, and is the app right. On those three it is weak or unproven. **Do not write a fifth version. Fix a handful of things below, then test with a real run.**

What is solid and should stay: code decides what is done; workers write only their own folder; tests are written by someone who never sees the screen code; history is only added to; an honest report of what was not checked; recovery after a crash.

## Flaws, most important first

| # | Flaw | Where it shows | What it costs |
| --- | --- | --- | --- |
| 1 | **The effort is in the wrong place.** About two thirds of the pages are scheduling, leases, the gate, caches and recovery. The look, the kit and changes get a few pages | [chapter 4](../design/04-conductor-and-parallel-work.md) against [7.19 and 7.20](../design/07-verification-and-repair.md) | months go into machinery before one good screen exists |
| 2 | **It is checked in a browser and judged on a phone.** Every automatic check runs on the web version. The design itself lists what the browser cannot show: glass, gradients, maps, keyboard, native tabs, haptics, transitions. Those are the premium parts. This Mac has no phone tools, so the first builds would carry "never run on a phone" | [5.3 `look`](../design/05-workers-and-tools.md), [8.4](../design/08-user-experience-and-changes.md) | the phone app is found broken late; the web fallback is what gets polished |
| 3 | **Beauty has almost no mechanism.** One art director conversation, one kit conversation (30 components, then locked), three examples, one yes, and a reviewer answering nine yes-or-no questions on still pictures. The design says itself that code cannot catch a dull screen | [7.19](../design/07-verification-and-repair.md), [5.2](../design/05-workers-and-tools.md) | "premium" rests on one model conversation going well, once per app |
| 4 | **A model builds the kit for every app.** It must get right, in one go: accessibility, test IDs, web stand-ins, keyboard, safe areas, motion that reports when it ends. That is expert library work. Every screen then depends on it | [5.2 kit row](../design/05-workers-and-tools.md), [3.2](../design/03-runtime-server-backend.md) | the likeliest source of faults and of shared-fixer traffic |
| 5 | **The truth is prose read by a model.** In the sample, conditions are sentences, 46 of 88 buttons name no call, 24 of 99 rules have a formula, 10 of 133 placeholders have no data. So a test-writer model reads the book and a screen model reads the same book. If both misread it the same way, it passes. The book's format has no version, has never come out of a live run, and the two samples fail their own fingerprint | [2.2, 2.12](../design/02-book-app-model-generators.md), [7.23](../design/07-verification-and-repair.md) | "code decides" is weaker than it sounds; the reader is built on a format that will move |
| 6 | **Changes are slow, and changes are the product.** "Make this button bigger" runs: editor, maybe a question, test writer, a build of a copy, the gate alone, activate, verify. That is minutes and about a dollar or two (my estimate; the design's own example prices one change at USD 2). A user tuning a look makes dozens of these. And the commonest wish, "add a feature", is answered "not now" | [8.5](../design/08-user-experience-and-changes.md), [9.6](../design/09-walkthrough-and-failures.md) | the app feels slow next to tools that show a change in seconds |
| 7 | **Slow builds are taken as given, and a cathedral is built around them.** Every check of a running screen is a fresh web export. Trial slots, gate batches, splitting a failed batch and back-pressure all exist to ration that. The parallel screen phase is about a third of the build (90 of about 275 minutes in the walkthrough), so 10 to 15 workers change little | [7.14](../design/07-verification-and-repair.md), [4.7](../design/04-conductor-and-parallel-work.md), [9.2](../design/09-walkthrough-and-failures.md) | the hardest code in the harness may be solving the wrong problem |
| 8 | **Every screen test stands on two unproven things:** a held clock and an "app is idle" signal that must see all motion. The libraries (Reanimated, sheets, lists, the base components) have timers and motion of their own that do not report to our runtime. The design lists this as not checked | [3.2 idle](../design/03-runtime-server-backend.md), [3.12](../design/03-runtime-server-backend.md) | unsteady tests, which the design treats as harness faults |
| 9 | **The runtime is the biggest piece and the least pinned down.** About 25 names with fine rules (send once, lost answers, kept values, guards, links). It was shaped by one complete stand-in book about one kind of app. There is no list of the template's files | [3.2 to 3.5](../design/03-runtime-server-backend.md) | it may not fit a shop, a feed, a map or a chat app, which the owner's "nothing hard-coded" rule requires |
| 10 | **It has not converged.** About 5,000 lines, 13 roles, 18 tools, 12 queues, some 60 settings. Sections 15 to 19 of the rules page are patches that override older sentences. Each attack round found about 15 faults that break it. Small contradictions remain (below) | [00](../design/00-decisions.md) | an AI told to "build this" will hit them; more paper will not find the rest |
| 11 | **A middle model, tests it cannot see, three tries.** My estimate, not a measurement: on form-heavy screens several of 20 end as placeholders on a first real run, which stops the phase at the proposed limit of 3 | [4.18](../design/04-conductor-and-parallel-work.md) | only the hand test can say |
| 12 | **Model-written code runs as the owner.** Fixers have a shell; there is no sandbox; the key file is readable; the network is open. The book also carries text that came from web research | [5.6](../design/05-workers-and-tools.md) | fine for one person; a stop sign before any customer |

## What imagination would add

| Idea | What it changes | Which flaw |
| --- | --- | --- |
| **A book that can be run.** Agent 3 writes each test line as data (starting rows, the press, the expected call and text) and each condition in a small fixed form. Code then writes most tests | takes the test-writer model out of the chain of trust; do it now, while the format is still free | 5 |
| **A ready kit, a fresh skin.** Component behaviour (touch, accessibility, test IDs, keyboard, web stand-ins, motion reporting) is written once by hand and tested on phones. Each app gets its own tokens, shapes, variants and two or three signature pieces. Add ready screen patterns (list, detail, form, feed, start) that models fill | the AI writes less; the riskiest step shrinks; the web and phone difference is solved once | 3, 4, 9 |
| **A look tournament.** Three or four art directions at once, each shown on the same example screen. The user picks from real screens within minutes | spends parallel workers where they buy quality and choice | 3 |
| **Two speeds for changes.** Colours, corners, fonts and words are already data: change them in the running preview at once, check in the background, take back if a check fails. One-screen edits show as a draft marked unchecked. Only data and behaviour take the full gate. Add a panel of sliders that needs no model | seconds instead of minutes for most wishes | 6 |
| **The phone inside the loop from day one.** Install the phone tools; make "no way to run on a phone" stop the kit and example phase instead of warning | the premium parts are seen before 20 screens are built on them | 2 |
| **Warm builds.** A bundler that stays running and rebuilds only what changed, with a stamp in the bundle that each test checks, so an old bundle cannot pass. Measure it against the fresh export (to be measured; my expectation is seconds against minutes) | if it holds, batches, splitting and most back-pressure can go | 7 |
| **Prove screens are independent.** The old finding "screens by different hands did not fit" came before typed routes, the app model and the kit existed. Test all screens of a group at once | if it holds, 20 screens can really be 15 at once | 7 |
| **A scoreboard and a memory.** A few fixed books built by every harness version: pass share, placeholders, cost, time, the owner's look score. Faults that keep coming back become a house rule, a kit fix or a skill line | harness changes stop being guesses; builds stop starting from zero | 10, 11 |
| **Additions to an approved book.** The format is already sketched in [2.13](../design/02-book-app-model-generators.md); agent 3 must learn to write one | "add a feature" gets a path | 6 |
| **Pick the model by the screen.** Code already counts parts, buttons and failures. Give the hardest screens the strong model first, instead of after two failed tries | fewer wasted tries | 11 |

## What to do, in order

1. **No fifth version.** The paper has stopped paying.
2. **The hand test, widened a little:** three screens on a ready kit and on a model-built kit; one conversation per screen and one for all three; looked at on a phone.
3. **One live run of agents 1 to 3,** then fix the book's format together with what the harness needs (the first idea above).
4. **A short build page for the first version,** ten pages or so, that an AI can follow without the other 5,000 lines. Everything else stays as reference.

## Small contradictions still in the text

- [4.3](../design/04-conductor-and-parallel-work.md) lets a `blocked` task go back to work; 4.10 lists `blocked` among the final states.
- [3.1](../design/03-runtime-server-backend.md) calls react-native-reusables a gap filler; the [rules page](../design/00-decisions.md) makes it only a fallback.
- [5.3](../design/05-workers-and-tools.md) gives `done` 900 seconds for `check`, which itself has 180.
- [4.12](../design/04-conductor-and-parallel-work.md) step 9 runs the start test "on the running preview" and "on a copy of the saved data"; it does not say whether that is a second server.
