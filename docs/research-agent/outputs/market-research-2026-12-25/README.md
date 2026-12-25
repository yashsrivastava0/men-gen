# The first two research books (2026-12-25, STAND-IN)

Made by the Market Research agent (agent 2, build prompt 15). Everything around the model is real: the package, the searches with Keenable, the pages, the pictures, the checks and the printing. **The model was played by coding-assistant subagents that saw only the request in front of them.** So the books show what the agent asks for and what its checks let through, not how well a model from the shop writes.

| | Laundry room (book A) | Choir (book B) |
| --- | --- | --- |
| Package | `docs/compass/outputs/stand-in-package-small-laundry-room.json`, the whole small app | `evals/research_book/packages/choir.json`, a mock in Greek for Thessaloniki; 9 of its 26 numbers |
| The book | [laundry-room-small.stand-in.md](laundry-room-small.stand-in.md), 329 pages of 3,000 characters | [choir-medium-slice.stand-in.md](choir-medium-slice.stand-in.md), 220 pages |
| The original | `laundry-room-small.stand-in.json` | `choir-medium-slice.stand-in.json` |
| Numbers | `laundry-room-small.numbers.txt` | `choir-medium-slice.numbers.txt` |
| Searches / pages / pictures | 137 / 105 / 24 | 116 / 98 / 58 |
| Facts kept / dropped | 460 / 125 | 471 / 38 |

Also here: `books-judged.json` (one judge call for each book), `fifty-facts-judged.json` (50 random facts), `agent-5-without-the-book.json` and `agent-5-with-the-book.json` (a fresh reader plans four screens and lists what had to be made up).

No line of either book was changed by hand. Pictures and page texts are not stored here; a layout is described in words with the address and the day.

How the books were judged, and where they are weak: [the build report](../../reports/market-research-build-report-2026-12-25.md). How the agent works: [AGENT-2-DESIGN](../../../frontend-engine/AGENT-2-DESIGN.md).
