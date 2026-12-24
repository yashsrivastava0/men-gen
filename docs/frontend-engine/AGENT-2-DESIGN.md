# Agent 2, Market Research: the design

Agent 2 reads agent 1's package (features, paths, screens, rules, look) and finds, for each of them, how the best apps already solve it. It writes one **research book**: `research_book.json` (schema `research.book.v1`, committed as `agents/research/contracts/research.book.v1.schema.json`) and `research_book.md`, printed from it by code. The reader that counts most is agent 5, which later writes the React Native code: after reading, it should not have to make anything up.

The order for this work is `docs/build-prompts/15-market-research-agent-prompt.md` (D-300). This page says how it is built.

## Learned from others

Read on 2026-12-24, before the design was fixed.

| Source | What we take | What we do differently |
| --- | --- | --- |
| Anthropic, "How we built our multi-agent research system" | An order to a worker needs a goal, a form for the answer, hints on sources and clear borders; without them workers do the same work twice. Start with short, wide searches and narrow down. Fit the effort to the task. Save the plan and go on from the point of an error. Trace everything. One judge call with a scale agreed best with people. Workers preferred pages made for search engines until they were told otherwise | No model steers. The lead there may start more workers and search on without end; here plain code gives out the work, with fixed limits for each size |
| STORM (Stanford) | Asking a model to "ask questions" works badly; questions become good when they come from different points of view. An outline before the text. Each stage can be loaded from its saved result. A cheaper model for asking, a stronger one for writing | Our points of view are fixed (the person, the other side, what goes wrong, the designer, the developer), not found anew for each topic. The outline is agent 1's package |
| Open Deep Research (LangChain) | Different models for reading, researching, tightening and writing | One route name for each job (`fast`, `standard`, `deep`); which model that is stays a setting of the gateway |
| GPT Researcher | Choose the passages of a page that belong to a question before a model reads them: the share of useful passages rose from about half to about three quarters, and unfiltered runs cost far more | We go one step further: every fact needs a quote that code finds on the page |

What none of them does, and why this agent exists: they write a report about a topic. We write a building manual with a sheet for every feature, path and screen, and we ask after every draft what a builder would still have to make up.

## The parts

| Part | Where |
| --- | --- |
| The book: records, marks, addresses | `domain/book.py`, `domain/book_lines.py` |
| Orders, questions, searches, pages, the trace line | `domain/book_work.py` |
| The steps, one file each; their order | `book/`, `book/director.py` |
| What every step shares: run folder, trace, the one door for model calls | `book/run_folder.py`, `book/tracing.py`, `book/ask.py`, `book/context.py` |
| The twelve kinds of model call | `calls/book/`, one module each |
| Limits, search families, points of view, topics left out | `data/book/*.yaml` |
| Command line | `python -m mde_research_agent.book run`, `trace`, `why`, `print` |

All paths are under `agents/research/src/mde_research_agent/`.

## Rules the shapes carry

* **Every line has one mark**: `found` (names its finds), `usual` (well known, no page), `advice` (our conclusion, names what it rests on). Layouts are `seen`, `described` or `basic`.
* **An address is a place**, not a stored number: `S03.states.2`. So it cannot be wrong, and `why` can follow it back: line, find, page, search, question, order.
* **A finished step, search, page or model call is saved** and never done again. The day of the run is fixed when it starts. A model answer that was only a fallback is not kept, so it is tried again.
* **A stop waits for its round.** When a call cannot be answered (budget, or a missing answer file in a STAND-IN run), the other calls of the round finish first. Nothing paid for is lost, and all open requests are written at once.
* **Models write flat records**, five levels deep at most, because every vendor accepts that. Code puts the nested sheets together.
