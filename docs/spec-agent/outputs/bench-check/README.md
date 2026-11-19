# Spec Bench: what it looks like in a real browser

These screenshots were taken by `agents/spec/tests/e2e/browser_check.py` on 2026-11-15 in Google Chrome, against the real Spec app running in its offline mode (no model is called, nothing is spent, the packs are written by the app's own code with placeholder text) and against the test-only fake app. The same script clicked through the whole journey and checked 84 things (4 on the fake app, 80 on the real one); every check passed. Run it again with `uv run --with playwright python agents/spec/tests/e2e/browser_check.py`.

What the script does, in the order a person would: opens the Inputs page; presses **See the preview** and confirms no run was started; presses the explicit start button; watches a Quick run finish; reads the Spec review and approves it with its content hash; opens every one of the 14 hand-off tabs; does the same front half for the Thorough (big) app, which stops at the structure check, moves one item to later, waits for the check to open again, approves and reaches the review; uploads an export whose names and quotes are full of script tags and proves nothing runs and the text shows as plain text; and measures every main page at a phone width (360 px) and a desktop width (1280 px), light and dark, for sideways scrolling. It fails on any console error, page error, dialog or failed request.

| File | What it shows |
| --- | --- |
| `inputs-1280.jpg` | The first page: the proposed pairs for each size of app, the money meter and the "offline only" pill |
| `inputs-confirm-compact.jpg`, `inputs-confirm-deep.jpg` | The step after "See the preview": the cost, the mode (offline here), and one explicit start button. No run exists yet |
| `live-blocked.jpg` | Choosing Live on a machine that has no key: the page says in words why it cannot start (the setting names only, never a value) and keeps Offline available |
| `run-finished.jpg` | A finished Quick run: the OFFLINE badge, the steps, the calls and the money (nothing spent) |
| `g15-structure.jpg` | The structure check for the Thorough app (5 apps): where the owner moves items between the first release and later |
| `g2-review.jpg` | The spec review for the Thorough app: the plain-words summary first, then everything to decide |
| `handoff-sim.jpg`, `handoff-screens.jpg` | The hand-off pages that play the front-end engine: what a worker would read for one task, and a screen's content map (it says what a screen must show and do, not where anything goes) |
| `fake-banner.jpg` | The test-only fake app: the TEST FAKE banner is visible and the pill says so |
| `*-1280-dark.jpg` | The main pages in the dark theme at desktop width |
| `*-360-auto.jpg` | The main pages at phone width |

Bugs this check found in a real browser that no earlier test could see, all fixed: the run page showed an empty run when opened on a run that already had events; the Compare tab started from a run with no pack; the proposal cards wrapped long ids one letter at a time; the structure page offered "Move to" on screens that cannot move and stayed on "Running" after moves were applied; and, found through that last one, moves of a split were replayed against batches written for the old split, which left 100 failed checks in the pack (now zero).
