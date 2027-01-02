# Steps that need a real model, a Mac or a phone

Cloud sessions have no keys and never get one. What they cannot prove goes here, one row per step, with a command that can be pasted as it is. Who runs it on the Mac deletes the row and writes what came out into the commit message or the page named. Nothing else belongs on this page.

Before a live run: `git pull`, and `just ram` shows that nothing else is running. All commands from the repository's folder.

| Step | Why it needs it | Command | Costs at most |
| --- | --- | --- | --- |
| The harness builds the gym book on free models | whether screens come out at all with a real model | [PHASE-5-REPORT.md](../harness-study/implementation/PHASE-5-REPORT.md), "What is left, in order", step 2 | USD 0 |
| The harness builds the gym book with Claude | the same, and what a screen costs | the same list, step 3 | USD 2.70 |
| Wishes, restore, backend and restart on that app | never seen with a real model | the same list, step 4 | in the sum above |
| The golden plant shop | the harness's own pass list | the same list, step 5 | what is left |
| The phone preview by QR code | needs a phone | [make-an-app.md](../runbooks/make-an-app.md) | USD 0 |
| Verify alone through OpenRouter | no OpenRouter answer has been seen yet | `LLM_MODE=live VERIFY_MODEL_ROUTES=meta-llama/llama-4-maverick just flow verify docs/spec-agent/outputs/stand-in-2026-12-25/run_01MAPJBN8DD3ME1P9J6J4DM8ZH` | about USD 0.20 |
| The harness on a Meta model | its Meta part has only been tested offline | `LLM_MODE=live just flow harness docs/spec-agent/outputs/golden-2027-01-01/plant-shop/book --country IN --currency INR --allow-unverified-hash --model muse-spark-1.3 --max-usd 2` | USD 2 |
| One heavy job at a time, on macOS | the lock was tested on Linux only | start `just check repo` in two terminals: the second says that it waits | USD 0 |
| A book agent 3 writes on Meta passes the harness's `check` | the mends (D-542) are only proven on faults put into a practice book | [make-an-app.md](../runbooks/make-an-app.md), "On Meta", steps 2 and 4 | USD 1.85 |
| The test browser on macOS | since D-541 it is started as a program of its own; that was seen on Linux only | `cd harness && REAL_PROCESSES=1 node_modules/.bin/vitest run --project unit tests/unit/trial` | USD 0 |
