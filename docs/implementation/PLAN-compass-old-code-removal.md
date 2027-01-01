# Plan: remove Compass's old code paths (checklist A20)

**Status: done on 2027-01-01, on the owner's yes: cut 1 (D-520) and cut 2 (D-521). Cut 3 is not started.** The text below is
the plan as it was written, measured on commit `cc114582`.

## Verdict

Do cuts 1 and 2. Leave cut 3 and the old Brief sections for later.

This is tidying. It changes nothing a user sees in a talk, and makes nothing faster or cheaper. What it buys: fewer
model calls and one talk fewer to keep working when Compass changes again.

## What runs today

The started app runs one talk: the AI planner plus the complete package (`PRODUCT_INTERVIEW_POLICY`,
`agents/compass/src/mde_compass/config.py`). Older talks stay behind switches.

Measured over the offline Compass tests (4,079 passed, 3 skipped, 9 xfailed): 412 tests run a whole talk, and only
**75 of them run the talk the app runs**. The other 337 run the planner without the package (251) or the old question
engine (86).

Paths below are under `agents/compass/src/mde_compass/`.

## Cut 1: screen drafting (ADR 0017)

Switched off by the package: `engine/structure_controller.py` does nothing when the package is on.

**Remove**, about 3,500 lines:

- the calls `draft_outline`, `draft_module`, `review_structure` (30 calls become 27);
- `engine/structure_controller.py`, `structure_draft.py`, `structure_merge.py`, `structure_wire.py`,
  `calls/structure_floor.py`, `live_structure.py`;
- the switches `structure_enabled`, `structure_prefetch`, `COMPASS_STRUCTURE` (also in `scripts/flow.py` and its test);
- the structure edit actions and their buttons in `apps/web/console/agents/compass/compass.js`. With a written
  package the server only answers them with "use the approval page".

**Keep**, although the names look old:

| Keep | Why |
| --- | --- |
| `domain/structure.py` | the package is printed into these records; saved Briefs hold them |
| `slug_key`, `DRAFT_REF`, `FLOOR_REF` | `engine/package_project.py` uses them (move the two constants) |
| `structure_checks.py`, `structure_derive.py`, `plain_claim`, the two `catalog/structure_*` files | the Structure tab and the export read them; `seed_research` uses `band_of_brief` |
| `views/structure_view.py` and the read helpers of `structure_actions.py` | the tab stays, read only |
| `engine/app_structure.py` | not drafting: it expands the "how many apps" answer |
| `compass-intake/.../structure_marks.yaml` | older exports still carry these marks |

**Tests:** 89 tests in 13 files run a drafting call. Delete the tests of removed code; keep those of the kept readers.

## Cut 2: the old question engine

`engine="legacy"`, one fixed card at a time. The runbook keeps it "as a rollback"; **this cut gives that up.**

**Remove**, about 1,300 lines: `engine/voi.py`, the call `write_card` (27 calls become 26), `_ask_next`,
`_ask_missing_must` and `_queue` in `engine/service.py`, their hooks in `engine/flows/hooks.py`, the card-writing
functions of `engine/cards.py`, the `engine` setting and `COMPASS_INTERVIEW_ENGINE`.

**Keep:** `catalog/frames` (the planner takes style notes from it) and the card functions the planner calls.

**Tests:** 86 tests in 6 files run it. Scripted talks: 4 that are for the old engine only are deleted; 43 that run on
both engines keep their planner half. `agents/compass/evals/before_first_questions.py` goes.

## Cut 3, not proposed now: the talk without the package

Not named in A20, and the largest. With the package off, Compass still compiles, probes and scans the Brief itself
(`compile_text`, `probe_handoff`, `scan_ambiguity`), which the package talk skips on its way to the review. 251 tests in 31 files, the scripted
talks and the live check tools (`live_smoke.py`, `live_batches.py`) run this talk. So they test something no user
gets. Removing it means moving that test base to the package talk first: a job of its own, worth deciding after cuts
1 and 2.

## Not part of this

- **Old Brief sections in the export** (about a third of its size): Research and Spec still read them. A17 comes first.
- **The two accessibility options:** the app's talk never asks that question (`needs_checklist.yaml`, `never_ask`).
  The card goes with cut 3.
- `engine/package_*.py` and the `package_*` calls: they are the current path.

## How

1. Tag `pre/compass-old-code-<date>` on the latest `main`; new branch `feat/compass-old-code-removal` from it.
2. Save the package of one offline stand-in talk (`evals/compass/stand_in.py`) before touching anything.
3. One commit per cut, so either can be reverted alone (`git revert <hash>`).
4. After each cut: Compass and website contract tests, ruff, pyright, layers; the stand-in package must be unchanged.
5. At the end: docs (package page, call catalog, API, runbook, checklist, decisions) and one full offline run.
6. Merge to `main` only with the owner's yes.

About 2 hours for cuts 1 and 2, of which the full run is about 45 minutes. No model calls, no money.
