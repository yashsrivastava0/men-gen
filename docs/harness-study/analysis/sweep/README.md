# The full sweep of Pi, Cline and the OpenHands SDK

2026-12-26. Every source file of the three code bases was put on one of 23 reading lists, one reader each. **Research only: nothing was run.** Commits: Pi `9980760`, Cline `9989d14`, OpenHands SDK `a0ff958`.

## How deep it went

8,056 files, 1.8 million lines. Every file has a row in a ledger (`.tsv`) with what it is and how far it was read.

| Depth | Files | Share |
| --- | --- | --- |
| Read in full | 1,822 | 23% |
| Skimmed | 1,168 | 14% |
| **Judged by name and first lines only** | **5,066** | **63%** |

The last group is mostly screens (terminal, web, editor), tests, documents, generated files and examples. A thing hidden in one of them could have been missed.

## The 23 reports

| Report | Covers |
| --- | --- |
| [P01](P01.md), [P02](P02.md) | Pi coding agent: core; run modes, extensions, docs |
| [P03](P03.md), [P04](P04.md), [P05](P05.md) | Pi: durable tasks and loop; model library and MCP; `chord` |
| [P06](P06.md) | Pi: remote machines, terminal, scripts |
| [P07](P07.md), [P08](P08.md), [P09](P09.md) | Pi Roam server app: core; logic plugins; web plugins |
| [C01](C01.md), [C02](C02.md), [C03](C03.md) | Cline core: runtime; tools and context; hub, cron, tasks |
| [C04](C04.md), [C05](C05.md) | Cline: agent loop and model layer; command line app |
| [C06](C06.md), [C07](C07.md), [C08](C08.md) | Cline: VS Code engine; its interface; hub app, examples, evals |
| [O01](O01.md), [O02](O02.md) | OpenHands SDK: agent and context; models, tools, rest |
| [O03](O03.md), [O04](O04.md) | OpenHands: agent server; tools and workspaces |
| [O05](O05.md), [O06](O06.md) | OpenHands: repository and skills; TypeScript client and examples |

## What it changed

**The verdict stands:** our own harness, Pi's loop and model library as the base, ideas from the other two. Nothing in any of them does parallel workers on one app, phone screens, or design quality.

**What it added** is in [the design](../architecture.md): a gate that moves only checked files into the running app, "did not run" is not a pass, picture handling, guards on a worker's shell and git, and how a worker ends.

## Corrections to the first study

As the readers reported them; I did not re-check each. The older pages are left as they were.

| Page | It says or implies | Reported instead | By |
| --- | --- | --- | --- |
| `cline-crews.md` 6.6 | the review report may lack a screenshot | the tool re-checks and rejects that; only a made-up picture ID passes | C02, C04 |
| `cline-crews.md` | exit code 1 on failure | a give-up after repeated mistakes exits 0 | C05 |
| `cline-crews.md` | a lost job can be claimed again | with no cap on attempts | C03 |
| `cline-tools.md` 6.3 | edited files are added to the summary | not for `apply_patch` | C02 |
| `cline-engine.md` | we would add a message sequence number | the VS Code app already has one | C06 |
| `models.md` | OpenHands' output cap is the model's maximum | at most 16,384 when unset | O02 |
| `models.md` | Cline's Claude cache mark follows the chat | it stays behind during tool loops | C04 |
| `models.md` | a server's "wait" is honoured | not for Gemini | P04 |
| `openhands-tools.md` | the stop hook is a ready gate | it passes work when the check times out or crashes | O05 |
| `pi-durable.md` | the daemon kills the process groups it started after 30 s of silence | only those of commands still running; finished commands' background jobs survive | P06 |
| `blueprint.md` | refuse a file that does not parse | also check imported names exist, and runtime errors | P05, P08 |

`blueprint.md` is replaced by [architecture.md](../architecture.md) and [pipeline.md](../pipeline.md).
