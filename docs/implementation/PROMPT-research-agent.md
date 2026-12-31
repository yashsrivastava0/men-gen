# Prompt: build the Research agent (agent 2)

Build this first, on its own. The plan for the other agents starts after it is finished.

## Job

Improve the Research agent (`agents/research`). It takes **everything** Compass wrote, researches it, and hands Spec a
research book that is richer than what came in. Keep it simple and working: no new engine, no redesign.

Read first: `docs/implementation/HANDOFF-agents-1-4.md` and checklist B in `docs/implementation/AGENTS-CHECKLIST.md`.
The checklist has the files and line numbers. Where this page differs, this page wins.

## Where to work

- In the main folder, on `feat/combined-work`. No new branch, and no push or change to `main` without the owner's word.
- No other session may be editing the repository while this one works.
- Tag `pre/research-<yyyymmdd-hhmm>` before you start.

## 1. Read everything Compass writes

`intake/pack.py` drops what it does not know, without a word. Today these do not reach Research:

- `areas` (their states and reasons) and the reasons of the niche's consequences;
- a service's `in_preview` line (how the preview pretends the outside service);
- the look sketch: title, layout, items and main action;
- a message's `switch` and a feature's `not_applicable`;
- the leftover notes Compass could not clear (`reading.left`).

Read them, and add a test that fails when a package holds a key nothing reads. Bookkeeping keys left out on purpose
(version, counters, source ids, the questions that were asked) are listed by name in the test, each with a reason.

Compass will later add platform, payment, "added by us", status colours, pictures, effects, message channel and refusal
line. They do not exist yet. Do not invent their names; the test above will catch them when they arrive.

## 2. Enhance it

For each feature, path and screen, add what a builder needs and Compass did not say: what is shown and done, states,
rules, data, pictures, and how good apps solve it, with sources. Answer Compass's open points, look-ups and leftover
notes where the web can.

- What the user said or chose is used and never changed. What Research adds is marked as a suggestion.
- A fact needs a quote from a page that code has checked, as today.
- New screen fields (rules, data, pictures, how good apps do it) go through `ScreenOut`, `ScreenSheet`, the printer and
  a call version bump. Spec shows new sheet fields by itself.

## 3. Depth by size

Important things are deep at **every** size. Size changes how wide the search goes.

| | Small | Medium | Large |
| --- | --- | --- | --- |
| Comparable apps | 5 | 8 | 8 |
| Searches, at most | 150 | 360 | 600 to start |
| Pages, at most | 250 | 550 | 900 to start |

- **Full sheet:** every feature the user asked for or that is a must, every main path, and every screen with its own
  data or actions. **Short sheet:** only plain screens such as About or legal pages.
- Today a large app gets medium's limits (`book/limits.py`), and no app gets more than 9 main screens
  (`data/book/orders.yaml`). Give `large` its own limits, scaled by features, paths and screens.
- The limits are ceilings. Do not search just to reach them.
- Change `data/book/limits.yaml` (today 120 / 300 searches and 200 / 480 pages). The 20 extra searches stay on top.
  App store searches are free and are not Keenable's.
- Do not cut these to save money. Keenable costs nothing at this volume, and fewer pages means thinner sheets (D-466).

## 4. Search

- **Keenable first, Tavily second, always with a key.** A book run already tries them in that order. Both keys are in
  the main folder's `.env`.
- Today a missing or refused Keenable key silently uses a free address, for search and for page reading. Remove that.
  Fail over to Tavily; if neither key works, stop and say so.
- **Keep Keenable as the page reader.** Tested 2026-12-31: our own free reader alone found only 498 of the 741 quotes
  of two past books (67%). Accuracy comes first.
- **Faster, same results:** `adapters/fetch/chain.py` reads a page with Keenable and only then opens it itself, to see
  that it still stands (it waits up to 8 seconds). Do both at the same time.
- **Send no search twice in a run:** `adapters/search/caching.py` does this for the older engine; wire it into
  `build_book_ports`.

## 5. Cost and yes

- Before a book run, show model calls, searches and USD. Do not start a run the budget cannot finish. Record the real
  cost.
- After the run, the person's yes is recorded, showing what was found: on Research's page and the website. Spec's
  estimate is shown beside it later, with the Spec work.

## 6. Model and reasoning

- Claude Haiku 5.5 only: `MODEL_ROUTES=claude-haiku-5-5`. No model name in engine code or prompts.
- `high` for query and question writing, `cast`, `features`, `write_sheet`, `check_finds` and `look`; `medium` for
  `read_page` and the rest (`calls/book/asking.py` allows no `high` today).
- Raise output limits **and time limits** with it. `cast`, `features` and `check_finds` stop at 90 to 150 seconds today,
  and a call that times out silently uses its fallback text. Report the number of fallbacks for each run.
- Keep every prompt under 100,000 tokens.

## Not this task

Do not change Compass, Spec or the harness. No privacy, security or safety items. No Claude web search.

## Money and live runs

- Research's share of the owner's USD 8 is **USD 2.50, paid searches included.**
- Set `LLM_BUDGET_USD=3.00` and `RESEARCH_LIVE_BUDGET_USD=2.50`, and never raise them. For `book run`, the second caps
  one run only and `RESEARCH_TRIPWIRE_USD` is not applied. `LLM_BUDGET_USD` adds all runs together and stops ordinary
  calls at USD 2.40 (80% of it). Read `uv run mde budget` before and after each run.
- Searches are not in that ledger. With a key, Keenable is free up to 100,000 requests a month; Tavily is USD 0.008 a
  credit (its free plan gives 1,000 a month). Report each run's "spent on search" line.
- Offline first, free: `book run --mock` on both `docs/compass/outputs/stand-in-package-*.json` files, and on the export
  of one offline Compass talk (`uv run python -m evals.compass.live_talk small`, `LLM_MODE` unset).
- Then **two live runs of one small app**, each into its own `--out` folder: a reused folder returns saved answers and
  spends nothing. Use the laundry-room stand-in, so the result can be compared (see the quality bar).
- **Check the searches before paying for the rest:** run with `--until questions`, read the searches it planned, fix
  what is vague or off the point, then run the same folder again without `--until`.

```bash
LLM_MODE=live MODEL_ROUTES=claude-haiku-5-5 LLM_BUDGET_USD=3.00 RESEARCH_LIVE_BUDGET_USD=2.50 uv run python -m mde_research_agent.book run --export <export.json> --out data/book-runs/<name>
```

- A medium live run only if money is left and the owner says yes. No large live run.

## Done when

- The unread-key test passes on every sample and fails on a planted new key.
- A missing or wrong key never reaches the free address; with no working key the run stops with a clear message.
- The estimate is shown before the run and is close to the real cost.
- In the live book: the comparable apps are right, the searches are sensible, every important feature, path and screen
  is deep, and nothing the user chose has changed. Read the book yourself and show examples, weak ones included.
- The two runs give results of similar quality, and both meet the quality bar.

## Quality bar (Haiku)

No book has been written by Haiku yet, so prove it. The yardstick is the book of 2026-12-25 for the same small app:
`docs/research-agent/outputs/stand-in-2026-12-25-book/small-laundry-room/`. Its answers came from a different model.

```bash
uv run python -m evals.research_book.report data/book-runs/<name> --export docs/compass/outputs/stand-in-package-small-laundry-room.json
```

At least as good as the yardstick on each:

- every order has a sheet (44 of 44);
- 300 or more facts kept, and no quote missing from its page;
- 3 or more of the 6 main screens show examples from two apps;
- no fallbacks.

Then read five screen sheets beside the old ones: as detailed, as exact, nothing made up. If Haiku falls short, raise the
reasoning, then the limits. If it still falls short, show the owner the examples and ask before using a bigger model.

## How to work

- Offline baseline first: `uv run pytest agents/research -m "not integration and not live" -q`. `just` is not installed.
  Never read or print `.env`.
- Commit in logical steps. Update the readme (also its wrong route sentence, B9), `docs/runbooks/research-agent.md`,
  `PROGRESS.md`, `CURRENT_STATE.md`, `DECISIONS.md`, and tick the checklist.
- Report short and plain, verdict first. Say what was not verified.
