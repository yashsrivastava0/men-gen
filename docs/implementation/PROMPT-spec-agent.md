# Prompt: improve Spec (agent 3)

For a new chat that builds Spec, and only Spec. This is the most important agent: the app is built from what it writes.

The owner added when starting it (2026-12-31): work on a separate branch, and push that branch once the work is verified
done. This replaces the "no push" line below for that branch only.

## Job

Spec (`agents/spec`) takes Compass's package and Research's book and writes the build book (`records.json`).
Make that book complete, logically right, deep on every screen, consistent across screens, and modern in design.
A builder should have to make nothing up, and still be free to make it beautiful.

Improve the book lane that exists. No new engine, no redesign. Never generic or "AI slop".

Read first: `docs/implementation/HANDOFF-agents-1-4.md` (sections 4, 7, 8) and checklist C in `AGENTS-CHECKLIST.md`.
Line numbers are starting points. Where this page differs from those two, this page wins.

## Where to work: Research and Compass are being built at the same time

- Work in your own copy (worktree) on its own branch, never in the main folder. First: `git merge feat/combined-work`.
- No push, and no change to `feat/combined-work` or `main`, without the owner's word.
- Start now. Do everything that does not need the other two first (see Order).
- Their branches: `claude/research-agent-build-95f7c2` and `claude/compass-agent-improvements-349a3f`. When the owner
  says one is finished, merge it into yours, keep both sides of each conflict, renumber decision numbers that appear
  twice, and run the tests again. Expect conflicts in `docs/` and `apps/web/app/scripts/agents-proxy.ts`.
- Until then, do not edit their files: `agents/research`, `agents/compass`, `apps/web/app/app/session`,
  `apps/web/console/agents/compass`, `apps/research-console`. Change `packages/compass-intake` only after both merges.
- Add this file to your first commit and to `docs/README.md`.
- Tag `pre/spec-<yyyymmdd-hhmm>`. `just` is not installed: use `uv run`. Never read or print `.env`.
- Your copy has no `.env`. Before any live command point to the main folder's, without opening it:
  `export MDE_ENV_FILE="$(git worktree list --porcelain | head -1 | cut -d' ' -f2-)/.env"`
- One session writes the code. Helpers only search and check.
- Run `pnpm install` in `harness/` and `harness/template/`. Change no harness code.
- Baseline first: `uv run pytest agents/spec packages/spec-core packages/llm-gateway -m "not integration and not live" -q`,
  lint, typecheck, layers. Write down what already fails.

`S` = `agents/spec/src/mde_spec_agent`, `L` = `S/lanes/book`, `K` = `packages/spec-core/src/mde_spec_core/book`

## Rules that hold everywhere

- What the user said or chose is used and not changed. If it cannot work as said, change it and show them at approval.
- What Spec adds is marked as added.
- Assume what a normal app does. Ask only what changes which screens exist.
- Up to 60 screens; screen 60 is as deep as screen 1. At most 5 main places (tabs) for each role.
- No privacy, security or safety items. No model or vendor name in code or prompts.

## Models

`MODEL_ROUTES=fast=claude-haiku-5-5,standard=claude-haiku-5-5,deep=claude-sonnet-5-6` (the default model is OpenAI's,
so name all three on every live command).

- Sonnet only for the app-wide decisions: `look`, `look_ideas`, `settle`, `things`, `ways`, `operations`, `patterns`.
- Move `screen_works` and `screen_layouts` to `standard`; they are the only other calls on `deep`.
  Raise `judge` and `builder_check` to `high`. Never below `medium`.
- **Time limits:** the move cuts those two from 420 s to 300 s. Give `standard` 420 s (`S/compose.py`).
- Sonnet 5.6 is refused until it has a price row (`pricing.yaml`: input 2.00, cached 0.10, output 10.00).
  Its stop reason `schema_enforcement_failed` must count as a failed answer; today it passes as a normal one
  (`providers/anthropic_messages.py`). Test the built schema of all seven calls.
- The estimate and the reservations price every call as Haiku. Price them per route
  (`S/views/book_estimate.py`, `S/compose.py`, `S/calls/base.py`).

## 1. Never silently basic

- Today a failed call is replaced by a no-model stand-in, and for look, layouts and patterns that is stock design.
  In a live run: retry, then show which parts failed, and do not offer the book for approval until they are redone.
- A resume redoes failed parts. Today a stand-in from the same round is reused (`L/engine.py`, `_saved`).
- A research file that cannot be read stops the run. Today the run goes on without research (`L/research_in.py:60`).
- One input field above 110,000 characters is an error. Research books are now bigger: test with the new one, and split.
- Watch the first calls of every live run. If they fail, stop the run.

## 2. Use everything that came in

Do this after both branches are merged.

- **Research:** `things`, `ways`, `operations`, `paths` and `character` get none of it today. Give each only what helps:
  data and rules to things and operations, journeys to ways and paths, how good apps do it and the look section to
  character. Screen writers already get their sheet; make sure the new sheet fields reach them (`ways`, `rules`, `data`,
  `pictures`).
- **Compass's new fields** (platform, payment, added by us, status colours, pictures, effects, channel, refusal line):
  use each one, and add a test that changes it and sees the book change. Take the names from the merged code.
- **Said lines:** set aside only by naming the record that carries it, and code checks that record exists. A said line
  with no carrier is a failed check. Any other unused line is listed with its reason.

## 3. Logic the app cannot do without

- **Signed in and out:** signed out opens welcome or sign-in; signed in opens the role's home; any input signs in; sign
  out returns to welcome. A role's first screen is its home, never sign-in. Sign-in and payment are pretend.
- **Every screen** has a way in, a way back and every button's result. Every journey can be walked from start to end,
  with its start, branches, left half way, what others see and done-when filled in.
- **Every list:** loading, two kinds of empty, failed, very full, order, next page, search, reload, pull to refresh.
- **Every form and button:** input limits, keyboard type, waiting, success, failure, lost answer, double press, undo,
  and plural words (`.one`, `.other`).
- **Choice inputs keep their values** (`ref` = `Thing.field`; on screen inputs list them in `what` or `limits`).
- **Data:** the place's time zone, an outside service being down, really empty sample rows.
- **Roles and money:** every role a step needs exists; payment matches what Compass recorded.

## 4. Design

State app-wide things once and use them on every screen.

- One definition each of top bar, bottom bar, search, card, button, empty state and wording.
- Tabs with a word and an icon; more than five places go behind a "More" screen that Spec writes. One icon style, app
  icon and opening screen, page transitions, gestures, spacing, text size, picture sizes, small and large phones.
- Effects, animation and motion are compulsory: a few per screen, a highlight moment on each main screen, premium
  colours, real font pairs. These are suggestions; the builder may do better.
- Pictures for each screen that needs one: subject, mood, search words. No made-up links.
- The first screen of the main role is the richest: it is built first and sets the bar.
- Keep 3 layouts for main screens and 2 for others, one recommended. Drop strict percent zones.
- The user's colours, fonts and style go in `must_hold`.

## 5. Write it so the builder reads it

The builder ignores keys it does not know.

- Channel: only `push`, `text message`, `sms`, `email`, `mail`, `in the app`, `in_app`, `inbox`. Today Spec writes
  "inside the app" (`L/side_messages.py:30`).
- Reminder time and receiver: assumed if unsaid, written in the sending operation's `does` with the message id.
- All fonts in the first font group. At most 3 motion styles, as `N ms` from 40 to 600, with "spring" or "linear".
- Every colour `#RRGGBB`; own names must not equal a role name (there is no `info` role).
- State meanings, worries, spoilers and sound go into fields a worker reads (rules, `does`, `done_when`, `must_hold`).
- A refused camera or notification: the words are on the screen itself.
- Phone abilities only from `harness/template/runtime/capabilities.json`.
- Each screen's sheet stays well under 24,000 tokens. Never cut what a screen needs; remove repetition.
- No finding marked blocker in a book meant to be built.

## 6. Checks and approval

- Add free code checks: each rule in section 5, signed in and out, platform stated, list and form states, journeys
  walkable, said lines. (A test may pin the number of checks.)
- Before a run show calls, USD and time; any clear yes moves on. The website starts Spec with no estimate today
  (`apps/web/app/scripts/agents-proxy.ts`; do this after merging Research, which changed that file).
- A bench run must be recorded as "test approval". Today it looks like a person's yes (`S/service_book.py`).

## Not this task

Verify (agent 4), Compass, Research, the harness, one file per screen, more than 60 screens, Hindi.

## Order

1. Models and price, section 1, section 5, section 6 checks. Free chain on the old samples, then live run A.
2. Sections 3 and 4.
3. Merge Research and Compass. Section 2.
4. Estimate and yes, then live runs B and C on the new Compass export and Research book.

## Testing and money

- **Free first, every step:** `bench run --offline` with a real research book (pass the file, not the folder), then
  `cd harness && LLM_MODE=mock node src/cli/main.ts check <run folder>/book --country DE --currency EUR`
  (use the app's own country and currency).
- **USD 5 at most for this task.** `SPEC_LIVE_BUDGET_USD=5.00`, `SPEC_TRIPWIRE_USD=4.50`. Never raise them.
- The owner's total for all agents is USD 8, and the three builds spend at the same time. Before each live run add up
  what is spent (`uv run mde budget` and Spec's own record) and stop and ask before the total would pass 8.
- A new run after any change of model or effort: saved answers record neither.

| Run | What | Estimate, not measured |
| --- | --- | --- |
| A | 10 screens, all Haiku, after step 1 | 0.6 |
| B | 10 screens, all Haiku, finished code | 0.7 |
| C | B's input, Sonnet on the seven app-wide calls | 2.5 |

A 20-screen run only if money is left. For A and B use `MODEL_ROUTES=claude-haiku-5-5`. The command for C:

```bash
LLM_MODE=live MODEL_ROUTES=fast=claude-haiku-5-5,standard=claude-haiku-5-5,deep=claude-sonnet-5-6 SPEC_LIVE_BUDGET_USD=5.00 SPEC_TRIPWIRE_USD=4.50 uv run python -m mde_spec_agent bench run --input <export.json> --research <research_book.json>
```

The newest exports and research books lie in `data/package-talks/` and `data/book-runs/`, in the main folder or in the
other two copies.

## Quality bar

- No failed parts in a live book. `check` says ready. No said line without a carrier.
- Every written screen has a job, content, actions, states and its layouts. Typical screen: at least 12 content parts
  and 3 actions (the 2026-12-25 stand-in books reach this); explain any screen far below.
- Read the whole book yourself. Take 3 screens and list what a builder would still have to make up; fix that.
- Put B and C side by side on look, data, routes and patterns, and say plainly whether Sonnet is worth it.
- If Haiku falls short on a screen, raise reasoning, then limits, then split the call. Ask before a bigger model.

## Records and report

Commit in logical steps. Update the readme, runbook, `PROGRESS.md`, `CURRENT_STATE.md`, the checklist and
`DECISIONS.md`. Report short and plain, verdict first: what works, what is weak (with examples from the book),
money spent, time, what was not verified.

## Owner's word during the work

- 2027-01-01: "when it will be done, push it to the main branch." This replaces "No push" above: once the work is verified done, push this branch and bring it to `main`.
