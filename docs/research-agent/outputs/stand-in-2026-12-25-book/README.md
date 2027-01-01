# The first research books, 2026-12-25 (STAND-IN)

What the Market Research agent (agent 2) wrote in the three runs that [prompt 15](../../../build-prompts/15-market-research-agent-prompt.md) asked for. How the agent works: [design page](../../../frontend-engine/AGENT-2-DESIGN.md).

**STAND-IN:** there was no key for an AI model. Every search, page and picture is real (Keenable and Apple's store search); the answers of the model were written by subagents that saw only the request. No book was repaired by hand. The books show that the agent works and what it asks for. They do not show how well a cheap model writes.

| Folder | Package | What it holds |
| --- | --- | --- |
| `small-laundry-room` | `docs/compass/outputs/stand-in-package-small-laundry-room.json` | Run A: the whole small app, 44 orders. Status: complete |
| `medium-food-rescue-slice` | `evals/research_book/inputs/mock-package-medium-food-rescue.json` | Run B: a slice of a medium app in Greek and English (3 features, 2 paths, 4 screens, look). Status: partial, because its search limit was set lower on purpose and 6 questions were not searched for. Numbers only since 2027-01-01, because nothing used the book; it is in git history, last in commit `a10cbafb` |
| `medium-trek-partners-search-only` | `docs/compass/outputs/stand-in-package-medium-trek-partners.json` | Run C: only searching and reading, no model at all. Numbers only |

Each book is `research_book.json` (what other agents read) and `research_book.md` (printed from it by code); `numbers.json` holds the measures of `evals/research_book`. Page texts and pictures are not kept in git.

| Measure | Goal | A | B (slice) | C |
| --- | --- | --- | --- | --- |
| Searches (web + store) | A 120 + 20, B 300 + 20 | 140 + 18 | 140 + 23 (limit set to 120 + 20) | 248 + 25 |
| Pages read, pictures looked at | 200 / 480 pages, 40 / 90 pictures | 80 (limit set to 80), 40 | 130 (limit set to 130), 40 | 304, 38 |
| Model calls answered from files | A near 150 | 241 | 170 | 0 |
| Orders with a sheet or a named "not found" | all | 44 of 44 | 10 of 10 | |
| Finds kept / dropped by the checks | | 309 / 143 | 432 / 136 | |
| Quotes that do not stand on their stored page | 0 | 0 of 310 | 0 of 432 | |
| Layout references, all from pictures | half | 27, 100% | 19, 100% | |
| Main screens with references from two apps | all, or say why | 3 of 6, 3 say why | 1 of 2, 1 says why | |
| Random finds judged useful by an outsider | 60% (old agent 19%) | 33 of 50, 66% | not judged | |
| "Found" lines that say what their source says | | 58 of 60 | not judged | |
| Questions of the developer the web can answer, before and after the gap round | half | 10, then 2 | 6, then 4 | |
| All questions of the developer, before and after | | 140, then 68, each with a safe answer | 51, then 44, each with a safe answer | |
| Repeated sentences, everything counted | under 2% | 4.1% | 3.7% | |
| Repeated sentences without what the app itself says | under 2% | 1.1% | 1.6% | |
| Length, pages of 3,000 characters | from 50 / 110, open upwards | 452 | 246 | |
| Links that opened, of 20 random ones | | 17 (2 refuse programs, 1 gone) | 15 (3 refuse programs, 1 was busy, 1 gone) | |
| Cost of the search services | | USD 0.00 | USD 0.00 | USD 0.00 |

Known weak points of these two books. The agent was changed for each of them; the books were not:

- Content and build hints were written before the final screens and contradict them in a few places. Where they differ, the sheet of the screen counts.
- The sheets of A and B were written with a shorter list of house rules than the agent has now.
- 11 of the 101 sources of B and 1 of the 61 of A no longer open; the list of pages says which. The agent now leaves such pages out when it reads.

## A small round with the last prompts

Three screens of run A (S02, S03, S06), the content and the hints were written once more with the final prompts, by writers who had not seen book A. It is a check of the prompts, not a third book, and is not kept here.

| Measure | Book A | Last prompts |
| --- | --- | --- |
| Places where content or hints contradict these three screens (an outsider counted) | 16, of them 5 big | 5, of them 2 big |
| Questions the developer still asks about the three screens (a different reader each time) | 4 | 10, 7 of them two places that differ |

The first line is what the change was made for. The second is no gain: sheets that are written side by side still name one moment in two ways, and this reader was stricter. Each question stands in the sheet with a safe answer.
