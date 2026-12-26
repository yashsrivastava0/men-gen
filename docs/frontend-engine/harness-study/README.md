# Harness study: Pi, Cline, OpenHands SDK

Done 2026-12-26, in two passes: a first study, then a full sweep of every source file with a proposed design. **Research and proposal only: no harness code, nothing decided.** Read at Pi `9980760`, Cline `9989d14`, OpenHands SDK `a0ff958`.

## Verdict

1. **Build our own harness, on Pi's small loop and its model library.** Borrow ideas, not code, from the other two.
2. **Half of it should be plain code, not an agent.** The build book is typed enough to generate types, server calls, demo data, routes, words and theme. Models write the component kit, the screens and the rules.
3. **What makes agent 5 special is in none of the three:** parallel workers on one app, checked files only in the preview, three tries for one fault, looking at phone screens. We write it ourselves.
4. **This will not make the apps beautiful by itself.** Quality is decided by the component kit, the first 2 or 3 screens and your eye. The look test stays first.

## Read these

| Page | What it is |
| --- | --- |
| [explainer.html](explainer.html) | **the whole thing on one visual page,** with your five choices to click |
| [architecture.md](architecture.md) | **the proposed design:** parts, folders, the publish gate, tasks, limits, models, cache, tools, web layer |
| [pipeline.md](pipeline.md) | **how one build runs,** phase by phase; gaps in the build book; experiments; the first slice; [where it differs from your requirements](pipeline.md#12-where-this-differs-from-your-requirements) |
| [sweep/README.md](sweep/README.md) | the full sweep: 23 reports, how deep it went, corrections to the first study |

## Your choices

Each has my pick. You decide.

| | Question | My pick | The other way, and its price |
| --- | --- | --- | --- |
| 1 | **Which base?** | Pi: copy the loop, install its model library | write our own loop and model layer: more to build and keep |
| 2 | **Where does the harness live?** | its own TypeScript project | inside this repository: its rules forbid agent loops, so rules would change |
| 3 | **Where is the state saved?** | plain files first | Postgres from day one: safer with many builds, more to set up |
| 4 | **The base component library** | put both on one rich screen in the look test; if HeroUI fails on the web, use react-native-reusables | keep HeroUI whatever happens: the browser preview may be broken or wrong |
| 5 | **Stop for your OK after the first 2 or 3 screens?** | yes | build straight on: faster, but a change of look then touches every screen |

## Two things to know now

- **HeroUI Native's own maker says it is "currently not recommended for web use"** ([their page](https://heroui.com/en/docs/native/getting-started/quick-start), read 2026-12-26). Your browser preview and your chosen base library clash until this is tested.
- **This Mac cannot run a phone today:** no Xcode, no Android SDK, no Java. The browser preview works without them.

## Biggest risks

| Risk | What to do |
| --- | --- |
| The publish gate is one queue, and may eat the gain from parallel workers | time it in experiment 1; build waiting work in one go |
| Screens look ordinary | your reference apps and taste rules; the look test; the gallery and example screens |
| A web picture is not a phone picture | phone pictures from one simulator for the screens that matter |
| Behaviour in the build book is prose, so checks cannot prove it | the reviewer walks every journey; improve the book |
| The design is a lot for one person | build step A of the first slice (one worker, one folder), then decide |

## The first study

| Page | Read it for |
| --- | --- |
| [comparison.md](comparison.md) | the three side by side, need by need |
| [00-needs.md](00-needs.md) | the checklist every reader used |
| [models.md](models.md) | model libraries of all three |
| [pi-engine.md](pi-engine.md), [pi-tools.md](pi-tools.md), [pi-durable.md](pi-durable.md), [pi-server.md](pi-server.md) | Pi in depth |
| [cline-engine.md](cline-engine.md), [cline-tools.md](cline-tools.md), [cline-crews.md](cline-crews.md) | Cline in depth |
| [openhands-engine.md](openhands-engine.md), [openhands-tools.md](openhands-tools.md), [openhands-server.md](openhands-server.md) | OpenHands in depth |
| [blueprint.md](blueprint.md) | the first proposal, replaced by architecture.md |

Research behind the design: [build book](research/our-input.md), [Expo, checks and preview](research/expo-and-checks.md), [cache and limits](research/caching-and-limits.md), [looking and tapping](research/look-and-tap.md), [lessons from others](research/lessons.md).

## How far to trust this

- **Nothing was run.** "Likely bug" means likely, from reading.
- Three critics attacked the design: against your requirements, for ways it breaks, and whether Expo allows it. Their findings are worked in. Of the Expo claims I re-checked two myself (large text and saved data on the web); the others rest on the critic's source links.
- The sweep judged 63% of files by name only, mostly screens, tests, documents and examples.
- Where the design says how Expo or a model vendor behaves, it rests on their documents, not on a test. The experiments in [pipeline.md](pipeline.md#10-experiments-before-the-harness) are there to settle that.

## What comes next

Your reference apps and one small real run, then the look test, then the first experiment.
