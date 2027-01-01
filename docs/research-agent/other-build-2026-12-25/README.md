# The other build of agent 2: its report (2026-12-25)

**This is not the agent 2 in use.** Two cloud sessions built the Market Research agent from the same prompt. The one in this repository is described in `docs/frontend-engine/AGENT-2-DESIGN.md` and its books are under [outputs](../outputs/stand-in-2026-12-25-book/README.md). The other one is kept in git history only (D-434): commit `0aed77c7`. Kept here: this page and [the build report](build-report.md), for what they found out. The books themselves, their numbers and the judged lists (14 files, 4.4 MB) were removed on 2027-01-01 because nothing used them. They are in git history, last in commit `a10cbafb`, in this folder under the names below. Paths to code and packages below, and in the report, are paths at commit `0aed77c7`.

## The first research books of that build

Two whole books, STAND-IN, and half a live one. Made by the Market Research agent (agent 2, build prompt 15). Everything around the model is real: the package, the searches with Keenable, the pages, the pictures, the checks and the printing. **The model was played by coding-assistant subagents that saw only the request in front of them.** So the books show what the agent asks for and what its checks let through, not how well a model from the shop writes.

| | Laundry room (book A) | Choir (book B) |
| --- | --- | --- |
| Package | `docs/compass/outputs/stand-in-package-small-laundry-room.json`, the whole small app | `evals/research_book/packages/choir.json`, a mock in Greek for Thessaloniki; 9 of its 26 numbers |
| The book | `laundry-room-small.stand-in.md`, 329 pages of 3,000 characters | `choir-medium-slice.stand-in.md`, 220 pages |
| The original | `laundry-room-small.stand-in.json` | `choir-medium-slice.stand-in.json` |
| Numbers | `laundry-room-small.numbers.txt` | `choir-medium-slice.numbers.txt` |
| Searches / pages / pictures | 137 / 105 / 24 | 116 / 98 / 58 |
| Facts kept / dropped | 460 / 125 | 471 / 38 |

There were also: `books-judged.json` (one judge call for each book), `fifty-facts-judged.json` (50 random facts), `agent-5-without-the-book.json` and `agent-5-with-the-book.json` (a fresh reader plans four screens and lists what had to be made up).

**The live one** (`laundry-room-part.live-partial.md`, `.json`, numbers) is what a real run with a real model left behind for F01, F02, P02, S02 and S03: its apps, facts and layouts come from the small model, its sheets were put together by plain code, because the key's free calls of the day were used up before the first sheet. `live-facts-judged.json`: its 30 facts judged (8 useful, 18 weak, 4 noise).

No line of any book was changed by hand. Pictures and page texts are not stored here; a layout is described in words with the address and the day.

How the books were judged, and where they are weak: [the build report](build-report.md). How that build works: `docs/frontend-engine/AGENT-2-DESIGN.md` at commit `0aed77c7`.
