# Harness study: Pi, Cline, OpenHands SDK

> **The current design is in [harness-design](../design/README.md)** (2026-12-27, the fourth version). The `architecture.md` and `pipeline.md` here are the third version, kept as history. The study, the sweep, the experiments and the reviews still stand.

Done 2026-12-26, in two passes: a first study, then a full sweep of every source file with a proposed design. **Research and proposal only: no harness code, nothing decided.** Read at Pi `9980760`, Cline `9989d14`, OpenHands SDK `a0ff958`.

## Verdict

1. **Build our own harness, on Pi's small loop and its model library.** Borrow ideas, not code, from the other two.
2. **The first design had a serious hole: it could not tell whether the app does what your book says.** An attack on it found [22 flaws](flaws.md). They are fixed on paper in the second version.
3. **Much of agent 5 is ordinary code, not an agent.** The foundation every app shares is written once. What the book spells out is generated. Models write the kit, the screens, what calls do, and tests.
4. **What makes agent 5 special is in none of the three:** parallel workers on one app, only tried code in the preview, tests from the book, three tries for one fault. We write it ourselves.
5. **Nobody can say on paper that it will work.** The next evidence has to be a test run: three screens built by hand the way the harness would build them.
6. **This will not make the apps beautiful by itself.** Quality is decided by the component kit, the first 2 or 3 screens and your eye. The look test stays first.

## Read these

| Page | What it is |
| --- | --- |
| [explainer.html](explainer.html) | **the whole thing on one visual page,** with your choices to click |
| [flaws.md](flaws.md) | **what was wrong with the first design,** and what changed |
| [reviews.md](../reviews/reviews.md) | **two outside reviews, checked point by point:** what was right and what changed |
| [architecture.md](architecture.md) | **the proposed design:** runtime, server, folders, publishing, tests, tasks, limits, models, cache, tools |
| [pipeline.md](pipeline.md) | **how one build runs,** phase by phase; gaps in the build book; experiments; building order; [where it differs from your requirements](pipeline.md#12-where-this-differs-from-your-requirements) |
| [sweep/README.md](sweep/README.md) | the full sweep of the three harnesses: 23 reports, how deep it went |

## Your choices

Each has my pick. You decide.

| | Question | My pick | The other way, and its price |
| --- | --- | --- | --- |
| 1 | **Which base?** **Decided: Pi** (2026-12-27, D-446) | Pi: install its loop and model library at pinned versions; copy only its file-editing code | copy the loop too: ours to change freely, but about 2,100 lines we keep up to date by hand |
| 2 | **Where does the harness live?** | its own TypeScript project | inside this repository: its rules forbid agent loops, so rules would change |
| 3 | **Where is the harness's state saved?** | plain files first | Postgres from day one: safer with many builds, more to set up |
| 4 | **The base component library** | put both on one rich screen in the look test; if HeroUI fails on the web, use react-native-reusables | keep HeroUI whatever happens: the browser preview may be broken or wrong |
| 5 | **Stop for your OK after the first 2 or 3 screens?** | yes | build straight on: faster, but a change of look then touches every screen |
| 6 | **Where does the demo server run?** | as a real program beside the preview | inside the app: the phone works without your computer, but two people never see each other and the server is first tried at the join |
| 7 | **Prove the core by hand before writing the harness?** | yes: three screens, with tests written first | start the harness now: sooner code, and the biggest risk is found late |

## Two things to know now

- **HeroUI Native's own maker says it is "currently not recommended for web use"** ([their page](https://heroui.com/en/docs/native/getting-started/quick-start), read 2026-12-26). Your browser preview and your chosen base library clash until this is tested.
- **This Mac cannot run a phone today:** no Xcode, no Android SDK, no Java. The browser preview works without them.

## Biggest risks

| Risk | What to do |
| --- | --- |
| A middle-priced model does not pass the book's tests often enough | experiment 0.5, before any harness code |
| Tests written by a model are wrong and block good screens | count wrong tests in the same experiment |
| Screens look ordinary | your reference apps and taste rules; the look test; the gallery and example screens |
| Trial builds are slow or use too much memory | experiment 1 |
| A web picture is not a phone picture | phone pictures from one simulator for the screens that matter |
| The harness is a lot for one person, more so after the fixes | build in steps: runtime, then one worker, then three |

## The first study

| Page | Read it for |
| --- | --- |
| [comparison.md](comparison.md) | the three side by side, need by need |
| [context-strategy.md](context-strategy.md) | **what fills a worker's context,** how the three handle it, and the plan (2027-01-01) |
| [00-needs.md](00-needs.md) | the checklist every reader used |
| [models.md](models.md) | model libraries of all three |
| [pi-engine.md](pi-engine.md), [pi-tools.md](pi-tools.md), [pi-durable.md](pi-durable.md), [pi-server.md](pi-server.md) | Pi in depth |
| [cline-engine.md](cline-engine.md), [cline-tools.md](cline-tools.md), [cline-crews.md](cline-crews.md) | Cline in depth |
| [openhands-engine.md](openhands-engine.md), [openhands-tools.md](openhands-tools.md), [openhands-server.md](openhands-server.md) | OpenHands in depth |
| [blueprint.md](blueprint.md) | the first proposal, replaced by architecture.md |

Research behind the design: [build book](research/our-input.md), [Expo, checks and preview](research/expo-and-checks.md), [cache and limits](research/caching-and-limits.md), [looking and tapping](research/look-and-tap.md), [lessons from others](research/lessons.md).

## How far to trust this

- **Nothing was run.** "Likely bug" means likely, from reading.
- Three critics attacked the first version: against your requirements, for ways it breaks, and whether Expo allows it. Their findings are worked in. Of the Expo claims I re-checked two myself (large text and saved data on the web); the others rest on the critic's source links.
- Then three more reviewers attacked it, one of them with the real 20-screen book ([flaws.md](flaws.md)). I checked these of their claims myself: the test counts, the clock, the data sets and the foundation the book expects (in the book), and the styling rule (in the library's docs). The rest rests on their reading.
- The sweep judged 63% of files by name only, mostly screens, tests, documents and examples.
- Where the design says how Expo or a model vendor behaves, it rests on their documents, not on a test. The experiments in [pipeline.md](pipeline.md#10-experiments-before-the-harness) are there to settle that.

## What comes next

Your reference apps and one small real run, then the look test, then the hand test (experiment 0.5), then the runtime.
