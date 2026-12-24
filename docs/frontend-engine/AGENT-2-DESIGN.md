# Agent 2, Market Research: how it works

Built from [prompt 15](../build-prompts/15-market-research-agent-prompt.md) (D-300), which stays the authority on *what*. This page says *how* it was built, what was taken from others, and where the build left the prompt. The decision record is [ADR 0021](../adr/0021-research-book-and-pictures.md); how to run it is in the [runbook](../runbooks/research-agent.md).

## 1. In one minute

Agent 1 hands over a package: features, paths, screens, rules, look. Agent 2 finds out how the best apps already solve exactly that and writes one **research book**: `research_book.json`, and `research_book.md` printed from it by code. It has a numbered sheet for every feature, path and screen, layout references exact enough to draw from, complete look directions, real content and build hints. Only later agents read it. The front-end engine counts most.

The measure: *can somebody who writes this screen in React Native work from the sheet without making things up?*

Plain code steers. Every model call is one structured call with a schema, a mock and a fallback that never invents. Every loop has a fixed limit. There is no agent framework.

## 2. What was taken from others, and what was left

| Source | Taken | Left |
| --- | --- | --- |
| [Anthropic, multi-agent research system](https://www.anthropic.com/engineering/multi-agent-research-system) | A written order for each piece of work (goal, form of the answer, which sources, limits). Effort by size. First wide to find the names, then narrow. Work side by side. The plan and every step are saved, so a run goes on after a stop. A full trace. About 20 cases and one judge call to measure. First-hand sources before content farms | Agents that run freely with tools in a loop. Here code decides what is searched next; the model only proposes |
| [STORM, Stanford](https://github.com/stanford-oval/storm) | Good questions are the core: look at similar things first (the cast and its must-haves), then ask from five points of view. A plan before the writing, a last pass that enhances | The simulated conversation between a writer and an expert: a book sheet needs facts with quotes, not a talk |
| [Open Deep Research, LangChain](https://github.com/langchain-ai/open_deep_research) | Different strengths for different jobs: `fast` reads pages, `standard` chooses and checks, `deep` writes | LangChain and LangGraph, and its supervisor that may start more researchers by itself |
| [GPT Researcher](https://github.com/assafelovic/gpt-researcher) | Planner, gatherers, publisher as separate parts. The source stays attached to every note, from the page to the printed line | Its agent framework, and reports written from summaries of summaries |

## 3. The parts

```text
package ─► orders ─► cast ─► apps taken apart ─► must-haves ─► questions ─► search, read, check
                                   │ page pool                                     │
                                   └────────► pictures ─► layout references        ▼
book ◄─ checks, one repair ◄─ summary ◄─ look ◄─ enhance ◄─ gap round ◄─ builder's questions ◄─ drafts
```

All paths are under `agents/research/src/mde_research_agent/`.

| Part | Files | What it does |
| --- | --- | --- |
| Package | `intake/pack.py`, `pack_cards.py` | Reads all 14 parts, tolerant. A *card* prints one record with everything it points to; it never holds the user's own sentences or the name of the app |
| Shapes | `domain/book.py`, `domain/book_run.py` | The book, and what a run works with |
| Frame | `book/setup.py`, `context.py`, `steps.py`, `trace.py`, `limits.py` | Opens a run, makes every model call, saves every step and every finished call, writes `trace.jsonl` |
| Pool | `book/pool.py` | Every search, page and picture once, on disk. The last gate before anything leaves: private terms, the user's own words and refused features are not sent |
| Steering | `book/director.py`, `orders.py`, `cast.py`, `apps.py`, `must_haves.py`, `questions.py`, `reading.py`, `finds.py` | Steps 1 to 7 and the gap round |
| Writing | `book/sheets.py`, `look.py`, `checks.py` | Steps 8, 9, 11 and 12 |
| Pictures | `book/layouts.py`, `packages/llm-gateway` | Chooses pictures, reads them, writes layout references |
| Reading back | `book/printer.py`, `why.py`, `cli.py` | The `.md`, the trail from a line back to its search, the commands |
| Lists and texts | `data/book/*.yaml` | Limits, search families, kinds of pages, typefaces, checks, words of the printer |

