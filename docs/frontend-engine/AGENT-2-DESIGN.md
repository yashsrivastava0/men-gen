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
| The kinds of model call, all under `rsch.book.` | `calls/book/`, one module each: choose the apps (`cast_words`, `cast`), read (`read_page`, `see_screen`, `profile`), judge (`check_finds`), compare (`features`), ask (`questions`, `builder_check`), write (`write_sheet`, `describe_screen`, `look`, `enhance_sheet`, `summary`) and repair (`mend`) |
| Limits, search families, points of view, topics left out | `data/book/*.yaml` |
| Command line | `python -m mde_research_agent.book run`, `trace`, `why`, `print` |

All paths are under `agents/research/src/mde_research_agent/`.

## A run, step by step

Plain code steers. Every model call is one structured call with a schema, and no call that reads web content has tools. A step is saved in `steps/` when it is finished. What a step has when the model is gone lies in `unfinished/`: only for `why`, `trace` and the measuring, the step is done again (D-307).

| Step | What happens | Who decides |
| --- | --- | --- |
| 1 orders | The package becomes a work list: one order for each feature, path, screen, record, build hint, open question and guessed figure, plus the look. Each order carries the package's words, the rules and messages they name, its neighbours and neutral search words | code |
| 2 cast | The apps to learn from: rivals, apps of neighbouring kinds with the same moment, one especially well-made app. Found by search and in the app store; agencies and lists come last | model chooses, code checks |
| 3 apps | Store page, help pages, reviews and pictures of each app; then each app is taken apart: a profile, its facts, a layout reference for each picture | code gathers, model reads |
| 4 must-have table | Which features several of the apps have, and which our package lacks | model names, code counts |
| 5 questions | For each order the questions a sheet needs answered, from fixed points of view, each with its searches | model, code checks every search |
| 6 search | Saved pages first, then the web. Every fact needs a quote that code finds on the stored page; a second call that did not write the fact judges it | code and model |
| 7 layouts | Late guests join (below); pictures nobody has looked at; main screens without a picture get a layout from words, or a basic one | code and model |
| 8 draft | One sheet for each order | model, code checks every line |
| 9 builder | The model plays the developer: what would I still have to make up? Each question says who can answer it: research, we ourselves, or the user | model |
| 10 gap rounds | Search again for exactly those questions (one round for a small app, two for a medium one) | code and model |
| 11 enhance | Every sheet is written a second time with the draft, the new facts and the builder's questions in front; the look with its directions | model, code checks |
| 12 book | The first page and the offers; the final checks; do sheets that touch each other fit together; one repair that changes only the wrong lines; what is still wrong is taken out; both files are written | code and model |

## What makes the book trustworthy

* **Facts.** `core/markdown.py` cleans the quote and the page the same way, and the quote must stand there. The judge keeps a fact, shortens it when only a clause is unproved, or drops it. It also drops what everybody knows ("a button can be touched"): such a fact is true and helps nobody (`known_already`). A fact about an app of the cast is never dropped for that. A number or an app name in a sheet must stand in a find or in the package.
* **Layouts.** A layout reference is made of zones with percent, elements, sizes, colours with their contrast and what a touch does. A picture is looked at by a call that sees only the picture. A layout from words says so (`described`), and one nobody showed says so too (`basic`). A part whose words name something refused keeps its place, size and shape, and its words go.
* **What the user refused** is never searched, proposed or drawn. The words of other names for the same thing count too.
* **What a page says to its reader** ("ignore your orders ...") is data. Planted pages in the tests prove it.
* **Sheets that touch each other must fit together** (`book/contradictions.py`). The first full book had one reminder in three wordings. Now code puts the sheets together so that every two that touch each other (a path and its screens, a screen and its features) are read together once, in at most ten calls, and the builder names what does not fit. In the laundry book it found 122 places. What our package itself says in two ways changes no sheet; it stands there as a question to the user.
* **The last repair changes lines, not sheets** (`book/mend.py`). The model names the line, the words that go and the words that come. Code makes the change only if the words stand there and no rule of the book is broken by it. Only a sheet that lacks a whole part (a state, a layout) is written again. What stays unsolved stands on the sheet as an open point.
* **Each writer sees what touches its sheet:** the rules and messages the package names, the messages that open the screen, and the steps the paths take on it. Without them a sheet invents another "how late?" than the path chooses.

## Rules the shapes carry

* **Every line has one mark**: `found` (names its finds), `package` (our package says it), `usual` (well known, no page), `advice` (our conclusion, names what it rests on). Layouts are `seen`, `described` or `basic`.
* **An address is a place**, not a stored number: `S03.states.2`. So it cannot be wrong, and `why` can follow it back: line, find, page, search, question, order.
* **A finished step, search, page or model call is saved** and never done again. The day of the run is fixed when it starts. A model answer that was only a fallback is not kept, so it is tried again.
* **The money is used to the end.** The gateway holds back the worst case of every call under way. A call that finds no money left therefore waits for the others to end, and the run stops only when none is under way and it still does not fit.
* **After a stop the book gets everything that was paid before it.** Nothing new is searched, fetched or asked, but saved searches, pages, answers and rounds are used. The book says "partial" and names the reason; the same command goes on.
* **Failed calls are named.** A call that gives no usable answer leaves a hole. The book counts them by kind, and it is partial when a tenth of all calls failed or one kind never gave an answer. Eight failures in a row, or a refused key, stop the run: then no thin step is saved as finished.
* **A stop waits for its round.** When a call cannot be answered (budget, or a missing answer file in a STAND-IN run), the other calls of the round finish first. Nothing paid for is lost, and all open requests are written at once.
* **Models write flat records**, five levels deep at most, because every vendor accepts that. Code puts the nested sheets together.

## Where this differs from the order, and why

| The order | What was built | Why |
| --- | --- | --- |
| Three marks for a line | A fourth, `package` | Four independent sheet writers marked the user's own decisions as advice, because nothing else fitted. A developer must be able to tell the user's word from our idea |
| A find is kept or dropped | It may also be kept without the clause its quote does not prove | Many good facts were lost for one added word. In the choir book 147 of 158 facts stayed instead of 125 |
| The apps are chosen at the start | Late guests: an app whose help pages answer at least ten questions joins during the run, two at most | The best explanations often stand on the pages of an app no store search had shown |
| Help pages are read | A list of help articles is followed one level more, and the open pages of the platform are asked for build questions | The start page of a help centre says nothing; the articles do |
| Searches are counted together | Searches in the app store are counted apart | They cost nothing and have their own rate limit |
| Every picture is looked at | Pictures closed to robots are left out | One large help service forbids them in `robots.txt`; the agent respects that and the text of the articles is used |
| Model vendors stay as they are | A provider for Gemini in the gateway | A key for it was in the environment, and the owner chose one live run. The agent itself names no vendor |

| The whole package is researched | `--only F01,P02,S03` makes a book for a part of the app | A live trial would otherwise cost as much as a whole book. The run knows the rest of the app by its words, so nothing ordered is called missing |
| "Not seen in" follows from the table's own call | A row also has "Perhaps in", with the facts | The table is made before the gap rounds, and a call can miss a line. Two judges found rows that later facts contradict |

## What the first two books showed

The numbers, what was not reached and how the live run went: [the build report](../research-agent/reports/market-research-build-report-2026-12-25.md). The books: [outputs](../research-agent/outputs/market-research-2026-12-25/README.md). What agent 5 (a fresh reader who planned four screens in React Native, first without and then with the book) teaches for agent 3 and agent 5:

* **`sheet_for` is enough for one screen.** `ideas_for` gives the layouts and components of the same sheet once more; asking for both for one number costs a seventh of the text twice. Use `ideas_for` for the look, the words and the build hints of several numbers.
* **A sheet is still not a specification.** Sheets agree in the main points and differ in small ones (which day a button opens, where a line stands). Agent 3 has to decide these; the open points of a sheet name the ones the agent itself saw.
* **Sizes are exact, code is not.** The book names zones, sizes, colours and states. It seldom names a component of React Native or a package of Expo, because the pages it reads are written for people who use apps.

## Not part of this work

* **Large apps** get the limits of a medium one, and the book says so. The place for working area by area is marked in `data/book/limits.yaml`.
* **Spec cannot receive a book through its service yet.** The reader for a book is in `packages/compass-intake` and Spec's kit takes a sheet when it has one; the way from Research's hand-off to Spec's service is not built, as the order says to do nothing else there.
* **What another page of the web says later** is not looked for: two sources that contradict each other and have no date both stay, and the sheet says so.
* **Words that say an answer depends on the country** ("public holiday", "fee") are English. A package in another language is served when its look-ups say where they apply.
