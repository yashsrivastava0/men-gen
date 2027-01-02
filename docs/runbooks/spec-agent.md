# Runbook: the Spec Bench

The Spec agent takes an approved Compass Brief and the Research note that goes with it, and writes one folder of plain files: the **Spec Pack**. The pack tells the front-end engine what the app is and what it does. It never says how the app looks. The **Spec Bench** is the test screen for the Spec agent. It runs on this computer only, at `http://127.0.0.1:8130/`. This page is for the person who tests it.

Related pages: the package page [spec-agent](../packages/spec-agent.md), the HTTP contract [api/spec-agent](../api/spec-agent.md), the overview and the list of every file [spec-agent/README](../spec-agent/README.md), and the build state and proof gates [spec-agent/BUILD-PLAN](../spec-agent/BUILD-PLAN.md).

## Start, stop, look

Run these from the repository folder. The `just` recipes `spec-app-start`, `spec-app-stop`, `spec-app-status`, `spec-app-logs` and `spec-app-restart` run the same commands.

```
uv run python scripts/spec_app.py start      # runs in the background and prints the address
uv run python scripts/spec_app.py status     # running or not; ready for live runs, or what is missing
uv run python scripts/spec_app.py logs       # the last 80 lines of the app log and the process log (-n sets the number)
uv run python scripts/spec_app.py stop       # asks every running run to save its work and end as "partial"
uv run python scripts/spec_app.py restart
```

`just spec-dev` runs the same app in the foreground of one terminal, on port 8130. `status` prints only the names of settings that are missing, never their values.

The app listens on this computer only. Nobody else on the network can open it.

## What each page is

The header on every page shows the mode of the app (see the mode words below), the money meter and the theme button. The steps of a run are on the left, in this order.

| Page | What it is for | Spends money? |
| --- | --- | --- |
| 1. Inputs | Choose the Compass export (the interview) and the Research note paired with it. Choose who will read the spec, and choose Offline or Live. Press "See the preview". | No |
| 2. Preview | The numbers for the run you started: screens and items found, model calls planned, likely cost, money left. Links to the structure check and to the run. | No |
| 3. Structure check (G1.5) | For a big app the run stops here. You decide which parts go in the first release and which go later. | No |
| 4. Run | The live progress of one run: its steps, its calls and its money. Buttons to stop it and to continue it. | Only in a Live run |
| 5. Spec review (G2) | The plain-words summary first, then the checks and the decisions. You approve the spec here. | No |
| 6. Hand-off | A mock front end. It reads the finished pack the way the real front end will. It is a test stand, not the design. | No |
| Run history | Every run the app knows about. | No |
| Money | The cap in plain words, the spend by run, the "Stop all runs" button, and the settings in force (read only). | No |

Each run shows a badge: **OFFLINE: no model, costs nothing** or **LIVE: real models, costs money**. The badge is always there, so the colour is never the only signal.

## The money meter and the cap

The meter at the top of every page says, for example: "Spent USD 1.23 of the USD 5.00 cap (USD 3.77 left). Tripwire USD 4.50." If model calls are in progress, the page also shows how much is held for them.

| Word | What it means |
| --- | --- |
| Cap, USD 5.00 | The most the Spec agent may spend in one budget period, all runs together. The app checks every model call against it before the call is made. An independent check script reads the same numbers (see below). |
| Limit of one run, USD 5.00 | The same setting (`SPEC_LIVE_BUDGET_USD`), counted for each run by itself and over all periods. A new period gives a run no second budget. Both limits hold: a run in a period where USD 2.00 is spent already can spend USD 3.00, not 5.00. |
| Tripwire, USD 4.50 | When the spend reaches it, work already started finishes, but no new step starts. |
| Exhausted | The cap of the period is used up. Nothing that costs money can start. Only the owner can raise the cap. |

The **Money** page shows the state, the amount used so far, the spend by run, and the **Stop all runs** button. Stop all runs costs nothing. It asks every running run to save its work and end as "partial". A partial run can be continued later.

To read the spend without the app, run this from the repository folder. It only reads files:

```
uv run python scripts/spec_spend_check.py
```

It prints the spend record, the period ledgers and the higher of the two. It exits with code 2 when that figure is over the cap, and with code 3 when the spend record cannot be read. The record and the ledgers are kept on this computer (`agents/spec/.runtime/spend-record.json` and `data/.budget/spec/`), and neither is in git.

**Money now.** On this laptop the spend record reads USD 0.00: this laptop has no model key yet, so no live run has been made here. The record on the other laptop read USD 1.68 on 2026-11-14, and this laptop does not count it (D-191). The nine live reports saved from that earlier work add up to USD 1.3768 (see [spec-agent/README](../spec-agent/README.md)).

## Offline or Live

**Offline** means the gateway's mock mode. No model is called, nothing is spent, and the words in the pack are placeholders written by the app's own code. Offline needs no key and no setting. Use it to check the structure, the screens and the hand-off.

**Live** means real models, which cost money. Set the following in the **launch shell** (the terminal you start the app from). The first two may stand in the `.env` at the top of the repository instead; the two limits are read from the shell only, on purpose.

```
export LLM_MODE=live
export MODEL_ROUTES=claude-haiku-5-5
export SPEC_LIVE_BUDGET_USD=5.00
export SPEC_TRIPWIRE_USD=4.50
```

Also needed: the model key for the vendor of that model, `ANTHROPIC_API_KEY`, in `.env` or in the launch shell. Never paste a key into a file under `docs/`, into a chat or into a commit.

- `LLM_MODE=live` is the only live setting. There is no other switch.
- `MODEL_ROUTES` names the model. One model name here is used for all three routes (`fast`, `standard`, `deep`). `SPEC_MODEL_ROUTES` is the same for Spec alone, and `VERIFY_MODEL_ROUTES` for the checks of Verify that run inside it ([use-another-model](use-another-model.md)).
- The app reads these settings when it starts. After you change them, run `restart` from the same shell.
- `uv run python scripts/doctor.py` says which settings are present. It never shows their values.
- The Inputs page is set to Live only when the app says it is ready. Otherwise it is set to Offline. If you choose Live anyway, the page names the missing settings (names only) and does not start the run; Offline stays available. When the app is ready, the header says "LIVE: real models; this costs money". When it is not ready, the header says "Offline only: no model is called, nothing is spent".
- Live batches are run by the lead or the owner, one at a time (CLAUDE.md, rule 3).

## Preview, then start (Inputs)

Nothing starts until you press a second, explicit button. This is the order:

1. On **1. Inputs**, choose a Compass export. The app proposes a Research note that goes with it. `uv run python -m mde_spec_agent bench auto` lists the proposed pairs from the terminal, without calling a model.
2. Choose who will read the finished spec, then choose **Live** or **Offline**.
3. Press **See the preview (free, no run is started)**. The page shows the size of the app, the number of model calls, the likely cost (or "USD 0.00 (offline)") and the money left. No run exists yet, and nothing is spent.
4. Read the box "Before you start". It says in words what will happen. Then press **one** button:
   - **Start the offline run (free)**, or
   - **Start the LIVE run (may spend up to USD x)**, where x is the highest the run could cost.
5. The app opens **2. Preview** for the new run.

If the highest possible cost is more than the money left, the app refuses to start the run and says why. An Offline run costs nothing, so it is always the fallback.

The estimate of a build book counts the first writing of every sheet and what is written a second time: thin sheets, the builder's questions, layouts that are too alike, and what the checks at the end send back. Its numbers (`agents/spec/src/mde_spec_agent/views/data/estimate.yaml`) are judgements until a live run is measured. With the price table of 2026-12-25 (the same for both models in it) it says for the example packages USD 0.84 to 1.37 (20 screens, 147 calls, 12 to 51 minutes) and USD 1.19 to 1.94 (30 screens, 202 calls, 15 to 70 minutes); an app of 60 screens comes to USD 2.2 to 3.6 (about 366 calls, 25 to 125 minutes). When the high end passes what is left of USD 5.00, the run is refused.

From the terminal, one run with no model and no money is:

```
uv run python -m mde_spec_agent bench run --input quick-yoga-studio-bengaluru --offline
```

`--input` takes a path, an id from `bench auto`, or `synth:<name>`.

## The structure check (G1.5)

For a big app the run stops at **3. Structure check (G1.5)**, before the detail is written. The page shows the split into releases, and a list of the items to build, with the part each belongs to and its release.

- Each item has a **Move to** choice. The default is "Leave". You can move an item to the first release or to a later release. A move to a later release is your own decision, and the app records it as yours.
- Some items are required by the app stores. They show "Required by the app stores: stays" and cannot be moved.
- **Apply my N moves** applies your moves. The split is worked out again, and the page waits and then opens again by itself.
- **Approve this split** and **Everything in one release** carry the run on.

## The spec review (G2)

**5. Spec review (G2)** starts with a plain-words summary. Read it first. Then read the checks and the decisions.

- **Approve this spec** records your approval against the exact content on the page (its content hash). If the spec changes later, you must approve it again.
- Some checks can fail as blockers. The page then lists them and keeps the Approve button off until you tick **I have read these checks and approve anyway**. The tick is recorded with the approval.
- If the spec is not waiting for approval, or has no content hash yet, the page says so and the button stays off.

After approval, the run page offers **Open the hand-off (mock front end)**. Step **6. Hand-off** has tabs that show what a front-end worker would read for one task, and what a screen must show. It is illustrative, never the final design.

## The build book (an export with a complete package)

An export of agent 1 that holds a `package` becomes a **build book** (what it is: [package page](../packages/spec-agent.md), why: [ADR 0022](../adr/0022-build-book-fixed-and-free-half.md)). Everything runs without a key; then the words are placeholders written by code.

```
uv run python -m mde_spec_agent bench run --input docs/compass/outputs/stand-in-package-medium-bakery.json --offline
```

**The same with a real model** (first run 2027-01-01, a cheap model: about USD 2 and over an hour for the small laundry app; screens were written rich, but the run was stopped for money before the last five screens). Set the launch shell as in "Offline or Live", then leave out `--offline`; the preview says the cost and time before it starts (from measured calls, D-486). Start with the small one:

```
LLM_MODE=live MODEL_ROUTES=claude-haiku-5-5 SPEC_LIVE_BUDGET_USD=5.00 SPEC_TRIPWIRE_USD=4.50 uv run python -m mde_spec_agent bench run --input docs/compass/outputs/stand-in-package-small-moving.json
```

What the builder would refuse and the one repair left open, code settles where the book leaves one answer
(`packages/spec-core/src/mde_spec_core/book/builder_calls.py`), and flags it in the book as `mended`: a button with two
writes gets one server call that does both or nothing; a value only the phone knows (`device_token`) comes from `phone.`;
a time or state of the server's own (`locked_until`) is given back by the call, never sent to it; a value the call does
not take is not sent. Everything else stays a hole, and the builder's `check` stops at it.

Useful additions: `--research <book.json>` (the research book of agent 2), `--only SCR-001,SCR-003` (the backbone and the looks of the whole app, but only these screens), `--from-run <run_id>` (start from an earlier run: only what changed is written again).

```
uv run python -m mde_spec_agent book show <run_id> SCR-003
```

```
uv run python -m mde_spec_agent book why <run_id> SCR-003.send_order
```

```
uv run python -m mde_spec_agent book trace <run_id>
```

`show` prints the book in short, or one sheet or record. `why` says where a line comes from: the package line, the research, or the decision with its reason, and which call wrote it. `trace` prints the run as a tree with times, tokens and cost.

- **The second yes** is a page in the website and in the Bench: the plan in plain words, three looks, the layouts of the main screens, what is still open. From the terminal the run waits at `awaiting_g2`; `POST /api/runs/{id}/g2` with the hash and the look is the yes ([api/spec-agent](../api/spec-agent.md)).
- **A change at the second yes** (an offer taken, a point answered) is written again and costs money in a live run. Both pages say what it would cost and what is left for this run before you press the button. When the high end does not fit, the button is off and the page says why. You can still approve the book as it is.
- **A change that stopped half way** (you stopped it, the money ran out, or something broke) does not cost you the earlier book. Both pages then offer **Go on**, which finishes the change, and **Take the change back**: the book from before the change waits for your yes again, unchanged and with its old hash. Taking back costs nothing. While the change is still being written, stop it first. From a terminal:

```
uv run python -m mde_spec_agent book take-back <run_id>
```

- **What a builder gets** lies in `<run>/book/`: `START.md` first, then `build/plan.json`, and in `build/portions/` the ready text of each worker. A worker needs that one file and nothing else.
- **Settings:** `SPEC_BOOK=off` sends exports with a package the old way. `SPEC_LOOKS_MEMORY=on` also keeps the looks of offline runs in the memory that keeps two apps from looking alike (`auto`: only live runs).
- **A run in which people play the model** (nothing is called, the prompts and checks are the real ones):

```
uv run python -m evals.spec_book.stand_in round --work <folder> --compass <export.json>
```

  It writes the open questions to `<folder>/requests/`, takes the answers from `<folder>/answers/`, and is started again until nothing is pending. `--ahead` does not stop at the first open question: what has no answer is asked and filled with placeholders, so that the questions of later steps can be seen and answered at the same time (D-378). `check` tells which answers do not fit; `carry` takes over answers when only the wording of a prompt changed. Such a book says STAND-IN on every page that a person reads first.

## The second reader (agent 4, Verify)

A book run has the step `book_verify` before the words, the checks and the printing ([what it does](../packages/verify-agent.md)). It writes, in the run folder:

| File | What |
| --- | --- |
| `verify.json` | what is left open; the builder reads it beside `book/` |
| `verify-state.json` | what it found, changed and left; the page of the second yes says it under "Checked by a second reader" |
| `book-before-verify.json` | the records as it got them |

Verify alone, on a copy of a finished book (the source stays as it is, nothing is approved):

```
uv run python -m mde_spec_agent book verify <run_id> --offline
```

Live, on the same money record as every Spec run:

```
LLM_MODE=live MODEL_ROUTES=claude-haiku-5-5 SPEC_LIVE_BUDGET_USD=5.00 SPEC_TRIPWIRE_USD=4.50 uv run python -m mde_spec_agent book verify <run_id>
```

Planted faults, to see what it finds (the copy of a saved book gets six faults; which ones is written to `faults.json`):

```
uv run python -m evals.spec_book.planted_verify <run folder>/book --out <folder>
```

## Saving an output under docs/

A finished run lives in `agents/spec/.runtime/runs/<run_id>/`, which is not in git. To keep a copy where it can be read, run:

```
uv run python -m mde_spec_agent bench export --run <run_id> --label "<input name>"
```

This copies the finished pack, the evidence, the report and a plain README into `docs/spec-agent/outputs/<mock|live>-<date>/<run_id>/`, and rewrites the index `docs/spec-agent/outputs/README.md`. Do not edit that index by hand: the next export rewrites it. Open the run's README first; the pack opens at `pack/INDEX.md`.

- The export refuses (exit code 2) when the run is still going, when the run's mode does not match `--mode`, or when a file of the pack changed after it was assembled.
- The export scans every file with the repository's secret and live-switch checks. A file that hits is not copied, and the command exits with code 1. `--allow-skip` copies the rest and marks the folder "Not complete".
- The saved offline runs and their screenshots are in `docs/spec-agent/outputs/` (see [outputs/README](../spec-agent/outputs/README.md) and [bench-check/README](../spec-agent/outputs/bench-check/README.md)).

To re-check a saved pack at no cost:

```
uv run python -m mde_spec_core check docs/spec-agent/outputs/<folder>/<run_id>/pack
```

## Proof runs (lead or owner only)

The live proof is spent through one controlled script, `scripts/spec_live_proof.py`. It has three stages: `plan` (what each stage would cost, no model), `run <input> [--repeat N]` (live runs, each exported to docs), and `proof` (the proof tools on the saved packs). It checks the booked spend before and after each step, and it refuses a step whose worst case would pass the tripwire. Add `--offline` to any stage to rehearse it with the mock mode. It never reads a key. Read [spec-agent/BUILD-PLAN](../spec-agent/BUILD-PLAN.md) before a live stage: none of the proof gates is passed yet.

## The browser check

The browser check opens the Bench in Google Chrome (the copy already installed on the computer; no browser is downloaded) and does what the owner does, from the first page to the hand-off. It runs offline: no key, no money.

```
uv run --with playwright python agents/spec/tests/e2e/browser_check.py
```

- It checks 84 things (4 on the test fake app and 80 on the real app in offline mode). All 84 passed on 2026-11-15.
- It also checks every main page at phone width (360 px) and desktop width (1280 px), in light and dark, for sideways scrolling. It fails on any console error, page error, dialog or failed request.
- Options: `--target real|fake|both`, `--headed` (you can watch it), `--shots <folder>` (default `docs/spec-agent/outputs/bench-check/`) and `--keep-open`.
- Exit codes: 0 all passed, 1 some check failed, 3 Playwright or Chrome is missing (nothing is claimed then).
- The screenshots and what each one shows are in [bench-check/README](../spec-agent/outputs/bench-check/README.md).

## Troubleshooting

| Symptom | Cause and fix |
| --- | --- |
| The page says "We cannot reach the Spec Bench app" | The app is not running. Run `status`. If it says "not running", run `start`. Then `logs` if it does not come up. |
| `start` says "the app did not come up; see" a log file | Read the end of the log with `logs`. The process log is `agents/spec/.runtime/logs/process.log`. |
| `stop` says "the app did not stop in 15 s" | It is still running. Run `status`, then tell the person who runs the project. |
| The header says "Offline only" although you set `LLM_MODE=live`, or Live will not start | A setting is missing. The Inputs page names it (names only). Set it in the launch shell, then run `restart`. |
| "This will not start" or a refused estimate | The most the run could cost is more than the money left. Choose a smaller input, or run it Offline (free). |
| The meter shows the tripwire was reached | No new step starts; work already started finishes. Choose Offline, or ask the owner about the cap. |
| The meter shows the cap is used up | Nothing that costs money can start. Only the owner can raise the cap. |
| A run ends as "partial" | Its work is saved. Open the run and press **Continue from the last saved point**. |
| A change of a build book ended as "partial" or "failed" | Press **Take the change back** on the run page or on the page of the second yes: the book from before the change waits for your yes again. Or go on with it (only from "partial"). |
| "This run has used the USD 5.00 that one run may spend" | The limit of this one run is reached, also when the period has money left. Start a new run with `--from-run <run_id>`: it takes over what is written and pays only the rest. |
| Approve is off on 5. Spec review | Read the reason on the page. If it names failed checks, read them and tick the acceptance box. |
| A saved report shows `validators ok` false but no failing check name | Reports made before the exporter show an empty by-check field (a bug in the report script, now fixed). The counts are under `counts` in `evidence/self-check.json` of the run folder. `validators.ok` was always right. |
| The spend record and the ledgers disagree | `scripts/spec_spend_check.py` prints both and the higher one, which is the one that counts. The 2026-11-14 notes did not explain the gap ([HANDOFF](../spec-agent/HANDOFF.md), section 4.3). |
| The browser check exits with 3 | Playwright or Chrome is not installed. Nothing was checked. |

## Where things are

| What | Where |
| --- | --- |
| The launcher (start, stop, status, logs) | `scripts/spec_app.py` |
| Port | 8130 (the test fake app uses 8150, `just spec-fake`) |
| PID file | `agents/spec/.runtime/app.pid` |
| Logs | `agents/spec/.runtime/logs/app.log` and `process.log` |
| Run data | `agents/spec/.runtime/` (`SPEC_DATA_DIR` changes it); git-ignored |
| Spend record | `agents/spec/.runtime/spend-record.json`; ledgers under `data/.budget/spec/` |
| Front end | `apps/spec-bench/` (plain JavaScript, no build step) |
| Saved outputs | `docs/spec-agent/outputs/` |
| Browser check | `agents/spec/tests/e2e/browser_check.py` |
| Build state and proof gates | [spec-agent/BUILD-PLAN](../spec-agent/BUILD-PLAN.md) |
