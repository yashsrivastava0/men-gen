# What was wrong with the first design

Checked 2026-12-26 against your two sample build books, and by three reviewers with fresh heads: one on how models behave, one on the machinery, one who walked the complete 20-screen book through the design. **Nothing was run.** The fixes are now in [architecture.md](architecture.md) and [pipeline.md](pipeline.md).

**The short version:** the first design would have given an app that builds and clicks. It could not tell whether the app does what your book says.

## It could not tell whether the app works

| # | Flaw | What would have happened | Fix |
| --- | --- | --- | --- |
| 1 | The book's 652 tests in words were never used. "Done" meant: opens, and buttons do something | a Save button that sends the wrong thing passes | a separate model turns the tests into runnable ones; they decide "done" |
| 2 | No way to put the app into a state: a screen's modes, a given error, a link from outside, a lost answer | most states are never seen by anyone | named starting states and switches |
| 3 | No clock. One test splits 18:00:29 from 18:00:30; demo dates run from 2026 to 2029 | time features never appear; the demo looks broken | one clock that can be set |
| 4 | The writer of a call wrote its own tests, and checks could be dodged | wrong behaviour with green checks | another writer for tests; dodges are errors |

## Parts that nobody was going to build

| # | Flaw | What would have happened | Fix |
| --- | --- | --- | --- |
| 5 | The foundation the book expects (how calls answer, shared state, refresh, links, back, offline) had no owner | each screen worker invents its own | **a runtime written once,** part of the template |
| 6 | Nothing could arrive from outside: codes, links, 15 messages | you could not sign in to your own preview | a demo panel and a scheduler |
| 7 | The demo lived inside each app | two people never see each other's changes | one server program beside the preview |
| 8 | What a server call does would be written twice | the backend differs from what you approved | written once, run in both places |

## Broken things would have reached you

| # | Flaw | What would have happened | Fix |
| --- | --- | --- | --- |
| 9 | Code went live before anyone ran it | a white preview, and other screens failing with it | each screen is built and tried in its own copy first |
| 10 | Publishing was not all-or-nothing | a failed build stays behind; deleted files come back | reset, apply, build, then commit |
| 11 | Generated files could not change during a build | no new field, text, colour or navigation style | change the app model and generate again, as one step |
| 12 | Saved data outlives code, and checks started empty | a change crashes your preview; undo cannot restore data | data carries a version and is copied with each version |
| 13 | A shared change could break finished screens unnoticed | found at the very end | rule tests and a recheck of every screen that uses it |
| 14 | Phone-only errors appeared after the last screen | many screens to repair at once | build the phone bundles after each journey |
| 15 | The styling library looks for class names only from where its main file sits | screens without styling that pass ([its docs](https://docs.uniwind.dev/quickstart)) | the file sits at the root |

## The models were set up to fail

| # | Flaw | What would have happened | Fix |
| --- | --- | --- | --- |
| 16 | Model-written shared code outranked your book | a misread rule becomes "what you approved" | the book wins unless **you** asked for a change |
| 17 | Screen builders never saw the approved examples, the kit's real signatures or the library APIs | every journey looks different; invented code | all three are in what every worker reads |
| 18 | One worker got the whole foundation; the book's own plan counts about 250,000 tokens of reading for it | it forgets, and everything waits for it | split into several workers |
| 19 | The try counter was too coarse | three different type errors count as one fault; good screens become placeholders | finer counting; a try is a failed finish |
| 20 | The screen model wrote its first screen with five copies running | a weak model fills the build with placeholders | one hard screen alone first |
| 21 | A model judging pictures could block a screen | good screens rejected | its verdict is advice; code measures the hard facts |
| 22 | A cap on what a worker reads per screen was too low | lines of behaviour cut off | no fixed cap; a big screen may take two passes |

## What paper cannot settle

| Open | Only this answers it |
| --- | --- |
| Can a middle-priced model pass the book's tests often enough? | the hand test (experiment 0.5) |
| Are tests written by a model right often enough? A wrong one blocks a good screen | the same test: count wrong tests |
| How long a trial build takes, and how much memory it needs | experiment 1 |
| Whether it looks premium | your eye, the look test |
| HeroUI Native on the web | experiment 2 |

**The price of the fixes:** the harness got bigger. The new weight is mostly ordinary code (the runtime, trial builds), which can be tested without a model.
