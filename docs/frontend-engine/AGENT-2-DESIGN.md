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


## 4. The twelve model calls

Every call has a version, a schema, a mock for the tests and a fallback that leaves out instead of inventing. The engine names a strength, never a model.

| Call `rsch.book.*` | Strength | What it decides | When it gives nothing |
| --- | --- | --- | --- |
| `cast` (plan, choose) | standard | Which apps to look at, and the reserves | The apps the package names, then what the store found |
| `profile` | standard | What an app does well and badly, what its users praise and hate | The finds as they are |
| `features` | standard | Which found functions are the same thing, and which of ours they match | Same words are the same thing |
| `questions` | standard | What to ask for each order, from five points of view, and what to type | Questions from the package's own words |
| `read_page` | fast | Which sentences of a page answer an open question, with the quote | No finds from this page |
| `see_screen` | standard | What a picture or a passage shows, as a layout | No reference; the sheet says so |
| `check_finds` | standard | Whether the quote really says the fact, and which order it helps | A find nobody checked stays with its proven quote, but thin: it answers no question, and the gaps count it (D-312) |
| `write_sheet` | deep | The first draft of a sheet | The finds, printed under their order |
| `builder_check` | standard | What somebody who builds it would have to make up | No questions, no gap round for them |
| `enhance_sheet` | deep | The final sheet, after the gap round | The draft stays |
| `look` | deep | Three or four complete directions | No directions, and the book is marked partial |
| `summary` | standard | One page to start with, and offers | Empty, and the gaps say so |

Code judges every answer. A quote has to stand on the stored page, letter by letter. A figure or the name of an app in a "found" line has to stand in its finds or in the package. What the user refused appears nowhere. The contrast of every colour pair is calculated. A typeface has to be free and to write every script of the app. What breaks a rule goes back once, with the problem in words; what is still wrong is taken out and named in the book's gaps.

## 5. Limits, a stop, and going on

**Changed 2026-12-31 (D-467):** limits are now by size (small 150 searches and 250 pages, medium 360 and 550, large from 600 and 900 and scaled by features, paths and screens), main screens are no longer capped at 9, a sheet is short only for a plain screen or an ordinary feature the user did not ask for, and screen sheets carry rules, data, pictures and how good apps do it. The text below is the design as first built. All limits are numbers in `data/book/limits.yaml`; `--set` changes one for a run. Small: 5 apps, 120 searches and 20 more for holes, 200 pages, 40 pictures, one gap round. Medium: 8 apps, 300 and 20 searches, 480 pages, 90 pictures, two gap rounds. A large app takes the medium limits and says so; `areas_of` in `book/orders.py` is the place where it will be cut into areas.

- **Every search, page and picture is stored once,** under its address, before anything reads it. **Every finished call is stored** under the hash of its request. **Every step is stored** when it is complete.
- The same command on the same folder goes on where it stopped: nothing is searched or paid for twice.
- What failed for a reason that passes by itself (no answer in time, too many requests) is asked for once more, at a later step or when the run goes on. A page that is gone or closed to readers is not.
- The day of the run is fixed at its start, so that a stored answer still fits its request on the next day.
- **One thing changed in the package:** `--from-run` keeps every sheet whose order has the same stamp and runs only the new and changed ones. The stamp also holds the languages of the app and, where the answer depends on it, its place.
- **A service is down:** the next one takes over. When none is left, the run writes the book from what it has and names each question that no search went out for.
- **No model key:** the run stops with a clear message; what was searched and read stays.

## 6. Proof without a model key: STAND-IN

`evals/research_book/stand_in.py` puts files in the place of the model. The run writes every request to `<work>/requests/`, ends, and goes on when the answers lie in `<work>/answers/`. Subagents wrote the answers. They saw only the request, had no web and no repository, and their answers went through the same schema and the same checks as a model's. What this shows: the steps, the prompts, the checks and the limits work on real searches and real pages. What it does not show: how well a cheap model writes, and what a run costs.

## 7. Where the build left the prompt, or made it more exact

| Point | What was done | Why |
| --- | --- | --- |
| Branch | Built on `claude/festive-dijkstra-88xua2` | The branch this session was given |
| Spec | `kit/research.py` reads sheets through `sheet_for`; besides, Spec's file lookup knows the new file name | Without the second it never finds a book. Nothing else in Spec changed |
| Main screens | Found by code: bottom bar, first screen, or on the path of a must-have | A rule that can be checked |
| Guessed figures | Answered in the sheet they belong to | One place to read |
| Sizes and colours of our own proposals | Need no source | They are design, not facts. Everything else is checked |
| Reserves in the cast | The cast names up to three more apps. One takes the place of an app about which hardly a page can be read | The first real run chose two apps with one page each |
| Help pages of apps outside the cast | Give a layout reference where a main screen lacks a second app | In the laundry run one rival showed everything, the others nearly nothing |
| Pictures | Only 60 percent are used when the apps are taken apart | The pages of the exact questions show better screens |
| Screens first | The final screen sheets are written before the features and paths, which then take over what the screens do and say | Most of the developer's last questions were contradictions between the two |
| Last questions | What the developer still asks after the last pass stands in the sheet as an open point, with a safe answer to build with until agent 3 has decided. Code replaces a place like `F05 states[6]` by the name of that entry | Hiding them would help nobody, and a question without an answer stops the developer |
| Content and hints | Written after the final screens, with what those do and say beside them | Three of the five contradictions agent 5 still met in book A came from there. Written again this way for three screens: 5 contradictions instead of 16 |
| Which look counts | The first direction, until the owner has chosen; where a look and the sheet of a screen differ in place, order or words, the sheet wins | Agent 5 stood before four looks and none chosen |
| House rules | `data/book/house.yaml`: what is usual on every page of any app (how long it waits, what it says when no answer comes, when a button is grey). They hold where the package is silent; every writer gets them, and they stand in the book and with every screen a later agent reads | The sheets are written side by side. Without the list four writers settled the same thing in four ways or left it open |
| Samples | Next to real entries the book has complete sample rows made by us and marked so (a booking, a code, a closed day) | No web page shows what the app itself makes, and a developer needs something to fill the first version with |
| Manuals | An address of an old version is read in its current one (`pages.yaml`, `current`) | A search finds the page for v43 as easily as today's; 14 pages of runs A and B went to old versions |
| Links | A page that its own site no longer has is not used, also when the reader still holds a copy. At the end every link is opened once and a dead one is named | 2 of 20 random links of the first book were dead |

## 8. What the runs showed

The books and every number are in [the outputs of 2026-12-25](../research-agent/outputs/stand-in-2026-12-25-book/README.md). In short:

| Question | Answer |
| --- | --- |
| Are the finds useful? | 33 of 50 random ones, 66% (the old agent: 19%), judged by somebody who had written none of it |
| Do "found" lines say what their source says? | 58 of 60; the other two add one detail or drop one condition |
| Can agent 5 build from it? | It planned four main screens of the small app twice. Without the book it had to make up 41 things, 6 of them big; with the book 21, 1 of them big |
| Does the second search pay? | In A the developer had 10 questions the web can answer, then 2. In B 6, then 4: not the half that was the goal. Most questions are not for the web but for whoever writes the specification |
| Does it stop and go on? | A real run was killed after 40 searches and 12 pages and went on without repeating one |
| Does the place matter only where it should? | The same package for Greece and for Brazil: 38 of 50 searches were the same |

What it taught, and what was changed for it: sheets written side by side cannot agree among themselves (house rules, screens first); a reviewer with fresh eyes found twelve faults that 3,700 green tests had not (D-312); the last check is as dangerous as useful, because it takes lines out (it had cut good layouts, open points and names, all found by reading what it removed).

**Still weak:** two parallel sheets can still name one moment in two ways; what the developer finds of it stands as an open point. A layout reference shows a second app only where help pages or stores have pictures of it (3 of 6 main screens in A). Texts in other languages are proposals that a native speaker has to read. Colours, sizes and safe answers are the agent's own proposals. No real model has answered one of the twelve calls yet.
