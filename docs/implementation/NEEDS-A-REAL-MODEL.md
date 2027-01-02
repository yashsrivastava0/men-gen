# Steps that need a real model, a Mac or a phone

Cloud sessions have no keys and never get one. What they cannot prove goes here, one row per step, with a command that can be pasted as it is. Who runs it on the Mac deletes the row and writes what came out into the commit message or the page named. Nothing else belongs on this page.

Before a live run: `git pull`, and `just ram` shows that nothing else is running. All commands from the repository's folder.

| Step | Why it needs it | Command | Costs at most |
| --- | --- | --- | --- |
| One build to its very end on the code of today: screens, both previews, database | the clean run was stopped for money after its 6 screens | in `harness/`: `LLM_MODE=live node src/cli/main.ts build ../docs/spec-agent/outputs/stand-in-2027-01-02/coffee-preorder/book --country IN --currency INR --allow-unverified-hash --max-usd 2.50 --answers yes` | USD 2.50 (1.30 measured) |
| Changes by chat on that app: a text, a colour, a new field, then back | never seen finished with a real model | `LLM_MODE=live node src/cli/main.ts wish kadak-coffee "ask how many spoons of sugar, from 0 to 4, and show it on the order"`, then `restore kadak-coffee v2` | USD 0.15 |
| An app with a sign-in | the laundry build stopped in its shared parts; the cause is fixed | the same `build`, with the folder `uv run python -m mde_spec_agent bench run --input docs/compass/outputs/stand-in-package-small-laundry-room.json --no-research` prints (see make-an-app.md) | USD 2 |
| The golden plant shop, 10 screens | the harness's own pass list | the same `build` with `../docs/spec-agent/outputs/golden-2027-01-01/plant-shop/book` | USD 3 |
| The phone preview by QR code | needs a phone | [make-an-app.md](../runbooks/make-an-app.md) | USD 0 |
| Verify alone through OpenRouter | no OpenRouter answer has been seen yet | `LLM_MODE=live VERIFY_MODEL_ROUTES=meta-llama/llama-4-maverick just flow verify docs/spec-agent/outputs/stand-in-2026-12-25/run_01MAPJBN8DD3ME1P9J6J4DM8ZH` | about USD 0.20 |
| One heavy job at a time, on macOS | the lock was tested on Linux only | start `just check repo` in two terminals: the second says that it waits | USD 0 |
| A book agent 3 writes on Meta passes the harness's `check` | the mends (D-545) are only proven on faults put into a practice book | [make-an-app.md](../runbooks/make-an-app.md), "On Meta", steps 2 and 4 | USD 1.85 |
| The test browser on macOS | since D-544 it is started as a program of its own; that was seen on Linux only | `cd harness && REAL_PROCESSES=1 node_modules/.bin/vitest run --project unit tests/unit/trial` | USD 0 |
