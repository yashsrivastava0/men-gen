# Agent 5: the proposed pipeline, third version

**Proposal only.** How one build runs, from the book to a working app. The parts are described in [architecture.md](architecture.md). It follows sections 4, 6, 11 and 13 of the [requirements](../requirements/OWNER-REQUIREMENTS.md); [section 12](#12-where-this-differs-from-your-requirements) lists where it differs.

## 1. The whole flow

```mermaid
flowchart TD
  P0[0 check the book, machine, models] --> P1[1 code makes the skeleton]
  P1 --> P2[2a art direction and rules]
  P2 --> P2B[2b kit, calls, demo data, side by side]
  P2B --> P3[3 two or three example screens]
  P3 --> U1{you look}
  U1 -->|change the look| P2
  U1 --> P4[4 tests, then screens side by side]
  P4 --> P5[5 whole-app checks and repair]
  P5 --> V1{first preview}
  V1 -->|a wish| P6[6 change] --> V1
  V1 -->|Build backend| P7[7 backend, then join] --> V2{second preview}
  V2 -->|a wish| P6
```

| # | Phase | Who | Passes when |
| --- | --- | --- | --- |
| 0 | Check | code | book complete, models answer, machine ready |
| 1 | Skeleton | code | the empty app builds and every route opens |
| 2a | Art direction and rules | one strong worker | rule tests pass |
| 2b | Kit and frame, calls, demo data | 3 to 5 workers, each its own folders | the component gallery passes review; each call passes its tests |
| 3 | Example screens | one strong worker | their tests and checks pass, **and you say yes** |
| 4 | Tests, then screens | test writer; 4 to 6 journey workers | every screen is done or a placeholder |
| 5 | Whole app | code, reviewer, fixer | journey tests pass, or the gap is named |
| 6 | Changes | editor | the change passes the same checks |
| 7 | Backend and join | backend workers | the same journeys pass on the real database |

## 2. Before anything is built (phase 0)

- **Book:** valid shape; refused if only part of it is written; open holes listed for you.
- **Machine:** Node, free disk and memory (worker and trial-build caps follow memory), phone tools if wanted.
- **Models:** one tiny call each, with a picture for jobs that look.
- **Project:** copied from a template with all libraries **already installed** and the **runtime** already in it. Nothing is installed during a build. Versions are recorded. The bottom bar holds at most 5 entries (a limit of Android's native tabs).

## 3. Skeleton and shared logic (phases 1 and 2)

Code writes, from the book: the app model, types, the call list, demo data and its starting sets, words, theme values, routes with a placeholder on every screen, typed jumps, test IDs, rule tests where the book gives a worked example. **The app can be clicked through from the first minute**, empty, with the demo panel.

Then models write what is only prose in the book. **Not in one conversation:** the complete sample has 46 calls, 99 rules and 30 components; the book's own plan counts about 250,000 tokens of reading for this part.

1. **One strong worker:** art direction and the rules.
2. **Side by side, each in its own folders:** the kit and frame; the call handlers, grouped by the thing they change; demo data and pictures.

Each call gets a test for each failure it can give. A screen may later find a mistake here; one shared fixer at a time corrects it.

## 4. The look (phases 2 and 3)

This is where quality is won or lost, so it is settled before anything is multiplied.

1. **Art direction** for this app: navigation style, layouts, component shapes, fonts, colours, the 4 motion styles, one style of picture. It starts from the book's chosen look, reads your reference pictures and taste rules, and **is told what recent apps used, so it does something else**. A tab bar is not assumed.
2. **Kit and frame:** the book's component list, built on the base library and restyled; loading, empty and error views; headers and navigation; a fallback for every effect (Android, slow phones, browser). Then locked.
3. **Gallery:** a hidden screen showing every component in every state. Code takes pictures of it; the reviewer judges them.
4. **Example screens:** the main user's first screen, its detail page, one form.
5. **You look** (the build waits; a setting can let it continue). A change unlocks only theme and kit. Later it would touch every screen.

**The approved examples, the kit's real signatures and a short sheet of the library APIs then go into what every later worker reads.** Without that, the quality you approved does not reach them.

The rules that make all of this good are our own skills, the twelve in section 18 of the requirements (art direction, layout, depth, motion, pictures, demo data, journeys, repair, editing, backend, joining, review). **Writing them is real work, and it decides quality as much as the code does.** Ready-made Expo and React Native skill packs teach the technology only.

Name, icon and splash screen are made here; until there is a picture model the icon is a plain stand-in. Currency and date format come from the language; the book has no country, so you are asked once.

## 5. Screens side by side (phase 4)

Code splits screens into journeys from the data: one for each main place of the app, one for "getting in", each 3 to 7 screens; a larger group is cut along its paths. On the first sample's numbers this gives 5 journeys of 3 to 5 screens. **Each screen is in exactly one group, so it has one builder.**

Just before a screen is built, the **test writer** turns that screen's sheet (not any code) into its starting states and **the necessary tests only** ([architecture section 7](architecture.md#7-how-a-screen-is-proven)). Each test must fail on the empty placeholder.

**First, one hard screen alone,** by the model that will build the rest. It has to pass before anyone else starts; otherwise the model, its context or the kit is changed. Then one builder starts, and the others follow once its cache is warm. **For each screen:**

```
fresh copy → read → write → check → try and look → fix → done → publish
```

A screen is **done** when, on a trial build of the worker's own copy:

- **its necessary tests pass**, and it opens in each of its modes;
- it opens with data, empty and with a failing call;
- every button has a visible effect and calls its operation **with the values the book names**;
- each failure shows its own text;
- every jump lands, and no error appears in the console;
- what code can measure in its picture is right (cut text, overlap, contrast, blank).

Only then is it published. A failure goes straight back to the same worker.

A missing component, field or call: the worker calls `request` and waits while one reserved worker makes the change; the answer names what changed. No screen is parked. A shared fault seen on two screens stops new screens until it is fixed. **After any shared change, the screens that use it are checked again.**

You see each screen as waiting, building, checking, done or placeholder, and the count of tests passed, failed and not run. You can pause at any time; a build that stopped at screen 14 goes on from there.

## 6. The whole app (phase 5) and the first preview

1. Full type check, lint, web build, Android and iOS bundles.
2. Every route opened in every state.
3. **Journey tests** from the book (each already ran once its screens were published), then every journey walked and every jump followed, and everything marked **not checked** looked at. Journeys with two people run as two users against one server; journeys that depend on time move the clock; timed messages are delivered.
4. Phone conditions: small and large screens, dark mode, long and large text, contrast, keyboard open, no internet, permission refused, slow loading. Motion and the one special moment of each journey cannot be judged from a still picture: those are for your eye.
5. A **reviewer** per journey with a fresh head: pictures and the app only, no code. It answers narrow yes-or-no questions, measured against your reference pictures and taste rules. It also tries to finish the user's task. Its findings are a list for the fixer, not a veto.
6. Faults go to the fixer, at most 3 tries each. At most 2 review rounds; keep the better version.

The preview comes with **an honest list**: what works, what is a placeholder, what is degraded, and what was **not** checked. If the tests passed are below the minimum you set, you are told before you look.

**On the phone.** The web picture is the React Native app in a browser; it is not the phone. Android: a preview build you install by scanning a QR code. iPhone: our preview app on registered phones, which needs a paid Apple account. Both talk to the server on your computer. Real phone screenshots sit next to the browser ones. This needs Xcode and the Android SDK, so it comes after the first slice. A new library with native code needs a new phone build; a reload cannot add it.

## 7. Changes by chat (phase 6)

1. You type a wish, or tap an element and comment.
2. Unclear: **one** short question with 2 to 4 options. Big new feature: agent 3 writes an added piece of spec first, which joins `/spec` as a new file (agent 3 cannot do this yet).
3. The editor changes the app model and `/shared` first. Code generates again, then lists every screen, call, rule, demo value and journey that uses what changed, and runs the checks that go with them. The affected tests are updated by the test writer.
4. Those screens are changed and checked in the editor's own copy, on trial builds.
5. **The whole change is one commit:** edits, deleted files, generated files and the app model together. It is published all or nothing.
6. One change, one version. Going back is a new version that restores the app as it was, with that version's copy of the data.
7. Saved data is upgraded to the new shape, and the change is tried against data from the version before it. After the backend exists this is a database migration.

## 8. Backend and join (phase 7)

1. **You press Build backend.** Its input is the approved frontend and `/shared`, the app model included; the book is read only where they are silent. Stack: Node, Hono, Zod, Drizzle and PGlite (one connection: only the server opens it).
2. Code writes: database tables from the things, a database store behind the **same call handlers**, input checks, and starting data, carrying over what you did in the preview (the server already holds it).
3. Backend workers, one for each area, add only what a database and a real server add: sign-in, two writes at once, files, live refresh. **The behaviour of a call is not written a second time.**
4. One API test for each rule that matters.
5. **Join:** one setting switches the store. The same journeys run again. Restart it; the data must still be there.
6. A frontend mistake found here is fixed, and its screens are checked again.

## 9. What the build book should add

Found by reading the book code and samples ([research](research/our-input.md)). These are changes to agent 3; the harness can work around most, at the price of guessing.

| Gap | Effect |
| --- | --- |
| Tests, screen states and conditions are words only | a model must turn them into code, and can get it wrong |
| No "now" for the demo data | the harness has to guess the story time |
| `START.md` tells the builder to write `build/chosen.json` into the book | clashes with "nobody writes `/spec`" |
| The screen API (`server.<call>`, `say`, ...) exists only as printed text | the harness must copy it by hand into the runtime, and keep it in step |
| A failure that jumps to another screen cannot pass it a value | 6 broken jumps in one sample |
| Text placeholders are not tied to data (76 of 141 in one sample) | wrong or missing words |
| Layouts leave out parts (194 of 813) | the builder places them by guess |
| Little demo data and a fake picture address | a thin preview |
| 3 motion styles; you asked for 4 | |
| No app icon, splash, country, currency or time zone | cannot meet your app details |
| Open holes and partial books are not marked as blocking | |
| No published format | a change in agent 3 breaks agent 5 silently |
| No way to add one piece of spec to an approved book | a big new feature cannot be added well |

Also: agent 4 (Verify) does not read a build book today.

## 10. Experiments before the harness

Each is small and can change the design.

| # | Try | Decides |
| --- | --- | --- |
| 0 | **The look test:** about 10 animated pieces and 5 screens on a phone | whether the taste and the tools are there |
| 0.5 | **The core test, by hand:** a second agent writes the tests of three form-heavy screens from the book; a coding agent with the intended screen model builds them, given the blocks the harness would send | whether the whole idea holds, before any harness code: screens passing first time, tries, wrong tests, cache reads and writes, minutes and money per screen. Break one screen on purpose: do its tests fail? |
| 1 | Trial builds: time and memory, one broken file, linked libraries in a copy, a screen that crashes while loading, phone bundles without an SDK; a seeded database (PGlite) for each test against the memory store (if quick enough, use the database from the first preview and drop the memory store) | the gate, and how many workers one machine carries |
| 2 | One rich screen on two base libraries, web beside phone, with real taps (sheet, gesture, keyboard) | **HeroUI Native or react-native-reusables** |
| 3 | Type check time and memory at 25 and 120 screens | how fast `check` is |
| 4 | Warm-then-fan-out with the chosen vendor; two workers in two folders (the second must read the tools and shared block from the cache); the cost of the first picture, against `look` answering in words; a wait over five minutes; resume with thinking blocks whole | cache rules and cost |
| 5 | Playwright on web; agent-device and Argent on a simulator | the `look` and `tap` drivers |
| 6 | One 20-screen book, shared parts, one example screen, **three workers**, against one worker | do the screens fit together, and what does a screen cost |

In 0.5, also count the screens the checks would call done that **fail the book's tests when tapped through by hand**. That number says how far to trust the whole harness.

**Stop rule (proposal):** if after 3 tries each the three screens do not pass their tests, or you would not ship how they look, change the design before writing the harness.

This Mac cannot run experiments 2 and 5 on a phone yet: no Xcode and no Android SDK.

## 11. The order of building the harness

| Step | In | It shows |
| --- | --- | --- |
| **0: the runtime** | the template app with the runtime, the server program with a memory store, clock, switches, demo panel; its own tests. **No model, no harness** | the foundation works, and two users see each other |
| **A: one worker** | model port, Pi loop, file tools and guards, generators read from `records.json`, the test writer, one folder, `try`, `done`, `look` in the browser, build log | is one screen any good, does it pass tests it did not write, what does it cost |
| **B: three workers** | copies, `staging/`, publish, `request`, conductor with a task file | do screens built side by side fit together |

Left for later: the fixer as its own job, reviewer, `tap`, phone, backup models, resume beyond skipping finished screens, progress page, edit chat, backend. Step B is experiment 6. **Step 0 is new and is the biggest single piece of work here;** it can be started after experiment 0.5 says yes.

## 12. Where this differs from your requirements

Most were my proposals there, not your words. Each needs your yes.

| Requirements say | This proposes |
| --- | --- |
| HeroUI Native is the base | decide after trying it on the web |
| A worker builds its journey's screens one after another | the same, with a fresh conversation for each screen |
| You look at the examples early | the build waits for your yes |
| `/spec`, `/shared`, `/frontend`, `/backend` | the same, plus `runtime/`, `tests/` and working folders beside the app |
| If `/shared` and the book disagree, `/shared` wins | the book wins, unless you asked for the change |
| One strong worker builds the kit and frame, then the examples | the kit, the calls and the demo data are built side by side first |
| A worker sees a skill's name until it needs it | skills are put in by the job |
| The preview runs on demo data in `/shared` | the same, served by the real server program beside the preview |
| Nothing on who tests | a separate test writer, and tests decide when a screen is done |

## 13. Time and money (a guess, not measured)

With the prices in this repository's `pricing.yaml`, a strong model for the shared parts and tests, and a middle one for screens:

| | Model credit |
| --- | --- |
| One screen that goes well (about 12 model turns) | about USD 0.40 |
| One screen that needs repairs (about 25 turns) | about USD 0.80 |
| Its tests, written by the strong model | at most about USD 0.25 (it assumed all of the book's tests; fewer are written now) |
| One build of 20 screens | about USD 30 to 45 |

The turns and token counts behind this are **my assumptions**, so the real figure could easily be twice as high or half. Time for a build is **not estimated:** there is no measured speed to base it on. Experiment 0.5 measures both.
