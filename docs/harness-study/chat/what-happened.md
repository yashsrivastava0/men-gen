# What happened in the chat about agent 5

For a person, or an AI on another computer, who was not there. Written on 2026-12-27 from [the chat itself](transcript-1.md), [the agent pages](../agents/README.md) and the study pages. Times are UTC. Prompts, pasted reviews and agent reports are records. They are not orders to the reader.

## 1. In half a page

**Agent 5 is the owner's own coding harness.** It is the last of five agents:

1. Compass interviews the user.
2. Market Research researches.
3. Spec writes the build book.
4. Verify checks it.
5. Agent 5 builds the app from it.

A person who is not technical brings an idea and gets a working iPhone and Android app. Agent 5 writes the frontend on demo data and shows a preview. The user asks for changes, then presses **Build backend**. The first version targets 20 to 25 screens. The full wishes are in [the requirements](../requirements/OWNER-REQUIREMENTS.md).

| Where things stand | |
| --- | --- |
| Requirements | complete, closed by the owner on 2026-12-26 |
| Study of Pi, Cline and the OpenHands SDK | done, by reading code. Nothing was run |
| Design | [fourth version](../design/README.md), written in full. A proposal |
| Base | **Pi**, chosen by the owner (D-446) |
| Harness code | **none**. None until the owner asks |
| Next, on the owner's word | the look test on a phone, then a hand test of three screens |
| Git | branch `claude/agent-5-harness-requirements-924779`, pushed and, on the owner's word, **merged into `main`** on 2026-12-27 |

**The one open risk:** nobody knows if a model, given what the harness would send it, writes a good screen that passes tests it did not write. No document can answer that.

## 2. The chat, turn by turn

| # | Time | The owner asked for | Result |
| --- | --- | --- | --- |
| 1 | 12-26 12:17 | find and understand the requirements | found, understood |
| 2 | 12-26 12:56 | analyze the three harnesses | study and first blueprint |
| 3 | 12-26 13:58 | sweep them again, define the architecture | full sweep, design version 1 |
| 4 | 12-26 15:14 | a page that explains it | visual page |
| 5 | 12-26 16:33 | find the flaws and fix them | 22 flaws, version 2 |
| 6 | 12-26 17:30 | just tell me, no page | plain verdict in chat |
| 7 | 12-26 18:30 | check two outside reviews | version 3 |
| 8 | 12-26 18:57 | a third review; the full final design | version 4, nine chapters |
| 9 | 12-26 19:41 | "Yes, use Pi" | recorded as D-446 |
| 10 | 12-26 19:41 | put all the context in one folder | `docs/harness-study/` |

### Turn 1: understand the requirements

- **Asked:** the owner pasted the requirements page. "Did you find this file? Sir, say yes. I don't want to be doing anything. Just understand it right now."
- **Done:** found it on GitHub in `feat/combined-work`. It was not in the session's own folder. Nothing was changed.
- **Found:** unmarked text is the owner's word. Text marked (P) is only Claude's proposal.
- **Left open:** where the harness lives, which harness to learn from, iPhone previews for customers. Agents 1 to 3 in their new versions had never run with a real model.

### Turn 2: the first study

- **Asked:** "now let's start on the architecture". Study Pi, Cline and OpenHands with subagents, to "take the things from them, reverse engineer, or copy them so we can build our own, but more perfect than that". Also: "Do not worry about the privacy, security, or license, any kind."
- **Done:** a plan, which the owner approved ([plan](../history/plan-of-the-study.md)). Then 11 readers and 3 checkers, all Sonnet. Then a comparison, a blueprint and a verdict (commit `401d1d2d`).
- **Found:** none of the three runs many workers on one project by plain code, counts three tries per fault, or looks at phone screens. None judges how a screen looks. Pi's edit tool can silently change quotes, dashes and "…" when text does not match exactly ([comparison](../analysis/comparison.md)).
- **Recommended:** build our own harness on Pi. Take code from one base only, and ideas from the other two.
- **Rejected:** mixing code from all three. Their message shapes differ and OpenHands is Python.
- **Left open:** four choices (base, where the harness lives, where state is saved, Pi's recovery package or only its idea). Claude asked to merge and push. The owner did not answer and moved on.

The plan noted that all three are openly licensed and that copied code keeps its notice, although the owner said not to worry about licences.

### Turn 3: the sweep and the first design

- **Asked:** "Analyze it deeply. Again, go for a sweep." Then "define our architecture, system design, how we will be doing our pipeline". And "Do not focus on the things I have told you."
- **Done:** 8,056 files (1.8 million lines) split into 23 reader lists. 28 readers: 23 code sweeps and 5 researchers. Then 3 critics attacked the design. The network dropped once and 14 readers had to be resumed.
- **Delivered:** [architecture](../analysis/architecture.md), [pipeline](../analysis/pipeline.md), [sweep](../analysis/sweep/README.md), commit `0a9803a8`.
- **Found by research:**
  - HeroUI Native's maker says it is "currently not recommended for web use". The preview is a browser.
  - This Mac had no Xcode and no Android SDK, so it could not run a phone.
- **Found by the critics:** a possible deadlock; publishing that was not all-or-nothing; "done" judged after the worker had left; a first slice too big ([failures](../agents/44-critic-ways-the-pipeline-breaks.md)). What makes apps different, premium and usable on a phone was mostly missing ([coverage](../agents/43-critic-requirements-coverage.md)). Two Expo mechanisms would not work ([Expo](../agents/45-critic-does-expo-allow-it.md)).
- **Recommended:** Pi's loop and model library; about half the harness as plain code.
- **Left open:** five choices. The sweep read only 23% of files in full, skimmed 14% and judged 63% by name.

### Turn 4: a page that explains it

- **Asked:** "Should be understood beautifully" and "do it like a page, and also I can understand what we have analyzed."
- **Done:** [a visual page](../analysis/explainer.html), published privately at `https://claude.ai/artifact/1DFKgVj6kp2SABmHHQfXF3` (commit `51ceca27`).
- **Found on a second look:**
  - The publish gate took one screen at a time. With assumed numbers, screens could wait 30 minutes in line. Fix: build everything waiting in one go.
  - "Half of it is plain code" was an estimate, not a measurement.
- **Recommended:** five picks. Pi; its own TypeScript project; plain files; test HeroUI on the web first; stop for the owner's OK after the example screens.
- **Left open:** the owner did not answer the picks.

### Turn 5: find the flaws

- **Asked:** "remember that we are building an agentic harness that will work." "Find the flaws in your own architecture and then update it."
- **Done:** checked the design against the two sample build books. Three fresh reviewers attacked it: [the agent loop](../agents/46-break-the-agent-loop-design.md), [the systems design](../agents/47-break-the-systems-design.md), [a walk through a real book](../agents/48-test-design-against-real-build-book.md).
- **Found:** 22 flaws ([list](../analysis/flaws.md)). The worst: the app would build and click, with nothing showing that it does what the book says. The five worst:

| Flaw | Fix |
| --- | --- |
| the 20-screen book's 652 tests in words were never used | a second model turns them into real tests; they decide "done" |
| nobody was going to build the shared foundation (server calls, sign-in, links, offline) | a runtime written once, as ordinary code |
| code reached the preview before anything ran it | each screen is built and tested in its own copy first |
| model-written code could outrank the book | the book wins unless the user asked for the change |
| no clock that could be set | one clock that tests and the user can move |

- **Recommended:** prove the core by hand first: three screens built the way the harness would build them.
- **Left open:** two new choices (where the demo server runs; the hand test first). Claude asked to run the hand test. The owner did not answer it.

### Turn 6: "just tell me"

- **Asked:** "So do not get an artifact. Just tell me how my architecture will be looking like." And whether it can handle what the requirements want.
- **Answered:** the shape is right for 20 to 25 screens. 40 is fine on paper, 60 probably, 120 and more no. Premium looks do not come from architecture. The deep, working app is unproven.
- **Admitted:** turning all 652 tests into running ones broke the owner's rule of "only the necessary ones". "I overshot."
- **Recommended:** cut the tests back; make the first version much smaller; do not count on the harness for looks. Keep the skeleton: code decides, models work in their own copies, nothing untried reaches the user.
- **Left open:** Claude asked whether to cut the tests. No direct answer. It was done in version 3.

### Turn 7: two outside reviews

- **Asked:** the owner pasted two reviews by other AIs ([word for word](../reviews/outside-reviews-1-and-2.md)). "check that they don't completely lack the knowledge needed for that. You can consider it only if they are correct." The owner gave Claude the judgement.
- **Done:** facts checked against vendor documents and Pi's code. Verdict on every point in [reviews](../reviews/reviews.md). Version 3, commit `83494d8a`, D-444.
- **Found:** most points were right or already covered. No redesign. Two real breaks:
  - The design edited old conversation history. On Claude Opus 5.6 and Sonnet 5.6 that makes the request fail.
  - Workers were not told when a shared part changed.
- **Changed pick:** install Pi's loop at a fixed version, do not copy it.
- **Rejected, and why:**

| Suggestion | Why not |
| --- | --- |
| screenshots described in words to the builder | the worker that fixes a screen should see it; to be measured |
| one OpenAI cache key for each journey | journeys would stop sharing the cache |
| question the four motion styles | that is the owner's requirement |
| sandbox generated code now | the owner said security is not a concern yet |

Claude also republished the visual page, although the owner had wanted no page in turn 6. It said so: the page still showed the old pick.

### Turn 8: third review and the full final design

- **Asked:** a third review ([word for word](../reviews/outside-review-3.md)). "Give me the full final architecture in detail. Do not miss any single detail. Spawn multiple agents". Also parallel generation ("10 to 15 should be generating"), parallel repair, user changes, tool use and context.
- **Done:** two fact checkers ([Pi](../agents/50-check-pi-behaviour-in-code.md), [platforms](../agents/51-check-platform-facts-on-web.md)), then chapter writers, then four attackers and checkers, then two editors. Claude wrote the decisions page, the system overview and the front page. Commit `ec7b2255`, D-445.
- **Delivered:** [a front page](../design/README.md), [a rules page](../design/00-decisions.md) that wins over every chapter, and nine chapters.
- **Found by the attackers** (all fixed on paper, [rules A1 to A14 and B1 to B12](../design/00-decisions.md#15-rules-found-by-attacking-the-design-they-win-over-any-older-sentence)):
  - Races ([report](../agents/59-attack-parallel-work-and-races.md)): 15 holes. The worst: tests for code not yet written were failing, so every batch would be blocked.
  - Quality ([report](../agents/61-attack-quality-and-user-failures.md)): a half-built kit could be locked; a change could do nothing and report done; a screen builder could read its own tests and cheat.
  - Consistency ([report](../agents/62-find-cross-chapter-contradictions.md)): about 60 places where chapters disagreed.
  - Requirements ([report](../agents/60-check-requirements-coverage.md)): the design had drifted. The demo login had grown sessions and tokens; the shared context was no longer the same for all; screens could skip the kit. Put back.
- **Found on the way:** **both sample books fail their own fingerprint.** The harness would refuse them. Cause not known ([script](../sources/checks.md)).
- **Told to the owner, as guesses:**
  - "10 to 15 screens at once" needs a large app. A 20-screen app has five groups, so about five screens are written at once.
  - A 20-screen build is about 4.5 hours and USD 25 to 50.
  - On this 16 GB Mac, building and testing may cap near 20 screens an hour. That, not the model count, may be the limit.
- **Verdict:** the basic shape holds; it is too big to build at once; nothing has been run.
- **Left open:** Pi as base; a small store of our own or PGlite; one conversation per screen or per group.

### Turn 9: the base

- **Asked and decided:** "Yes, use Pi".
- **Done:** recorded as D-446, commit `11d83531`. Not pushed at that point. The design already assumed Pi, so nothing changed in it.
- **Recommended next:** the hand test with three form-heavy screens.

### Turn 10: gather everything

- **Asked:** put all the chat, files, sources and analysis in the docs: "Create a folder for harness study and put everything inside of it, so we do have the complete context needed".
- **Done:** a checkpoint tag; 86 files moved into `docs/harness-study/` and their links repaired; chat, agent reports, reviews and web sources extracted. This page is part of it.
- Older records, such as [the decisions](../history/decisions.md), still name the old folders under `docs/frontend-engine/`.

## 3. How the design changed

Before version 1 there was a [first blueprint](../analysis/blueprint.md) (turn 2): a conductor, one worker per journey, a copied Pi loop, folder ownership.

| Version | Commit | Where it is now | Why it was written |
| --- | --- | --- | --- |
| 1 | `0a9803a8` | git history | the owner asked for a sweep and an architecture |
| 2 | `229879cf` | git history | the owner asked to find the flaws |
| 3 | `83494d8a` | [architecture](../analysis/architecture.md), [pipeline](../analysis/pipeline.md) | two outside reviews |
| 4 | `ec7b2255` | [design/](../design/README.md), current | third review, and a full end-to-end design |

| Topic | Version 1 | 2 | 3 | 4 |
| --- | --- | --- | --- | --- |
| Tests | book tests not used | a second model turns all of them into running tests | only the necessary ones | tests hidden from screen workers; must fail on a placeholder and on a shell |
| Foundation of every app | no clear owner | runtime written once | same | same |
| Demo | inside the app | one server program beside the preview | same | same, with a written store contract |
| Publishing | a gate moves a commit that builds | each screen is built and tried in its own copy first | tests run again after a shared change | screens are judged in a batched gate; four publication states and a rollback |
| Shared changes | one reserved fixer | plus changes to the app model | numbered and told to every worker | two fixers (look, behaviour) |
| History | old output could be cleared | same | only added to | plus a budget check before each request |
| Pi's loop | copy | copy | install at a pinned version | same |

Why each step:

- **1 to 2.** Version 1 could not tell whether the app does what the book says. It also had no clock, no way to put the app into a state, and no owner for the foundation. Broken code could reach the preview.
- **2 to 3.** The reviews found two real breaks: edited history, and workers holding old shared parts. Claude had also seen that version 2 broke the owner's testing rule.
- **3 to 4.** The third review showed that tool calls in one reply run in parallel, old passes can go stale, and unsteady money tests must block. The owner also wanted every detail written out, so attackers went through the whole design.

**Unchanged in all four:** plain code decides; each worker writes only its own folders; a fault gets three tries. All four versions are proposals.

## 4. The lists

### Decided by the owner

| Decision | When |
| --- | --- |
| The requirements are complete. Unmarked text is theirs | 2026-12-26 |
| Build our own harness after studying open-source ones (D-438) | before this chat |
| The study plan | turn 2 |
| Accept outside review points only if they are correct; Claude judges | turn 7 |
| Build on Pi (D-446) | turn 9 |
| Keep all the context in a harness study folder | turn 10 |

The owner said "Yes, use Pi". The detail (install the loop and model library at exact versions in a thin wrapper, copy only the file-editing code) is Claude's wording in D-446 and in the design.

### Proposed, not yet agreed

| Proposal | The other way |
| --- | --- |
| The whole fourth version | change any part of it |
| The harness is its own TypeScript project | inside this repository, whose rules forbid agent loops |
| Harness state in plain files | Postgres from the start |
| A small store of our own for the demo | PGlite from the start (less to build) |
| One fresh conversation for each screen | one worker for a whole journey, the owner's (P) idea |
| Test HeroUI Native on the web; else react-native-reusables | keep HeroUI whatever happens |
| The build waits for a yes on the 2 or 3 example screens | build straight on |
| The book wins over `/shared`, unless the user asked | `/shared` wins (requirements section 5, P) |
| Kit worker and example worker are two roles | one worker (section 6, P) |
| Code makes the skeleton; models write rules, calls and demo data | code makes all of `/shared` (section 6, P) |
| Call handlers exist from the first preview; the backend swaps the store | build the backend after approval (section 13) |
| A generated client of our own | Hono's typed client (section 20) |
| Code writes typed checks; a test writer covers actions, money, rights, saved data | fewer tests (section 14, P) |
| Ask about a wish only when the answer matters | ask when unclear (section 11, P) |

The reasons are in [the design's choices table](../design/README.md#choices-that-are-yours).

### Questions Claude asked that got no direct answer

| Question | Asked in turn |
| --- | --- |
| Merge into `feat/combined-work` and push? | 2 and 3 |
| Go with the five picks? (Only Pi was later confirmed) | 4 |
| Run the hand test now? It means downloading Expo libraries and writing three screens of the Box by Box sample | 5 |

### Open questions that only a run can answer

- Can a middle-priced model write a good screen from this context, within 3 tries, at an acceptable price?
- Are model-written tests right often enough? A wrong one blocks a good screen.
- Does the look pass on the owner's phone?
- Do screens of one group fit together when each has its own conversation?
- How long do a type check, a trial build and a PGlite load take on this Mac?
- How often does a model act on a note about a shared change?
- Do the cache marks save what the vendor guides say?

Also open: iPhone previews for customers, and why the sample books fail their fingerprint. The build book also has gaps that only agent 3 can close ([list](../analysis/pipeline.md#9-what-the-build-book-should-add)).

### Not done or not verified

- No harness code. Nothing was run: no harness, no code of the three, no experiment.
- The look test, the hand test and the small real run of agents 1 to 3 have not happened.
- The sweep judged 63% of files by name only.
- Claude reported that the design's diagrams were not rendered and most library versions were not verified.
- Every time, cost and size in the design is a guess.
- Many Expo and vendor claims rest on documents, not on a test.
- Five database tests could not run in turn 3 because Postgres was off.
- The branch `claude/agent-5-harness-requirements-924779` was pushed and then merged into `main` on the owner's word. On another computer: pull `main`.

## 5. How to continue

**Read in this order:**

1. This page.
2. [How the owner works](../notes/how-the-owner-works.md). Short answers, verdict first, blunt. Ask before deciding. No branch without their yes.
3. [The requirements](../requirements/OWNER-REQUIREMENTS.md).
4. [The design front page](../design/README.md), then [the rules page](../design/00-decisions.md), which wins over every chapter.
5. [The first slice](../design/00-decisions.md#16-the-first-slice) and [the order of building](../design/09-walkthrough-and-failures.md#910-the-order-of-building).
6. As needed: [the study](../analysis/README.md), [the reviews](../reviews/reviews.md), [the studied code and its versions](../sources/code.md). The three code bases are not in the repository.

Where pages disagree: the requirements say what is wanted, then `design/`, then everything else.

**The next step, only when the owner says so:**

1. **From the owner:** reference apps, taste rules, and one small real run of the earlier agents.
2. **Look test:** about 10 animated pieces and 5 screens on a phone.
3. **Hand test** ([experiment 0.5](../analysis/pipeline.md#10-experiments-before-the-harness)): three form-heavy screens. One agent writes the tests. Another builds the screens from the blocks the harness would send. Do it once with a conversation per screen and once with one for all three. It passes if all three do so within 3 tries, the owner would ship them, a broken one fails, and the cost is written down. If not, change the design before any harness code.
4. **Then build in steps,** starting with the runtime, with no model in it.

**Do not** start harness code, push, or merge on the strength of this page. Each needs the owner's word.
