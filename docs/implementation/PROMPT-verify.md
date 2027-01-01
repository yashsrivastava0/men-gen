# Prompt: build Verify (agent 4)

For a new chat that builds Verify, and only Verify.

## Job

Verify is the last reader before the builder. It reads Spec's finished build book, finds what is missing, wrong or thin,
and fixes or adds it. **When nothing is wrong it changes nothing.** It suggests design and never binds the builder.

Today Verify reads only Spec's old output, and a book run skips it (`agents/spec/.../service.py`, "agent 4 is designed
next"). Keep it simple: one new book step, a few calls, no agent loop.

Read first: `docs/implementation/HANDOFF-agents-1-4.md` (sections 4, 7, 8), checklist D in `AGENTS-CHECKLIST.md`, and
Spec's prompt and newest decisions. Where this page differs from the checklist, this page wins.

## Start only when

The owner says Spec is finished. Research's work is already in `feat/combined-work`. Spec's and Compass's work sit on
their own branches until someone merges them.

## Where to work

- Your own copy of the repository (or the main folder, if your chat opens there). No push, and no change to `main` or
  `feat/combined-work` without the owner's word. Do not touch another session's copy.
- First: `git merge feat/combined-work`, then `git merge claude/spec-agent-improvements-5edd0b`, then
  `git merge claude/compass-agent-improvements-349a3f` if Spec did not already bring it in. Keep both sides, renumber
  decision numbers used twice, run the tests and commit.
- Add this file to your first commit, with its line in `docs/README.md`. Tag `pre/verify-<yyyymmdd-hhmm>`.
- `just` is not installed: use `uv run`. Never read or print `.env`. A copy has no `.env`, so point to the main one:
  `export MDE_ENV_FILE="$(git worktree list --porcelain | head -1 | cut -d' ' -f2-)/.env"`
- Run `pnpm install` in `harness/` and `harness/template/`. Change no harness code.
- One session writes the code. Helpers only search and check.
- Baseline first: `uv run pytest agents/verify agents/spec packages/spec-core -m "not integration and not live" -q`,
  lint, typecheck, layers. Write down what already fails.

## Do not do Spec's work again

Spec already has a builder critic with a second writing (`book_deepen`), a family wording check, 23 code checks
(sign in and out, platform, list and form states, whole journeys, said lines) and code that puts the book in the
builder's forms. Verify does only what those cannot: it reads **across screens** and against what the user said.

## Shape

- **Verify finds, Spec writes.** `agents/verify` takes the book and returns findings: screen, what is wrong, what to
  do. Spec's writers apply them as questions: `screen_works` for what a screen does, `screen_layouts` for how it looks
  (a `screen_works` rewrite only changes rows).
- **The port is built on the old graph** (`mde_spec_core/verify_port.py`). Add a book method or a small protocol there,
  with the model call handed in by Spec, so the agents still never import each other. `load_verify_port` returns nothing
  for `compact`: a book is not gated by profile. Verify runs for every size.
- **A new step `book_verify`** between `book_family` and `book_words` (`run/pipeline.py`, registered in
  `lanes/book/__init__.py`), so new texts are translated, all checks run on the edited book, and it is printed and
  hashed once.
- **Calls go through `BookRun.ask`** (`lanes/book/engine.py`), which saves each answer and counts the money. Each call
  has a mock and a fallback.
- **Read every screen,** also those kept from an earlier run. `book_deepen` skips them; if Verify copies that, a run
  with `--from-run` reads nothing and reports that all is well.
- **Never send the whole book in one call.** The screen sheets of a 26-screen book are about 100,000 tokens, and Haiku
  costs five times more above that. Questions across screens read a short digest of every screen, made by code (top and
  bottom bar, search, buttons, empty states, role, rules, data, server calls). The thin-screen question reads full
  sheets, a few at a time.
- **Fix screens, not what they rest on.** Data, rules and server calls are decided before the screens are written
  (`book_freeze`): bring the screen in line with them, and report a fault in them instead of rewriting it. Code, not a
  model, puts a missing user choice back into `must_hold`.
- Route `standard`, effort `high`, never `deep`. No model or vendor name in code or prompts. At high effort Haiku can
  use its whole output limit on thinking and be paid twice (D-472), so give each call plenty of output room.
- The old checks and prompts are built on the old graph. Reuse the defect and report types and the two-round limit;
  replace what does not fit the book.

## What it looks for

1. **The same thing the same way:** one search, top bar, bottom bar, card, button, empty state and wording, on every
   screen. The builder writes screens side by side, so this matters most.
2. **Thin or vague screens,** and questions Spec left open (`still_open`, flags). Ask: what would a builder have to
   make up from this screen alone?
3. **Contradictions** between screens, rules, data and server calls; a role or step that nothing serves.
4. **The user's word:** every choice from Compass still stands, including platform, payment, colours, fonts and style.
   The chosen look is in `must_hold`.
5. **A richer first screen** for the main role: it is built first and sets the bar.
6. **Design gaps:** where a main screen has no motion, effect or highlight moment, add a few suggestions, never orders.
   Each motion says what shows without it. Lucide icons. Blur and glass show only on iPhone; the builder falls back by
   itself. Look at `harness/skills/` so you do not repeat what the builder knows.
7. **Pictures:** where a screen needs one and has none, add subject, mood and search words. No made-up links.

## What the builder reads

The builder already looks for `verify.json` beside the book (`harness/src/intake/checks/verify.ts`, format
`spec.verify.v1`). Write it on every Verify run, holding only what is left open: `severity`, `cls`, `node`, `field`,
`reason`, `change`. A `blocker` stops the build, class `C` becomes a question to the person, the rest is listed. With no
file the builder says nobody verified the book.

## Limits

- It changes only where it found something. Code applies each change; one writer.
- At most 2 rounds, at most 10 findings from one call, each finding naming its screen. A finding with no evidence in
  the book is dropped.
- Added things are marked "added". The user's choices are never changed.
- A screen's sheet stays under 20,000 tokens (`sheet_tokens_max`; past about 24,000 the builder cuts a sheet to one
  line). Fix by replacing and unifying, not only by adding. The shared text does not grow.
- No finding marked blocker is left in a book meant to be built.
- A failed Verify call is shown, noted in `verify.json` as not checked, and never counted as "nothing wrong".
- The estimate includes Verify's calls (`views/book_estimate.py`). Approval shows what it found, changed and left.

## Not this task

New features, a new look, changing Compass, Research or the harness, rewriting good screens, one file per screen,
privacy, security and safety items.

## Order

1. Port, step, estimate, mocks, `verify.json`, and a small command that runs only Verify on a copy of a saved book. A
   book goes through unchanged.
2. Findings 1 to 4.
3. Findings 5 to 7, and what approval shows.
4. Live test.

## Testing and money

- **Free first:** offline runs with mocks, then
  `cd harness && LLM_MODE=mock node src/cli/main.ts check <run folder>/book --country <code> --currency <code>`.
- **Planted faults,** on a copy of a saved book (Spec's runs are in `agents/spec/.runtime/runs/` of the main folder): a
  thin screen, two different search bars, a screen that contradicts a rule, a plain first screen, a missing picture, a
  user colour missing from `must_hold`. A second, good copy must come out unchanged. A mock finds nothing, so this is a
  live test, run with the Verify-only command; whole runs would cost too much.
- **Live: USD 1 at most for this task.** For the live book, start from Spec's last finished live run with `--from-run`,
  with the same `MODEL_ROUTES`. Only Verify's calls and its rewrites should be paid: if other screens are being written
  again, stop and find out why.
- The money sits on Spec's record. `SPEC_LIVE_BUDGET_USD=5.00` and never raised (its tripwire is USD 4.50). The owner's
  total for all agents is USD 8: before each live run add `uv run mde budget` (Compass and Research) to Spec's record,
  and stop and ask before the sum would pass 8, or if Spec's record has too little left.

```bash
LLM_MODE=live MODEL_ROUTES=<the routes of that run> SPEC_LIVE_BUDGET_USD=5.00 uv run python -m mde_spec_agent bench run --input <export.json> --research <research_book.json> --from-run <run_id>
```

## Done when

- Offline tests pass apart from the baseline, `check` says ready and reads `verify.json`.
- At least 5 of the 6 planted faults are found and fixed. The good book comes out unchanged.
- One live book: read it before and after. Show the owner examples of what Verify fixed, what it missed, and any change
  that made the book worse. No fallbacks.
- The report gives findings, changes, cost, time, and says plainly whether Verify is worth its cost on Haiku.

## Records and report

Commit in logical steps. Update the readme and `agents/verify/CLAUDE.md`, the runbook, `PROGRESS.md`,
`CURRENT_STATE.md`, the checklist and `DECISIONS.md`. Report short and plain, verdict first, and what was not verified.
