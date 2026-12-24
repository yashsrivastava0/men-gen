# Spec output: Home services, Pune: medium example for the front-end engine (STAND-IN)

This folder is one saved Spec run, copied here so you can read what the engine generates without starting the app. Spec turns an approved Compass Brief (and a Research note, when there is one) into a folder of plain files, the Spec Pack. The pack tells the front-end engine what the app is and does. It never says how the app should look in code.

**STAND-IN.** The engine, its prompts, its checks and its packing are the real ones, but the answers were written by a coding assistant instead of the product's own models (`evals/spec/stand_in.py`). No model API was called and nothing was spent. Read it for what the pack really holds and how big it is; do not read it as proof of how well the product's models write.

| | |
| --- | --- |
| Input | Home services, Pune: medium example for the front-end engine |
| Run id | `run_01MAH07EBM5T12P83XKXMD44XS` |
| Mode | STAND-IN |
| Status | approved at Gate 2: this is the pack that would be handed to the front-end engine |
| Size profile | standard |
| Model calls | 37 (35 clean first try, 2 repaired, 1 fell back to the safe default) |
| Cost | USD 0.0000 |
| The pack | 209 files, about 319,997 tokens, content hash `71ed247e828b98f521cc5f8c733a3864c8fbe7e68b71cc5f9a2a548b4114335b` |
| Checked by | self_check |
| Build tasks | 36 (the biggest reads 32,727 tokens; the budget is 33,000) |
| Started | 2026-12-23T08:28:02.805015+00:00 |

## Open these first

1. `pack/INDEX.md`: the map of the whole pack. Start here.
2. `pack/screens/`: one file per screen, what is on it and what each button does.
3. `pack/contract/`: the operations, resources, events and who may do what.
4. `evidence/self-check.json`: what the engine checked on its own work and what it flagged.
5. `pack/build/build-plan.json`: the build tasks the front-end engine would follow, in waves.

## What the checks said

The engine's own validators: did NOT pass (14 blocker, 4 info, 41 warning).
Which validators spoke: V-04 (13), V-05 (9), V-07 (14), V-19 (1), V-36 (4), V-37 (11), V-45 (7).

## What is in this folder

| Path | What it is |
| --- | --- |
| `pack/INDEX.md` | the map of the whole pack: what each folder holds and what to read first |
| `pack/AGENTS.md` | the short instructions the front-end engine reads before anything else |
| `pack/screens/` | one file per screen: what is on it, what each button does, each state, the copy |
| `pack/modules/` | one file per module: the screens that belong together and their stories |
| `pack/contract/` | the contract: operations (API), resources, events, who may do what, components |
| `pack/data-model/` | the data: entities, fields, statuses, who sees what |
| `pack/global/` | app-wide files: roles, navigation, routes, rules, glossary, design direction, copy |
| `pack/apps/` | one short file per app in the program |
| `pack/build/build-plan.json` | the build tasks, in waves, with what each task reads |
| `pack/prefix.bundle.md` | the shared reading every build task starts with |
| `pack/MANIFEST.json` | the list of every file here with its hash and size in tokens |
| `pack/index.json` | the same map as INDEX.md, for programs |
| `evidence/` | the engine's self-check, the Verify result when Verify ran, the Gate 2 summary |
| `graph.json` | the full reference graph the pack was written from (every id and link) |
| `run.json` | the run record: steps done, gates, flags, estimate |
| `report.json` | calls, repairs and cost by kind of call (`scripts/spec_run_report.py`) |
| `summary.json` | the same numbers in one small file |

Left out on purpose: the run's checkpoints, its event log and its input file. They stay in the run folder under `agents/spec/.runtime/runs/`, which is not in git.

## Check it yourself

```
uv run python -m mde_spec_core check docs/spec-agent/outputs/stand-in-2026-12-23/run_01MAH07EBM5T12P83XKXMD44XS/pack
```

That runs the pack linter and the spec check (it finds `graph.json` beside the pack). It costs nothing and calls no model. It prints `RESULT: OK` when nothing blocks.

The saving script is `scripts/spec_export_outputs.py` (or `python -m mde_spec_agent bench export`). Everything here is a copy: the pack's bytes are exactly the bytes the engine wrote.
