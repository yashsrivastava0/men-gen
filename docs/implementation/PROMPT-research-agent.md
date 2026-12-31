# Prompt: build the Research agent (agent 2)

## Job

Improve the Research agent (`agents/research`). It takes **everything** Compass wrote, researches it, and hands Spec a
research book that is richer than what came in. Keep it simple and working: no new engine, no redesign.

Read first: `docs/implementation/HANDOFF-agents-1-4.md` and checklist B in `docs/implementation/AGENTS-CHECKLIST.md`.
The checklist has the files and line numbers. Where this page differs, this page wins.

## 1. Read everything Compass writes

`intake/pack.py` drops what it does not know, without a word. Today it does not read: a message's `switch`, the look
sketch (title, layout, items, main action), `areas`, a feature's `not_applicable`, and Compass's leftover notes
(`reading.left`). Read them, and add a test that fails when a package holds a key nothing reads.

Compass will later add platform, payment, "added by us", status colours, pictures, effects, message channel and refusal
line. They do not exist yet. Do not invent their names; the test above will catch them when they arrive.

## 2. Enhance it

For each feature, path and screen, add what a builder needs and Compass did not say: what is shown and done, states,
rules, data, pictures, and how good apps solve it, with sources. Answer Compass's open points, look-ups and leftover
notes where the web can.

- What the user said or chose is used and never changed. What Research adds is marked as a suggestion.
- A fact needs a quote from a page that code has checked, as today.
- New screen fields (rules, data, pictures, how good apps do it) go through `ScreenOut`, `ScreenSheet`, the printer and
  a call version bump. Spec picks them up itself.

## 3. Depth by size

Important things are deep at **every** size. Size changes how wide the search goes.

| | Small | Medium | Large |
| --- | --- | --- | --- |
| Comparable apps | 5 | 8 | 8 |
| Searches, at most | 120 | 300 | 500 to start |
| Pages, at most | 200 | 480 | 800 to start |

- **Full sheet:** every feature the user asked for or that is a must, every main path, and every screen with its own
  data or actions. **Short sheet:** only plain screens such as About or legal pages.
- Today a large app gets medium's limits (`book/limits.py`) and at most 9 main screens (`book/orders.py`). Give `large`
  its own limits, scaled by features, paths and screens.
- The limits are ceilings. Do not search just to reach them.

## 4. Search

- **Keenable first, Tavily second, always with a key.** Both keys are in the main folder's `.env`.
- Today a missing or refused Keenable key silently uses a free address, for search and for page reading. Remove that.
  Fail over to Tavily; if neither key works, stop and say so.

## 5. Cost and yes

- Before a book run, show model calls, searches and USD. Do not start a run the budget cannot finish. Record the real
  cost.
- After the run, the person's yes is recorded, showing what was found: on Research's page and the website. Spec's
  estimate is shown beside it later, with the Spec work.

## 6. Model and reasoning

- Claude Haiku 5.5 only: `MODEL_ROUTES=claude-haiku-5-5`. No model name in engine code or prompts.
- `high` for query and question writing, `cast`, `features`, `write_sheet`, `check_finds` and `look`; `medium` for
  `read_page` and the rest (`calls/book/asking.py` allows no `high` today). Raise output limits with it.
- Keep every prompt under 100,000 tokens.

## Not this task

Do not change Compass, Spec or the harness. No privacy, security or safety items. No Claude web search.

## Money and live runs

- Research's share of the owner's USD 7 is **USD 2.00, paid searches included:**
  `RESEARCH_LIVE_BUDGET_USD=2.00`, `RESEARCH_TRIPWIRE_USD=1.80`. Never raise them.
- Build and test offline first, on both `docs/compass/outputs/stand-in-package-*.json` files and on one free offline
  Compass talk (`uv run python -m evals.compass.live_talk small`, `LLM_MODE` unset).
- Then **two live runs of one small app** (use a real Compass export if there is one, else the small stand-in):

```bash
LLM_MODE=live MODEL_ROUTES=claude-haiku-5-5 uv run python -m mde_research_agent.book run --export <export.json> --out data/book-runs/<name>
```

- A medium live run only if money is left and the owner says yes. No large live run: its searches alone are about USD 2.

## Done when

- The unread-key test passes on every sample and fails on a planted new key.
- A missing or wrong key never reaches the free address; with no working key the run stops with a clear message.
- The estimate is shown before the run and is close to the real cost.
- In the live book: the comparable apps are right, the searches are sensible, every important feature, path and screen
  is deep, and nothing the user chose has changed. Read the book yourself and show examples, weak ones included.
- The two runs give results of similar quality.

## How to work

- Tag `pre/research-<yyyymmdd-hhmm>` before you start. Stay on the checked-out branch; no new branch, and no push or
  change to `main` without the owner's word.
- Offline baseline first: `uv run pytest agents/research -m "not integration and not live" -q`. `just` is not
  installed. A worktree has no `.env`: set `MDE_ENV_FILE` to the main folder's, and never read or print it.
- Commit in logical steps. Update the readme (also its wrong route sentence, B9), `docs/runbooks/research-agent.md`,
  `PROGRESS.md`, `CURRENT_STATE.md`, `DECISIONS.md`, and tick the checklist.
- Report short and plain, verdict first. Say what was not verified.
