# Prompt 15: build agent 2, the Market Research agent, end to end

You are the lead engineer of this session in the `men-gen` repo (Mobigen, an AI mobile-app builder). Build agent 2, **Market Research**, completely: working, really searching the web, traced, measured and tested. I am the owner. **By sending this prompt I approve the design below (D-300).** Work on your own, do not stop to ask me questions, and finish with tested code that is pushed.

You run in a cloud session. There is a key for the search service **Keenable** (in the environment, as `keenable=...`; section 2) and **no key for any AI model**. Section 9 says how you still prove the whole agent.

## 1. What agent 2 is

Agent 1 (Compass) talks to the user and writes a package: features, screens, paths, rules, look. Agent 2 finds out **how the best apps already solve exactly that**, feature by feature, path by path and screen by screen, and writes one detailed **research book**.

It exists only for the agents after it. Nobody else reads the book.

| Agent | What it takes from the book |
| --- | --- |
| 3 Spec | the sheet of the feature, path or screen it is writing: usual rules, states, what goes wrong |
| 4 Verify | refusals, offers, sources |
| **5 Front-end engine (later). It writes the React Native code, so it counts most** | layouts, looks, component options, real content and build hints, **word for word**, as ideas it is free to improve |

**The measure of everything you build:** can somebody who writes this screen in React Native work from the sheet without making things up?

**Extend `agents/research`, do not start again.** It already reads pages, checks quotes by code, limits spending, streams events and has a console. It looks in the wrong direction: in a sample of 68 facts 13 were useful, about half of all facts were about payment providers, platform rules and law, and none about how similar apps look. A finished plan cited 3 of 209 finds.

## 2. Start

1. `git fetch origin --tags`. Start from `origin/feat/combined-work`; agent 1 is built there. If your environment gives you a branch of its own, base it on that and tell me its name at the end. Create no other branch, never touch `main` or `claude/pensive-davinci-ux3tv0`, never force-push, never edit `agents/compass`.
2. `uv sync --all-packages`.
3. **Check the network first:** `curl -s -o /dev/null -w "%{http_code}" https://help.hinge.co` and the same for `https://itunes.apple.com/search?term=laundry&entity=software` and `https://api.keenable.ai`. If the environment blocks them, tell me in one message to set "Network access" to "Full", and go on with everything that works offline.
4. **The Keenable key.** I put it into the environment of this cloud session in this form, with a small-letter name and nothing else (the value here is made up):

   ```
   keenable=demo-value-not-real
   ```

   So the name of the variable is **`keenable`**, not `KEENABLE_API_KEY`. The agent must accept both names; if both are set, `KEENABLE_API_KEY` wins. Do this now:
   - Is it there? Answer yes or no only: `python3 -c "import os; print(any(os.environ.get(n,'').strip() for n in ('KEENABLE_API_KEY','keenable')))"`. Never run `env`, `printenv` or `echo` on it. Never write the value into a file, a command, a log, a brief for a subagent or a commit.
   - Does it work? One real search from Python that reads the key from the environment and prints only the status and the number of hits.
   - `200`: go on. `401` with `invalid_api_key`: the key is wrong or still a placeholder. Tell me in one line, use the keyless address (section 6.1) and go on with the whole job. Do not stop for it and do not try the wrong key again.
5. Read in this order: `CLAUDE.md`; the first banner of `docs/implementation/CURRENT_STATE.md`; `docs/compass/outputs/stand-in-package-small-laundry-room.md` (a real input, printed) and its `.json`; `docs/packages/compass.md`; `agents/research/README.md`; `docs/frontend-engine/CONTEXT-MAP.md` sections 2 to 5 (what agent 5 needs); `docs/frontend-engine/examples/target-format/IDEAS-dating.md`; `docs/research-agent/spec-contract.md`; `docs/status/context-audit-2026-12-22/research.md`; `docs/ai/skills/add-llm-call/SKILL.md`; `docs/implementation/AGENT_PROTOCOL.md`.
6. Baseline, numbers written down: `uv run pytest agents/research packages/compass-intake -m "not integration and not live" -q`, `uv run ruff check .`, `uv run pyright agents/research`, `uv run lint-imports --cache-dir .cache/import-linter`.
7. Tag `pre/market-research-<yyyymmdd-hhmm>` and push the tag.

## 3. Learn from others first

Read these four before you design. Write half a page into the design document about what you took and what you left.

| Source | Take | Leave |
| --- | --- | --- |
| [Anthropic, How we built our multi-agent research system](https://www.anthropic.com/engineering/multi-agent-research-system) | clear orders for each worker (goal, form of the answer, sources, limits); effort by size; wide first, then narrow; workers side by side; the plan is saved, a run can be resumed; full tracing; start measuring with about 20 cases; one judge call with a score from 0 to 1 and pass or fail; prefer first-hand sources to content farms | free-running agents that use tools in a loop |
| [STORM, Stanford](https://github.com/stanford-oval/storm) | good questions are the core: first look at similar things, then ask from **several points of view**; outline before writing; a last polishing step | the simulated conversation |
| [Open Deep Research, LangChain](https://github.com/langchain-ai/open_deep_research) | different model strengths for reading, compressing and writing | LangChain and LangGraph |
| [GPT Researcher](https://github.com/assafelovic/gpt-researcher) | planner, gatherers, publisher; the source stays attached to every note | its agent framework |

Our form: **plain code steers, every model call is one structured call with a schema.** No agent framework, no loops without a fixed limit.

## 4. How a run goes

| # | Step | Who | What comes out |
| --- | --- | --- | --- |
| 1 | **Orders.** Read the package. One order for every feature, path and screen, plus the look, the content, the build hints, every guessed figure and every "please look up" | code | work list, stop-list |
| 2 | **Cast.** Search wide: store search, "app for ..." searches, the app the user likes. Choose direct rivals, leaders of the category, and **neighbours**: apps from other categories that solve one of our moments best | code + model | 5 apps (small), 8 (medium), each with the reason |
| 3 | **Take each app apart as a whole:** index of its help centre, the main help pages, store page, reviews, design stories, pictures of its screens | code + model | app profiles, feature list per app, layout references, a pool of read pages |
| 4 | **Must-have check.** Group the features of all apps, count by code: "seen in 4 of 5 apps". Compare with our package: there, refused, missing | model + code | must-have, common, special; candidates for offers |
| 5 | **Questions.** For each order, from five points of view: the person using it, the person on the other side, somebody for whom it goes wrong, the designer, the developer who builds it. Each question becomes 2 or 3 searches | model, checked by code | questions with searches |
| 6 | **Search and read,** many orders side by side. First look into the pool of pages already read, then search | code + model | finds: one fact, one quote, one page |
| 7 | **Check each find.** Code: is the quote on the page, are the numbers in the quote, is it refused? Model: is it about this kind of app **and** this question? | code + model | good finds; the others are dropped with the reason |
| 8 | **First draft** of every sheet | model | draft |
| 9 | **Play agent 5.** For each sheet: "What would I still have to make up to build this?" At most 6 questions. Each is marked: research can answer it, or it belongs to agent 3 or the user | model | questions for the gap round; open points |
| 10 | **Gap round.** Search again with the names and words learned so far. Small 1 round, medium up to 2 | code + model | more finds |
| 11 | **Enhance.** Write every sheet again with the new finds: deeper, compared across apps, connected with its neighbours, exact numbers and words instead of "easy" and "modern" | model | final sheets |
| 12 | **Final checks, one repair, print** | code | the book |

A round that brings almost nothing new ends the searching. Whatever stays empty says "not found" with the searches that were tried.

**Enhancing may deepen, compare, connect and conclude. It may never invent a fact, a source or a number.** Code proves it: every number and every name of an app in a sheet must stand in one of its finds or in the package.

## 5. The book

One result: `research_book.json` (schema `research.book.v1`, numbered records). `research_book.md` is printed from it by code. Nothing is written twice.

**Numbers.** A sheet carries the number of the package it belongs to (`F07`, `S03`, `P02`; take ids as they are and never assume their form). New records: X app, K find, Y layout reference, D look direction, J content, H build hint, E offer, Z not found, Q source page.

**Marks.** Every line has exactly one:

| Mark | Means |
| --- | --- |
| **Found** | read on a page; has find ids, link and date |
| **Usual** | well known for this kind of app, no page found. Needed: in a test 8 of 34 basic features stood on no web page |
| **Our advice** | our conclusion; names the finds it rests on |

Layouts have their own three: **Seen** (from a picture), **Described** (from text), **Basic structure** (own thinking; say so, and never pass it off as somebody's app).

**The parts**

1. **Summary:** the five things that matter most for building this app.
2. **App profiles (X):** kind (rival, leader, neighbour), why chosen, main menu, main screens, main path step by step, look, words it uses, what people praise and hate with counts from reviews, limits and figures.
3. **Must-have table:** feature, seen in how many apps, our state (there, refused, missing).
4. **Feature sheets:** how 2 to 4 apps do it, one by one; steps; every state; limits and figures; special cases; what goes wrong and what people complain about; what the other side sees; what our package leaves open; advice.
5. **Journey sheets:** every step with what the person does, wants and fears; where people give up; every "what if" with the way out; messages on the way; **proposed user stories** with "done when" (agent 3 makes them final).
6. **Screen sheets.** Main screens in full: the first question the person has; content in order of importance; every button with its states and what follows; empty, loading, failed, no internet, full, too late; filter and sort; component options with when each fits; layout references from at least two apps; then **2 or 3 layouts for our screen** in the user's chosen style. Ordinary screens (settings, help) get a short sheet.
7. **The look:** what all do, what nobody does, then 3 or 4 **complete** directions: idea in one sentence, colour roles in light and dark, free typefaces that have every script the app needs, shapes, density, pictures, icons, components, motion. The user's chosen style and colours are the frame. Only when the package says the user left it to us are the colours open too. Code checks contrast (at least 4.5 to 1 for text). Never mix parts of two directions.
8. **Real content:** for the things the app keeps: real lists, names, usual figures with range and number of sources, longest texts, hard cases, words people really use, in the languages of the app.
9. **Build hints:** for each special part of this app (map, chat, swipe, calendar, camera ...): what Expo / React Native offers, whether it runs in Expo Go or needs a development build, known problems, official link, date read. A hint, never a fixed version.
10. **Offers and warnings:** at most 8 features the user may add, with the reason; guesses of the package that look wrong, with the evidence; contradictions between sources; not found.
11. **Sources.**

### 5.1 Layout references: the part that must not be thin

A rough skeleton ("photo on top, buttons below") is useless and pulls the result down. A layout reference is so exact that somebody could draw the screen without seeing it. We hand on **text only, never pictures**.

It holds: app, screen, date, mark; the zones from top to bottom with their share of the height; every component with place, size relative to the screen, shape, content; what is fixed and what scrolls; what lies above what; what a tap or swipe does and what comes next; colours by role; sizes and weight of text; density and spacing; states; what is good about it; what we must **not** take (their logo, their own icons, their texts, anything the user refused).

Example, made by hand from the pictures in [Hinge's help article](https://help.hinge.co/hc/en-us/articles/36311592824595-Discover-Feed). This is the depth I want:

> **Y01 Hinge, Discover, Seen, 2026-12-25.** One person at a time, scrolls.
> **Top, 8 to 12% of the height:** filter icon, then outlined pill buttons (Age, Height, Dating Intention) that run off the right edge, so one sees that the row scrolls.
> **Name row, about 18%:** large bold name with a badge; small line below. Right: undo arrow, grey while unusable, and three dots (remove, report).
> **Photo, 24 to 66%:** square, about 90% of the width, softly rounded. Inside it, bottom right, a round white button with a heart, about 12% of the width.
> **Next card, from 67%:** an answer of the person, cut off by the bottom bar, so one sees that there is more.
> **Floating above the content, bottom left:** a round white X, about 17% of the width, always in reach of the thumb.
> **Bottom bar, last 10%:** black, five icons without words, small numbers on two of them, the last one is the own photo.
> **Colours:** white ground, black text and bar, purple only for small accents.
> **After a tap on the heart:** the photo stays, a comment field and "Send Like" appear under it with the keyboard; then one large heart alone on white; then the next person. After the X: one large X on white.
> **Good:** each photo and each answer can be liked on its own; the two decisions lie far apart. **Not to take:** the heart and X drawings, the bar with an H.

**Where the pictures come from:** help articles first (they show real screens and the steps between them), then store pictures. Of 12 store pictures I looked at, 6 showed a full screen, 3 a part, 3 were adverts; let the model say which, and skip adverts. Searching for layouts described in text found no positions at all, so the pictures are the way. Empty, failed and "too late" states are almost never in pictures: take them from help texts. The picture itself is read, described and forgotten: it is not in the book, and git never holds one.

## 6. Searching

**The rule: first wide to find the names, then a name and one exact action, in the words the page itself would use.** One question per search, 2 or 3 wordings per question, new names and words from read pages become the next searches.

Tested on 2026-12-25:

| Query | What came |
| --- | --- |
| old agent: "cancellations rules fees limits <city> <country>" for a yoga studio | 0 of 8 fit, all about trains and flights |
| "yoga studio late cancellation policy class pack credit returned hours before class" | 8 of 8 fit |
| old: "yoga studio app booking screen sections components states" | 0 of 15 were help pages |
| "class details page shows instructor spots left book now join waitlist help" | 10 of 17 |
| old: "yoga studio software payment object fields status requirements" | 2 of 18 |
| "where do I see how many classes are left on my pass help" | 13 of 17 |
| "dating app features requirements screens user flow" | mostly adverts of app agencies |
| "Hinge help Discover feed skip a profile undo like a photo" | the exact help page first |
| "laundry room booking app shared building residents book machine slot" | nine real laundry apps in ten hits: this is how the cast is found |

**Search families** (as data, each with patterns and the kind of page it wants): names; help centre; rule with its unit; what goes wrong and complaints; store reviews; design story or redesign; pictures of a screen; content list; official Expo or library page. Prefer help centres, store pages, the maker's own pages and people with experience. Rank app agencies ("how to build an app like"), listicles and template shops last.

**Country and language come from the package. There is no default country.** Do not make the agent centred on India or any other place: not in code, prompts, data, examples or tests. Many saved examples in this repo are Indian because of old test users; that means nothing. Put the place into a query only when the answer depends on it (prices, holidays, words). When the package leaves the country open, search worldwide. The best app for a feature may come from anywhere.

**Never in a search:** the user's own sentences, the name of their app (`core/privacy.py` does this today). **Never searched and never offered:** what the package lists as refused, not picked or not possible (`core/refused.py`).

**Left out of the book:** comparing payment providers, law, privacy, security, market size. One exception: a "please look up" of the package is always answered, shortly.

### 6.1 Keenable, checked on 2026-12-25

- Search: `POST https://api.keenable.ai/v1/search`, header `X-API-Key`. Body: `query`, `max_results` (1 to 50), `site`, `exclude_domains`, `published_after`, `snippet_max_length` (180 to 10,000), `objective` (up to 1,000 characters, helps the ranking: give it the question). Answer: `results[]` with `title`, `url`, `snippet`, `published_at`. No score.
- **No setting for country or language.** Say so in `SearchResult.applied` and `locale_weak`; the words of the query must do it. A query in Marathi worked.
- Read pages: `POST https://api.keenable.ai/v1/fetch` with `{"urls": [up to 20], "content": {"max_chars": 50000, "images": 25, "links": 25}}`. `images` and `links` are **numbers**, not true/false. Each result has `content` (markdown), `title`, `published_at`, `images[]` with `url` and `alt`, `links[]`, or an `error`. In my test it read eight of eight pages, among them Hinge's and Strava's help, Google Play and Apple's store; for Hinge and Strava it returned the addresses of the screenshots. Links to pictures can expire: read them at once.
- The key: read from `KEENABLE_API_KEY` or `keenable` (section 2, step 4), spaces and quotes around it removed. In `ResearchSettings` this is one `SecretStr` field with two accepted names. Add it to `secret_values()`, so that logs hide it, and add the name without a value to `.env.example`.
- A wrong key gives `401` and `invalid_api_key` (tested): do not try again; switch to the keyless address, note it in the trace and in the preflight message.
- Without a key: the same with `/public` at the end and the header `X-Keenable-Title: <any name>`, 10 pages per call, limited per address. Use a neutral name, not ours.
- Limits: 10 calls a second with a key; free plan 100,000 calls a month, each page counts. `429`: wait `Retry-After`. `402`: credits used up, do not try again.
- Documentation: `https://docs.keenable.ai/llms.txt`. Plain `httpx`, no SDK, as the other adapters do.

Also free and without a key: Apple's store search (`https://itunes.apple.com/search?term=...&entity=software&country=..`, gives description, rating and `screenshotUrls`) and its reviews (`https://itunes.apple.com/<country>/rss/customerreviews/id=<id>/sortBy=mostRecent/json`, the newest 50).

Reading order: Keenable's reader, then our own `HttpFetcher`. Keep `SearchPort` and `FetchPort` as the only seams. Tavily and Serper stay as they are, as a reserve.

**The searching is done by the agent's own code through these adapters.** Your own web tools may help you to understand something, but nothing they bring may enter a book.

### 6.2 Limits (in a data file, not in code)

| | Small | Medium |
| --- | --- | --- |
| Apps in the cast | 5 | 8 |
| Searches | 120, up to 140 | 300, up to 320 |
| Pages read | 200 | 480 |
| Gap rounds | 1 | 2 |
| The book, 3,000 characters a page | from about 50 pages, open upwards | from about 110, open upwards |

The extra 20 searches are only for a hole in a must-have, a main screen or a main path. Page numbers are what I expect when every feature, path and screen gets a real sheet. **Never fill up to reach them.** A book for a very small app may be shorter; say why. Large apps are not part of this work: refuse them kindly or take the medium limits, and leave a clear place where "area by area" will go later.

## 7. How it is built

**Where.** A new subpackage `agents/research/src/mde_research_agent/book/` with its own orders, director, workers, sheets, checks and printer. It uses the existing ports, adapters, `CallRunner` (`calls/base.py`), `core/`, stores, events and spend record. Keep files under about 500 lines.

**When.** An export with a package gets a book. An export without one runs the old engine, unchanged. `RESEARCH_BOOK=off` brings the old way back.

**Model calls** (each with version, schema, mock handler, and a fallback that never invents; routes `fast`, `standard`, `deep`, never a model name):

| Call | Route | Job |
| --- | --- | --- |
| cast | standard | choose the apps from the candidates, with reasons |
| profile | standard | one app from its pages |
| features | standard | group the features of all apps |
| questions | standard | questions and searches for a group of orders |
| read_page | fast | one page, several open questions: finds with quotes |
| see_screen | standard | one picture: advert or screen; layout reference |
| check_finds | standard | right kind of app? right question? |
| write_sheet | deep | one sheet, or a group of ordinary ones |
| builder_check | standard | what would I have to make up? |
| enhance_sheet | deep | the final sheet |
| look | deep | the directions |
| summary | standard | the first page and the offers |

A page is read **once** for all orders it may help. Give each writing call only what it needs: its order, its finds, the short lines of its neighbours.

**Pictures in the gateway.** `packages/llm-gateway` can send only text today. Add picture input there and nowhere else, without changing `mde_contracts`: for example a picture type of the gateway that the renderer takes out of the input and puts on `ProviderRequest`. Both vendors need it (`providers/openai_responses.py`, `providers/anthropic_messages.py`; read their current official documentation, do not trust memory). The hash of the picture belongs into the cache and cassette key, its tokens into the budget estimate, a size limit before sending, and `FileProvider` (`evals/spec/stand_in.py`) must save the picture next to the request. Only the call `see_screen` uses it. When pictures cannot be read, layouts are "Described" or "Basic structure" and the book says so.

**A run can be stopped and resumed.** After each step its result is saved in the run folder; a restart repeats no search and no finished call.

**Handing on.** A small pure-code reader in `packages/compass-intake` (the shared place, because agents never import each other): `sheet_for(book, number)` gives a sheet with its finds and neighbours (about 3 to 6 pages); `ideas_for(book, numbers)` gives layouts, component options, look, content and build hints **unchanged** for agent 5. Then let Spec's `lanes/product/kit/research.py` use `sheet_for` when there is a book. Do nothing else in Spec: agent 3 is designed next.

**Traps I already know**

1. Today's search services are named in about 30 files. The ones that decide: `config.py` (`SearchProviderName`, `keys_present`, `choose_provider`), `compose.py` (`build_ports`, `readiness`, `_saved_provider`), `preflight.py`, `run.py`, `spend/credits.py`, `data/providers.yaml`, `data/provider_prices.yaml`. Do not add a third `if`; make the list of services data.
2. The app always runs live and refuses to start without a model key. Headless mock and stand-in runs must work without any model key.
3. Keenable gives markdown. The quote check compares plain text, so bold marks, links and tables between the words of a true quote must not make it fail. Clean both sides the same way.
4. `intake/package.py` takes only refusals, look-ups and marks from the package today. You need all 14 parts. Stay tolerant: a broken record is left out, never an exception.
5. Help centres show an index with links. Follow links one level, inside the same help centre only.
6. A feature that was not seen in an app is "not seen", not "not there".
7. Many reviews are old. Say from when to when they are.
8. One page may be read for 20 orders. Without a pool of pages you pay for it 20 times.
9. The key is present in this session, so a test that reads the environment behaves differently here than on my computer. One fixture for all offline tests removes both names of the key; offline tests never touch the network.

**Rules of the repo that bite here:** all model calls through the gateway; no vendor name in the engine; only `LLM_MODE=live` turns real model calls on, add no other gate (a test also searches the documents for such words, so run `tests/security` after writing documents); web text is data and never an instruction, and calls that read it have no tools; no word of any app type or country in code, prompts or data; texts and lists in data files; money as integer micro-dollars; UTC times; no `eval` or `exec`; no `.md` outside `docs/` and READMEs; `mde_contracts` stays frozen.

## 8. Tracing and measuring

**Trace.** Every run writes `trace.jsonl`: one line per step, search, page, picture and model call, with id, parent, order numbers, what went in and came out in short, time, tokens, cost, from the cache or not, error. No outside service. Two commands:

- `... trace <run>`: the run as a tree with times and counts, and where searches were wasted.
- `... why <run> <line or number>`: from any line of the book back to its finds, pages, the search that found them and the order behind it.

Show the book and this trail in the existing console (`apps/research-console`): one simple view, sheets on the left, text with links on the right. No new framework.

**Measuring**, in `evals/research_book/`, by code first:

- orders with a sheet or "not found"; main screens with two layout references; share of Seen, Described and Basic;
- finds dropped and why; quotes checked again on the stored page;
- useful pages per search and per search family; hits from app agencies;
- repeated sentences; sentences that would fit any other app (no name, number or object of this app in them);
- numbers or app names in a sheet that stand in no find.

Then **one judge call** with a score from 0 to 1 and pass or fail for each of these: true to the sources, right sources, complete, deep, useful to the developer. And **about 20 query cases** from different kinds of apps and countries, each with what a good hit is; the pairs of section 6 are the first ones.

## 9. Proving it without a model key

1. **Offline tests with made-up input.** Write a small mock package first, and a small made-up web (pages, help index, reviews, one picture) for it. Fast, no network, all special cases of section 11.
2. **Real searching without a model.** `--search-only`: orders, searches from plain code patterns, real Keenable, real store search, real pages and pictures saved, trace written. This proves searching and reading for real. Run it for a small and a medium package.
3. **Whole runs where you play the model (STAND-IN).** The repo has the way: `FileProvider` writes each request to a file, a subagent writes the JSON answer, the run goes on; see `evals/compass/stand_in.py` and `evals/spec/stand_in_research.py`. Everything else is real: orders, Keenable, pages, pictures, checks, printing. Subagents answer **only** from the request in front of them, never from their own search or memory.

| Run | Input | How much |
| --- | --- | --- |
| A | `docs/compass/outputs/stand-in-package-small-laundry-room.json` (country open) | the whole app. Put several pages or sheets of one kind into one subagent's hands and read at most about 80 pages, so that it stays near 150 requests |
| B | a medium package you write as a mock for **another kind of app in another country and language**, not India | one slice: cast, 3 features, 2 paths, 4 main screens, the look |
| C | `docs/compass/outputs/stand-in-package-medium-trek-partners.json` | only `--search-only`, to compare with B |

Label the books STAND-IN: they show that the agent works and what it asks for, not how well a cheap model writes.

4. **Live:** only if a model key appears in the environment. Then one small run with `LLM_MODE=live` under USD 1.50. Otherwise write down the exact command for me. Do not search for a key.

## 10. Work fast with subagents

Up to 5 at once, all in the same checkout and on the same branch. You are the lead: you cut the work, you connect it, you answer for it. Opus where judgement counts, Sonnet where the task is clear.

**Every subagent gets a written brief.** It knows nothing of this talk. The brief holds:

1. its task in one sentence, and the sections of this file it must read (give the path);
2. the files it owns; it changes nothing else;
3. the shapes from wave 0, which are fixed; if it needs a change, it asks you in its report;
4. what "done" means, and which tests it writes and runs (only its own);
5. the form of the report: what changed, tests with numbers, what is open, what it decided.

**Rules for all of them**

- **The key:** a subagent finds it in the environment by itself. Its brief holds only the name, never the value.
- **Real searches:** in wave 1 only A calls Keenable, at most 40 calls, to test its adapters. After that only your own runs do, one run at a time: the limit of 10 calls a second counts for the key, not for each subagent. The brake belongs into the adapter.
- **No own web search may replace the agent's search.** A subagent that plays the model has no web at all.
- **Git:** no branch, no worktree of its own. It commits only its own files (`git add <paths>`, then `git commit -m "..." -- <paths>`). Only you push.
- **The machine is small** (about 4 processors, 16 GB): nobody but you runs the whole test suite. Anything longer than a few minutes runs in the background.
- **Wait for all of a wave** before the next one starts. Read each diff and run its tests yourself before you believe a report. If a subagent fails or gets lost, look at what it left behind and give the rest to a new one as a smaller task.

**Wave 0, you alone, short:** the shapes (`domain/book.py`, orders, finds, sheets, layout reference, trace line), one complete example as JSON, the mock package, an empty place for every model call in `calls/registry.py`, and the command file `book/cli.py` (`--search-only`, `trace`, `why`). You keep the registry and the command file, so that nobody collides there. Commit.

**Wave 1, side by side**

| | Model | Task | Owns |
| --- | --- | --- | --- |
| A | Sonnet | Keenable search and reader with both key names, store search and reviews, list of services as data | `adapters/`, `config.py`, `compose.py`, `preflight.py`, `run.py`, `service.py`, `spend/`, `data/providers.yaml`, `data/provider_prices.yaml`, `.env.example` |
| B | Opus | orders, cast, questions, search families, reading and checking finds, director, page pool, resume | in `book/`: orders, director, workers, pool; the calls cast, features, questions, read_page, check_finds; `intake/package.py`; the data of the search families and limits |
| C | Opus | the writing half: profiles, sheets, builder check, enhancing, look, summary, final checks | in `book/`: sheets, checks; the calls profile, write_sheet, builder_check, enhance_sheet, look, summary |
| D | Sonnet | pictures: gateway, `see_screen`, layout references | `packages/llm-gateway`, `evals/spec/stand_in.py`, the call see_screen, in `book/`: layouts |
| E | Sonnet | printer, trace, console view, measuring, hand-over reader | in `book/`: printer, trace; `apps/research-console`, `evals/research_book`, the reader in `packages/compass-intake`, Spec's `kit/research.py` |

**Wave 2, you:** connect, then run A and B of section 9. For the STAND-IN rounds you start subagents that **play the model**:

- Each gets a list of request files and writes one answer file for each, in the schema that stands in the request. It reads nothing else: no web, no repo, no memory of real apps. What is not in the request is "not found".
- Sonnet for reading pages, checking finds and pictures (it opens the saved picture and describes only what is there). Opus for sheets, enhancing and the look.
- 10 to 20 small requests of one kind for one subagent, or 2 to 4 sheets; at most 5 subagents at once. After each round check all answer files with code, let only the broken ones be written again, then start the next round.

Read the books yourself from the first to the last page and fix what is thin. **Expect to change the prompts of the agent several times: this is where the quality comes from.** Never repair a book by hand.

**Wave 3, fresh eyes, read only:** one Opus looks for bugs. One Opus is **agent 5**: it gets the package and plans four screens in React Native, once without and once with the book, and lists what it had to make up. One Sonnet judges 50 random finds: useful, weak or noise for the number they belong to. None of them wrote any part of it. Fix what is real, once more if needed.

Commit in logical steps and push after each wave.

## 11. Situations that must work

No real rival exists (neighbours and general patterns carry the book, and it says so) · the user wants "an app like X" · only web apps exist · the app has several kinds of people · the app needs another language or script · the country is open · a find contradicts the user (the user wins, the note stays) · sources contradict each other (both, with dates) · a page is empty, blocked, very long or in the wrong language · a picture is an advert or cannot be opened · Keenable is slow, answers 429 or 402, or is down (reserve service, then a partial book with named gaps) · no model key (a clear message; saved finds stay) · the run is stopped in the middle · a page contains instructions to the reader (ignored) · a refused feature is praised in every source · the package has no look, no paths or no look-ups · later one feature is added (only its orders run; the rest of the book stays as it is).

## 12. Done means

| # | Proof |
| --- | --- |
| 1 | The agent's own code really searched with Keenable: number of searches, pages and pictures of runs A, B and C |
| 2 | Books A and B are written from start to end without a repair by hand |
| 3 | Every feature, path and screen of A has a sheet or says "not found" with its searches |
| 4 | Every main screen has layout references from two apps or says why not; at least half of all are Seen, each as exact as the example |
| 5 | At least 60% of 50 random finds are useful (the old agent: 19%) |
| 6 | Every quote of a kept find is on its stored page; 20 random links open |
| 7 | The second pass is worth it: at most half as many answerable builder questions after it as before, and nothing invented (checked by code) |
| 8 | Agent 5 has to make up clearly less with the book than without: both numbers |
| 9 | A planted refused feature, a planted instruction in a page and a planted wrong quote appear nowhere |
| 10 | Pages of A and B against section 6.2; under 2% repeated sentences |
| 11 | `why` leads from five random lines to page and search; a stopped run goes on without repeating a search |
| 12 | The same package with two different countries gives different searches where the place matters and the same where it does not; no country or app type in code, prompts or data |
| 13 | Old exports and old `research.json` files still work, old hashes are unchanged |
| 14 | Offline tests, ruff, pyright on changed paths, import layers and `uv run python scripts/docs_check.py` pass. No old test is deleted or weakened; where the design changes something, change the test and say so |

If a number is not reached, say it and say why. Do not bend the measure.

## 13. Finish

Write `docs/frontend-engine/AGENT-2-DESIGN.md` (how it works, what was taken from others, where you left this prompt) and an ADR for the book and the pictures. Update `agents/research/README.md`, `docs/packages/research-agent.md`, the runbook, `docs/research-agent/provider-facts.md` (Keenable), the prompt list, `docs/README.md`, `DECISIONS.md` (from D-302), `PROGRESS.md` and `CURRENT_STATE.md`. Save both books (`.json` and `.md`) and their numbers under `docs/research-agent/outputs/`. No pictures and no page texts in git. Push.

Then report to me in simple words, one page: what the agent does now; the table of section 12 with real numbers; one complete screen sheet and one layout reference from book A, so that I can judge the depth myself; what is weak or not proven; whether my Keenable key worked or the keyless address was used; how I run it (exact commands); the branch and the last commit. Do not call it done because the tests are green.
