# How quality is measured

Tests ask "does the code work?". The tools on this page ask "is the result good?". They are in `evals/` and run without a model unless it says so.

`just eval` grades the newest research book and the newest build book ([trace-and-eval](../runbooks/trace-and-eval.md)). Everything else is started by hand with `uv run python -m <module>`; each prints its own help.

## Three ways to get a result to measure

| Way | Words come from | Costs |
| --- | --- | --- |
| practice (`LLM_MODE=mock`) | code. Shows that the steps work, says nothing about quality | nothing |
| **stand-in** | files that a person or an assistant writes, one answer for each real request. Prompts, checks and printer are the real ones | nothing |
| live | the real model | money, lead or owner only ([live-llm-budget](../runbooks/live-llm-budget.md)) |

A stand-in result always says STAND-IN. Never call it proof of what the model does.

## Compass

| Module | Does |
| --- | --- |
| `evals.compass.live_talk` | whole talks from scripts, offline or live |
| `evals.compass.stand_in` | a whole talk with answers from files |
| `evals.run_personas` (in `agents/compass`) | ten invented people, offline; counts questions, guesses, repeats |

## Research

| Module | Does |
| --- | --- |
| `evals.research_book.report` | counts a finished book: finds, sources, quotes, gaps |
| `evals.research_book.judge` | one model call judges a book: true, right sources, complete, deep, useful |
| `evals.research_book.queries` | a fixed list of questions through the real search: how many of the first ten hits are good |
| `evals.research_book.stand_in` | a run with answers from files |

## Spec and Verify: the build book

| Module | Does |
| --- | --- |
| `evals.spec_book.measure` | every number of a run that code can count |
| `evals.spec_book.planted` | 16 faults put into a good book one by one: which do the checks find? |
| `evals.spec_book.planted_verify` | six faults for Verify |
| `evals.spec_book.cases` | small cases with a known answer: `run`, `run --live`, `compare` of two runs |
| `evals.spec_book.judge_book.run` | one model call judges a fair sample of a book |
| `evals.spec_book.five_apps` | five different apps: do they get five different looks? |
| `evals.spec_book.save_looks` | keeps all looks of a run, to compare them |
| `evals.spec_book.stand_in` | a run with answers from files |

First results: [spec-book-stand-in-2026-12-25](reports/spec-book-stand-in-2026-12-25.md).

## Spec packs (the older way, without a book)

`evals/spec` has the proof tools PS-4 to PS-10: planted defects, diversity, freedom and lookup probes, the consumer probe, the ablation, and `report`, which writes one verdict for each. `evals/spec/stand_in.py` is also the base of the other stand-in tools.

## Rules

- Code counts what code can count. A model judges only the rest, never its own work, and sees no names.
- Compare before and after with the same input. One live run decides nothing.
- A prompt change is measured with the small cases before a whole run.
- Raw output stays out of git (`evals/reports/`, `.cache/eval/`). A short result goes to `docs/evals/reports/`.
- Tests of the tools: `uv run pytest evals/spec_book` (or the other folders).
