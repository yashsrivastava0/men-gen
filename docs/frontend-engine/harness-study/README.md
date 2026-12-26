# Harness study: Pi, Cline, OpenHands SDK

Done 2026-12-26. **Research only: no harness code, nothing decided.** Read at Pi `9980760`, Cline `9989d14`, OpenHands SDK `a0ff958`.

## Verdict

1. **Build our own harness on Pi as the base.** Copy its small loop and its editing code. Install its model library. Do not take its session or server layers.
2. **Borrow ideas, not code, from the other two.** From Cline: how to recover from bad model answers, and its run queue. From OpenHands: how to stop repeats, the saved event log, and container rules.
3. **The part that makes agent 5 special exists in none of them:** plain code running many workers on one project, each in its own folders; three tries for one fault; looking at phone screens; a version for every change. We write it ourselves.
4. **This will not make the apps beautiful.** None of the three judges how a screen looks. The look test stays a separate step.

Do not mix code from all three into one program. Their message shapes differ, and OpenHands is Python.

## Top things to take

| | Take | From | How |
| --- | --- | --- | --- |
| 1 | The loop, about 2,200 lines, with hooks for all our rules | Pi | copy |
| 2 | The model library: many vendors, caching, cost, fake model | Pi | package, pinned |
| 3 | Editing, output cutting, one write queue per file | Pi | copy, with one fix |
| 4 | "Intent, effect, result" saving and a safe-to-rerun flag per tool | Pi durable | rewrite |
| 5 | Recovery rules for cut-off, unknown and failed answers | Cline | rewrite |
| 6 | Run queue with priority, delayed retry and "you were interrupted" note | Cline | rewrite |
| 7 | Repeat detection numbers, and a check loop: done, try again, stop | OpenHands | rewrite |
| 8 | Numbered events a web page can replay after a reconnect | OpenHands | rewrite |
| 9 | Reviewer answer: checklist in, pass or fail with screenshot out | Cline | rewrite |

**The one fix in number 3:** Pi's editor, when the text does not match exactly, matches loosely and then quietly rewrites quotes, dashes and `…` on those lines. That would change the app's words. We refuse instead and show the real lines.

## Biggest gaps

| Gap | What it means |
| --- | --- |
| Parallel workers with folder ownership | the conductor is all ours, and it is the riskiest part |
| Looking at and tapping a phone app | we still have to choose a driver; not studied |
| Three tries per fault | a small piece, but none has it |
| Shared rate limit, then pause and keep everything | ours |
| Preview for the user (browser, QR on a phone) | not studied |

## Your choices

Each has my pick. You decide.

| | Question | My pick | The other way, and its price |
| --- | --- | --- | --- |
| 1 | **Which base?** | Pi: copy the loop, install its model library | Write our own loop after Cline's design: no Pi dependency, but we also need our own model layer |
| 2 | **Where does the harness live?** | a separate TypeScript project | inside this repository: its rules forbid agent loops and allow model libraries in one package only, so rules would have to change |
| 3 | **Where is the state saved?** | plain files first, like your logs; a database when many customers build at once | Postgres from the first day: safer with many builds, more to set up and debug |
| 4 | **Pi's ready-made crash-safe package?** | copy the idea, not the package | use it: resume on day one, but it is experimental, changes often and has no Postgres store |

## How far to trust this

- Eleven readers, then three checkers who tried to disprove them. I then opened the lines the main recommendations rest on.
- **Nothing was run.** "Likely bug" means likely, from reading.
- **Not studied:** phone drivers (agent-device, Argent, mobile-mcp), Playwright, Expo preview and builds, reading the build book, the ready-made skill packs, the official MCP library, and vendors' own cache documents.
- Each chapter ends with what it did not read and what the checker corrected.

## Coverage of the requirements

Sections of [the requirements page](../OWNER-REQUIREMENTS.md).

| Section | Covered? |
| --- | --- |
| 5 folders, 6 building, context, cache, pause, progress | yes |
| 16 models, 17 tools, 18 skills and MCP | yes |
| 2 size, 4 flow, 11 changes, 12 repair, 13 backend, 14 tests, 15 logs | partly: the harnesses give pieces, the rest is new |
| 3 input from the build book | **no**: none of the three reads such a thing |
| 7 app quality, 8 variety, 9 demo data | **no**: this is the job of the book, the skills and the templates |
| 10 preview | **no**: not studied |
| 1, 19, 20, 21 | not a harness matter |
| 22 open points | answered by the choices above, except the iPhone preview |
| 23 next steps | see below |

## Files

| File | Read it for |
| --- | --- |
| [comparison.md](comparison.md) | the three side by side, need by need |
| [blueprint.md](blueprint.md) | the proposed modules and the first slice |
| [00-needs.md](00-needs.md) | the checklist every reader used |
| [models.md](models.md) | model libraries of all three |
| [pi-engine.md](pi-engine.md), [pi-tools.md](pi-tools.md), [pi-durable.md](pi-durable.md), [pi-server.md](pi-server.md) | Pi in depth |
| [cline-engine.md](cline-engine.md), [cline-tools.md](cline-tools.md), [cline-crews.md](cline-crews.md) | Cline in depth |
| [openhands-engine.md](openhands-engine.md), [openhands-tools.md](openhands-tools.md), [openhands-server.md](openhands-server.md) | OpenHands in depth |

## What comes next

The requirements already give the order: your reference apps and one small real run, then the look test on a phone, then the architecture, then the first experiment. This study is material for the architecture step. The four choices above can wait until then, or you can settle them now.
