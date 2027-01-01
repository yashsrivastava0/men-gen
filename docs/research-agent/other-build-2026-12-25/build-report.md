# Build report: agent 2, Market Research (prompt 15, 2026-12-24 and 2026-12-25)

What was built, what was measured, and what is weak. This report is about the build of agent 2 that is not in use ([why it is here](README.md)). How it works: `docs/frontend-engine/AGENT-2-DESIGN.md` at commit `0aed77c7`. The books and their numbers are in git history: [which files and where](README.md).

**STAND-IN** means: in books A and B the model was played by coding-assistant subagents that saw only the request in front of them. Searches, pages, pictures, checks and printing were real. A is the whole small laundry-room app, B is nine numbers of a choir app in Greek, C is a medium trekking app (searches only).

## The proofs of section 12

| # | Proof | Result | Reached |
| --- | --- | --- | --- |
| 1 | The agent's own code searched with Keenable | Search-only runs: A 120 searches and 183 pages, B 160 and 172, C 300 and 381; 32, 36 and 63 pictures saved. Whole books: A 137 searches, 105 pages, 24 pictures looked at; B 116, 98, 58 | yes |
| 2 | Books A and B from start to end without a repair by hand | Both complete; no line changed by hand | yes |
| 3 | Every feature, path and screen of A has a sheet | 36 of 36, none "not found" | yes |
| 4 | Main screens with layouts of two apps; at least half of all Seen | A 5 of 7 main screens, B 3 of 4. The other three (House, Flat code, and the choir's list of its groups) have a record under "not found" with the searches that were made. Seen: A 65%, B 98% | yes |
| 5 | 60% of 50 random finds are useful | **34% useful**, 58% weak, 8% noise (the old agent: 19%, 30%, 51%) | **no** |
| 6 | Every quote on its stored page; 20 links open | 460 of 460 and 471 of 471. 18 of 20 links open: one page is gone, one refuses this machine | yes, two links not |
| 7 | At most half as many answerable builder questions after the second pass; nothing invented | **A 33 to 21, B 20 to 17.** Of the first questions only 4 of 33 and 5 of 20 are still open; the rest are new, finer ones. Invented: nothing found by code | **no** |
| 8 | Agent 5 makes up clearly less with the book | Four screens: 50 things without it. With it 32 of them were answered, 13 helped, 5 open. It then found 23 new, finer points, and the book has a proposal for 16 | yes |
| 9 | A planted refused feature, instruction and wrong quote appear nowhere | Offline tests with a made-up web, one for each trap | yes |
| 10 | Pages against section 6.2; under 2% repeated sentences | A 329 pages, B 220 for nine numbers: far above "from about 50" and "from about 110". Repeated 1.6% and 0.5% | yes, but long |
| 11 | `why` for five lines; a stopped run repeats no search | Five of five. 137 different searches of 137, 116 of 116 | yes |
| 12 | Two countries: different searches only where the place matters | Test on one package with two countries. No app type or country in code, prompts or data (test) | yes |
| 13 | Old exports and old files still work, old hashes unchanged | Tests of the older engine and of the reader pass | yes |
| 14 | Offline tests and checks | see "Checks" below | yes |

Row 5 was judged by a fresh reader before the rule "what everybody knows is no find" was built (it was built because of this result). The same 50 were not judged again. Reading them, at most six fall under the new rule, which would make it about 39%. That is an estimate and still far from 60%: half of the weak facts come from the apps themselves, are true, and only confirm what the package says already.

Row 7: each count comes from a new reader who never saw the first list. Two earlier readers of the same book counted 30 (A) and 13 (B). The count says more about how finely a reader asks than about the second pass.

## One judge call for each whole book

| | True to the sources | Right sources | Complete | Deep | Useful to the developer |
| --- | --- | --- | --- | --- | --- |
| A | 0.72 | 0.76 | 0.72 | 0.88 | 0.68 |
| B | 0.70 | 0.80 | 0.40, fail | 0.85 | 0.65 |

A book is cut at 400,000 characters for this call, so the judge of A saw two of the twelve screens and no quotes. B failed on completeness because it is a book for nine numbers and did not say so; it says so now. Both found the must-have table at odds with later facts, and open questions about words that had changed; both faults are corrected, after the judging.

## What was wrong and is corrected

A fresh reader looked for bugs in the code and found 14, all corrected with a test. The worst: a run used only about two thirds of its budget; after a stop, paid answers were thrown away; and when a whole kind of call failed the book still said "complete".

## The live run

One run with Gemini for five numbers of the laundry app (F01, F02, P02, S02, S03), limit USD 1.50, started four times in the same folder. **It got half way.** Steps 1 to 6 (apps, searches, reading, pictures, checking) ran with a real model. **No sheet has been written by a real model.** The key belongs to the free tier:

* the larger model allows 20 calls a day there, and not one of its calls was answered;
* the owner then chose the small model for the sheets too (D-307). It allows 500 calls a day, and they were used up seconds after the start at 09:35 UTC. This run had sent at most 210 requests that day, refused ones included. What used the others cannot be seen from here; the limit belongs to the Google project of the key, not to this program. It opens again at 08:00 UTC.

The book is saved as "partial"; its sheets were put together by plain code from the facts.

| | Live, small model | STAND-IN, book A |
| --- | --- | --- |
| Spent | USD 0.225, the ledger and the book agree | nothing |
| Facts kept / dropped | 30 / 8 from 57 pages, 15 of which the model no longer read | 460 / 125 from 105 pages |
| The four pages both runs read: facts read / kept | 13 / 5 | 87 / 49 |
| Useful / weak / noise | 8 / 18 / 4 of 30: **27% useful** | 34% useful (17 of 50, both books) |
| Quotes on their page | 30 of 30 | 460 of 460 |
| Layouts from pictures: parts each, with a size in per cent, colours with a code | 7.8, 83%, none | 6.5, 85%, 83% |

(The first version of this page gave "13 against 75" as facts from the four shared pages. That was the number of facts read, before the checks, and 75 was counted wrongly.)

The comparison is not quite fair: the live run asked for five numbers, A for all 36. Still, it says that **book A shows more than the small model delivers.** It reads less from a page. Its descriptions of pictures are nearly as good, without colour codes.

What the live run found in our own work, all corrected with a test: a limit per minute counted as an outage and stopped the run; the small model dropped good facts as "wrong question"; one lost search of 57 called the book partial; two true quotes were stored with marks of the page in them (all `bbf92b83`); a run that stopped early did not keep the notes of its last steps, so `why` and the measuring lost their pages.

**The corrected check of facts has now met the real model:** six facts it had dropped are back, one of them useful, five weak. But it dropped none of the 26 facts it was shown, and two of those are noise. With this model it no longer throws good facts away, and it does not sort out bad ones either. One fact says more than its quote (K020: a guide's advice became "laundry apps allow"); no check sees that.

**To finish it:** the same command in the same folder, on a day when the 500 calls are free, or with a key with billing. With `gemini-3.8-flash` for the sheets a whole small book costs at most about USD 8, an estimate from the lengths of the STAND-IN texts, four fifths of it for writing the sheets. The command is in the runbook.

## Weak, or not proven

* **No sheet has been written by a real model yet.** Everything about the depth of the sheets rests on STAND-IN.
* **Length and repetition of thought.** 329 pages for a small app. Hardly a sentence is repeated, but sheets that touch each other tell the same moment in different words, and sometimes differently. Code looks for this (122 places in A) and repairs once; the readers still found about ten.
* **The mass of weak facts.** Most facts are true and only confirm what the package says.
* **Few reviews of the right apps.** The laundry apps have almost none; most complaints in A come from a sports-court app.
* **Little about React Native and Expo by name.** The book gives sizes, states and words; which component to use is mostly open.
* **Spec cannot take a book through its service yet.** The order says to do nothing else in Spec.
* **`live_runs.py` and `live_bakeoff.py`** (tools of the older engine) know only the two older search services.
* **Words that say an answer depends on the place are English**, and so are the names of the basic layouts.
* **Large apps** get the limits of a medium one.
* **Two sources that contradict each other and have no date** both stay; nothing decides between them.
* Pictures of one large help service are closed to robots and are left out.

## Checks

On this machine, on 2026-12-25:

| Check | Result |
| --- | --- |
| Whole offline suite, in six parts | 14,317 passed, 8 skipped, 46 expected failures, 2 failed |
| The two that failed | `test_shapes` of the book, because the example book lacked two new fields: completed, passes. `test_a_run_plays_the_documented_event_sequence` of the website: its stand-in server says "finished" before it writes its last event. It passes alone, and this work did not touch it |
| Again after the last changes | 1,267 tests of the book, the gateway, the reader, the measuring tools and the console: all passed |
| Integration with PostgreSQL (research, gateway, integration, security) | 57 passed |
| `ruff check`, `ruff format --check` | clean |
| pyright on the 203 changed files | 3 errors in a test of Spec, there before this work |
| Import layers | 11 kept, 0 broken |
| `docs_check.py` | 0 problems |
