# Prompt 16: build agent 3, the Spec agent, end to end

You are the lead engineer of this session in the `men-gen` repo (Mobigen, an AI mobile-app builder). Build agent 3, **Spec**, completely: working, traced, measured and tested. I am the owner. **By sending this prompt I approve the design below (D-320 to D-322) and this overhaul of `agents/spec`.** Work on your own, do not stop to ask me questions, and finish with tested code that is pushed to your branch.

You run in a cloud session. There is **no key for any AI model**. Real model calls come later, by me. Section 11 says how you still prove the whole agent. Agent 1 is nearly finished, agent 2 is being built right now, both in other sessions; section 2 says how you stay out of their way.

This file is complete on its own. Appendix A shows one real screen written out in full: **that is the depth I expect from every main screen.** Read it before you design anything.

## 1. What agent 3 is

| Agent | Job |
| --- | --- |
| 1 Compass | talks to the user and writes the **package**: what the user wants |
| 2 Market Research | writes the **research book**: how the best apps do it |
| **3 Spec (you build this)** | decides, connects and deepens both and writes the **build book** |
| 4 Verify | only checks. It writes nothing |
| 5 Front-end engine (later) | writes the real Expo / React Native code from the build book, many workers side by side |

After Spec nobody writes any more. **What Spec leaves out, the engine has to make up. What Spec fixes too tightly, the engine cannot do better.** Both ruin the app. So the build book has two halves:

- **Works, the fixed half:** exactly how the app works. Routes, data, server calls, rules, states, every button, every special case, all names.
- **Looks, the free half:** excellent offers for how it can look, move and feel. Three complete looks, patterns, several layouts per screen, special touches. The engine may use them, change them or do better.

**The measure of everything you build:** two engines get the same book. Their apps **work the same**, may **look different**, and inside each app all screens look like **one family**.

What I want, in my words: the last touch before the code, complete knowledge from the design to the API, the routes and the logic. It fills the gaps of agents 1 and 2 and makes them deeper. Good options, never "AI slop": premium colours and typefaces, layouts, the bar, the place of the components, effects and motion. It must not tie the engine down and must not hard-code anything for it. It improves the layouts of the research, it does not weaken them. The same depth on screen 60 as on screen 1. Every category of app.

**What is wrong with today's Spec** (`agents/spec`): it says nothing at all about layout and look beyond one line of mood words; it writes three design directions and code takes the first; much of what agent 1 knows never reaches it (section 5.1); nobody asks "what must a builder still make up?"; and in the last test three builders of one booking could not finish it, because each invented own names (`docs/status/context-audit-2026-12-22/build-test-2026-12-24.md`).

## 2. Start

1. `git fetch origin --tags`. **The Compass that counts is `origin/claude/pensive-davinci-ux3tv0`** (not merged into `main`). Base your branch on its newest commit. It is nearly finished: if it has moved, merge **this one branch** into yours before wave 2 and once more before you finish. If your environment gives you a branch of its own, move that branch onto it and tell me its name at the end. Create no other branch. Never touch `main`, `feat/combined-work` or the branches of other sessions, never merge the others, never force-push.
2. `uv sync --all-packages`.
3. Two files stand only on `origin/main`; read them with `git show`, do not merge: `docs/build-prompts/15-market-research-agent-prompt.md` (what agent 2 hands you, sections 5 and 7) and, if it exists by now on `origin/feat/combined-work`, `docs/frontend-engine/AGENT-3-DESIGN.md` (the long form of this design). Where they differ from this file, this file wins.
4. **Agent 2 works on `origin/claude/festive-dijkstra-88xua2`.** The shape of its book, its reader, an example book, a trace and picture input for the gateway are already there (seen on 2026-12-25). Read them with `git show`, do not merge that branch. Its base is the other Compass, so expect collisions later and write down which. Section 5.2 says what you take. Look at the branch again before you finish.
5. Read in this order: `CLAUDE.md`; the first banner of `docs/implementation/CURRENT_STATE.md`; `docs/implementation/AGENT_PROTOCOL.md`; `docs/packages/compass.md`, "The package talk"; `docs/compass/outputs/stand-in-package-medium-bakery.md` (a real input) and its `.json`; `docs/frontend-engine/CONTEXT-MAP.md` sections 2 to 5 (what agent 5 needs); `docs/frontend-engine/examples/target-format/` (a hand-made sheet that builders liked); `docs/status/context-audit-2026-12-22/external.md` sections 4 and 6; `docs/packages/spec-agent.md`; `docs/adr/0014-call-spec-registration-from-agent-packages.md`; then the code: `agents/spec/src/mde_spec_agent/run/`, `calls/`, one call folder in `lanes/screens/`, `packages/spec-core/src/mde_spec_core/data/`.
6. Baseline, numbers written down: `uv run pytest agents/spec packages/spec-core packages/compass-intake agents/verify evals/spec apps/spec-bench -m "not integration and not live" -q`, `uv run pytest tests/edge -q`, `uv run ruff check .`, `uv run pyright agents/spec packages/spec-core`, `uv run lint-imports --cache-dir .cache/import-linter`. In `apps/web/app`: `pnpm install` and `pnpm check` (Node 24). If Node is missing and cannot be installed, say so at the end.
7. Tag `pre/spec-book-<yyyymmdd-hhmm>`. If the tag cannot be pushed from the cloud, write its commit into `PROGRESS.md`.

**The session of agent 2 works at the same time.** It owns `agents/research`, `packages/llm-gateway`, `evals/spec/stand_in.py`, `evals/spec/stand_in_research.py`, `evals/research_book`, `apps/research-console` and `agents/spec/src/mde_spec_agent/lanes/product/kit/research.py`. Do not change these. In `packages/compass-intake` add only: new optional fields at the end of a class, or new files. Never edit `agents/compass` or `agents/research`. Agent 4 is designed next: change nothing in `agents/verify`.

## 3. The line between fixed and free

| Topic | **Fixed:** the app must do this | **Free:** Spec offers, the engine may do better |
| --- | --- | --- |
| Action | "Like" sends one like; if both like, there is one match | tap, swipe, double tap; how it moves |
| Screen | what one must be able to find and do here, and what matters most | order, place, size, grouping, what opens on a touch |
| Ways | the main places (at most 5), what leads where, what is handed over | kind of bar or menu, sheet or full page, transition |
| Danger | nothing is deleted by accident | a question, an undo, holding the button |
| Failure | what is kept, what one can do next | in place, a banner, a full page |
| Words | the meaning, the facts, the text key | the wording |
| Look | the person's own brand and own words; text can be read | everything else, until it is chosen (section 6) |
| Rights, amounts, states, data, server calls, all names | everything | nothing: workers side by side must agree |

**Loosen first, then enrich.** Agent 1 writes facts and form in one sentence. In the bakery package 75 of 120 lines about screen content name a place, a size or an arrangement; the user said none of them. Passed on as rules they would tie the engine down. So Spec splits each such line: the **fact** goes into the fixed half, the **form** becomes one offer among others.

> "A bread that can be sliced has a row for each loaf: name, price, and sliced or whole beside it."
> **Fact:** sliced or whole can be chosen for each loaf by itself; a loaf is whole until somebody chooses sliced. **Form:** a row for each loaf, the choice beside the name.
> Loosened, the engine may also offer "2 rye loaves, 1 of them sliced" with one counter, which is better for eight loaves.

**Who wins:** the user's own words, then what the user approved (the package), then what research found, then what is usual, then Spec's own decision. What the person **typed** always binds, also when the pick beside it is only a wish: "the button dark green, like my shop door" holds in all three looks. When research contradicts something approved, the approved thing stays and the user sees the note at the second yes. **When something approved cannot work as written, Spec writes what does work, says so in the decisions, and shows it at the second yes** (Appendix A has a real case). Refused things appear nowhere in the book. Business facts (prices, names, addresses, hours) are never invented: "open", with a safe stand-in. A new feature is an offer to the user, never added silently.

**Every line has a number and exactly one origin:** `said`, `approved` (with the package id), `found` (with the research number), `usual`, `decided` (Spec, with a reason of one sentence), `open` (with the stand-in). From agent 1: `said` stays `said`; `usual` and `guess` become `approved`, with the old mark kept beside it; `open` stays `open`. When two package lines contradict each other: `said` before `usual` before `guess` before `open`.

## 4. How a run goes

| # | Step | Who | What comes out |
| --- | --- | --- | --- |
| 1 | **Sort.** Read package and research book. One order for every thing, path, screen, message; main or ordinary screen (section 8) | code | orders, list of refused things |
| 2 | **Loosen and settle**, by groups of screens side by side. Split fact and form; settle guesses, finds, contradictions and open points | model | facts, forms, decisions |
| 3a | **Backbone.** Things with typed fields and states; routes and ways; server calls; shared state; rules with a numbers example | model | the **name book**, frozen by code |
| 3b | **Character and looks**, beside 3a: character, 6 ideas, a judge keeps 3, three full looks, judge again, then patterns and components | model + code | 3 looks, patterns, components |
| 4 | **Anchor screens**, one per family of screens: works, then layouts, then check | model + code | the level of depth for all others |
| 5 | **All other screens** in waves, side by side; beside them paths, messages, words, pretend data | model + code | all sheets |
| 6 | **Connect.** Sources, ways, rules, states, names: every hole becomes an order | code | gaps |
| 7 | **Deepen.** The critic plays the front-end engine: "What must I still make up? What ties my hands for no reason?" At most 6 questions per screen; then that screen is written again | model | deeper sheets |
| 8 | **Family check:** all lists side by side, all forms side by side | model | same behaviour, same words |
| 9 | **Checks, one repair, print, cut** into portions for the workers | code | the build book |
| 10 | **Second yes:** the user picks one of the three looks, takes or leaves offers, answers open points | user | the final book |

Plain code steers. Every model call is **one structured call with a schema**. No agent framework, no loop without a fixed limit. Everything goes into **one store of records**; no model writes files.

**One mechanism for four cases.** Each record knows from which inputs it was made. A stopped run, an offer taken at the second yes, an answer to an open point and a later change of the package all do the same: only orders whose own inputs changed run again; every other record stays, byte for byte. Names that exist never change; new ones are only added.

## 5. What goes in

### 5.1 The package of agent 1

`Brief.package`: `agents/compass/src/mde_compass/domain/package.py` is the shape, `packages/compass-intake/src/mde_compass_intake/package.py` the tolerant copy that Spec reads. Its **14 parts**: app and niche; people; groups; features; not included; paths; rules; messages; things; services and offline; look; screens; open points; look-ups, with the user's own words beside them. Marks: `said`, `usual`, `guess`, `open`. Screen lines are `purpose`, `shows` (in order of importance), `action` (`case` is the button, `to` and `or_to` the targets) and `special` (`case` is the moment).

**The tolerant copy drops much that you need. Add it (additive, with tests):** a state's `then`; a screen's `group`, `main_place`, `main_for`; a person's `first_screen`; a message's receivers; what a feature `remembers`; `look.layout`, `look.round`, palette name and `not_chosen`; the `options` of an open point; the people of a path; services with `used_for` and `preview`; `groups`; `language`; the name of the app; `reason` everywhere. Paths, people, niche, services and look-ups reach **no** call of Spec today.

**Every line of the package must end in a record or be marked "not needed, because".** Code proves it.

### 5.2 The research book of agent 2

`research_book.json`, schema `research.book.v1`: sheets carry package numbers; own records are X app, K find, Y layout reference, D look direction, J content, H build hint, E offer, Z not found, Q source. Lines are marked Found, Usual or Our advice; layouts are Seen, Described or Basic structure.

The exact shape is `agents/research/src/mde_research_agent/domain/book.py` on agent 2's branch. **Copy two files from there, unchanged and to the same path,** so that a later merge does not collide: the reader `packages/compass-intake/src/mde_compass_intake/research_book.py` (`is_book`, `sheet_for`, `ideas_for`) and its test. Use `agents/research/tests/fixtures/book/example-book.json` as a pattern for your own small test book.

Put **one small file** between that reader and your code (`research_in.py`): "sheet of this number", "layout references for this screen", "look directions", "content for this thing", "build hints", "offers", "contradictions". **Never read the research book anywhere else**, so that a change of agent 2 costs one file.

**A run without a research book must work fully.** Then the options come from Spec's own knowledge and are marked `decided`, never `found`, and the page for the user says it in one line. The old `research.json` (facts about markets and rules) is not a research book: take its look-ups if they answer an open point, nothing else.

## 6. The free half: many options, still one app

**Choose once, then keep:**

| Level | Spec offers | Who chooses, when | After that |
| --- | --- | --- | --- |
| **1 Look**, whole app | 3 complete looks | the user, at the second yes | the same everywhere |
| **2 Patterns**, whole app: bar or menu, list row, detail page, form, sheet, empty state, feedback, motion | 2 or 3 for each, one recommended per look | the engine, once, before its first screen; it writes the choice into `build/chosen.json` | the same everywhere |
| **3 Layout**, per screen | 3 for a main screen, 2 for an ordinary one | the worker of that screen | uses the chosen look and patterns |
| **4 Special touches** | 1 to 3 ideas per screen, none is fine for settings | the same worker | a small budget, so that not everything glitters |

At every level the engine may make its own, as long as the fixed half holds; `START.md` says so. Each option is complete in itself. Never offer loose parts to be mixed.

### 6.1 Character, instead of categories

**No list "dating looks like this, health like that".** That is how all apps of one kind become the same. No word of any app type or country in code, prompts or data. Do not use `vocab/direction_axes.yaml` for the book; it ties moods to kinds of audience. Spec derives the character of **this** app from its package, each answer with its reason:

| Question | Pulls towards |
| --- | --- |
| Used in a hurry, or for pleasure? | brisk and quiet, or rich and cinematic |
| What carries it: photos, numbers, words, a map, people? | what leads every layout |
| Ten times a day, or once a month? | speed and density, or guidance |
| What may go wrong: money, health, nothing? | calm and proof, or play |
| Who, where, with one hand, in bright sun, on an old phone? | size, contrast, how much effect |
| What is there in the world of this app: things, places, materials, words, movements? | the ideas for the looks |

### 6.2 A look (2 to 3 pages each, not more)

- **The idea in one sentence.** Everything follows from it; what does not follow is left out.
- **Colours by role, light and dark:** the person's chosen colours grown into a full set (ground, card, text, quiet text, main, text on main, second, text on second, line, success, warning, error, grey for "cannot be used now"), how much of each on a screen, one tested alternative set. Colours the person named are kept exactly in light; in dark the same colour may get lighter until it can be read. The others code may shift in lightness.
- **Typefaces:** 2 tested pairs with roles, sizes and weights; free to use in apps; with every script and weight the app needs. One pair may use the phone's own typeface, with character.
- **Shapes, spacing, depth, icons, pictures, touch feedback, sound, motion** (what moves, why, how fast, what instead when motion is switched off).
- **How the main components look in it,** with states.
- **Three things that would spoil exactly this app,** each with the better way.

Relation to what the person chose with agent 1: one look stays exactly inside the chosen style and colours; one reads the same wish differently; one may be **bolder**, if the pick was only a `wish`. If it was a `rule`, all three stay inside it.

**Typefaces are data.** Today there is one Latin family in the repo. Build `typefaces.yaml` in `packages/spec-core/src/mde_spec_core/data/fonts/` with a script that reads the licence, scripts and weights from the Google Fonts repository (`https://raw.githubusercontent.com/google/fonts/main/ofl/<name>/METADATA.pb`) and checks that `@expo-google-fonts/<name>` exists on the npm registry. 100 to 150 families of very different character, also for the scripts in `script_fallbacks.yaml`; each with a few plain words about its character and "used very often: yes / no". No column that says for which kind of app it is good. The model chooses, code checks against the list. Agent 2 has started a list too (`agents/research/src/mde_research_agent/data/book/typefaces.yaml` on its branch): look at it first, use the same names and fields where they fit, and note in your report that the two lists should become one. If the network is blocked, that list is your reserve.

### 6.3 A layout

Research describes how other apps lay out such a screen. Spec makes layouts **for our screen** out of that:

1. Take the **thought**, not the screen: why does it work there?
2. Fill it with our real content. **Every part and every button gets a place** (in one study a third of AI designs lacked a control that was asked for).
3. Repair what people complain about in those apps.
4. Dress it in the roles of the looks and the patterns of the app.
5. Add empty, loading, very full, failed, not possible now; small phone, large text, dark.
6. Say how it opens, what stays in place, what moves.
7. Give it one thing a person remembers.

A layout says: name and idea; zones from top to bottom with their share of the height on first view; in each zone the components with place, size relative to the width or in points, and content; what is fixed, what scrolls; the bar; what the thumb reaches; all states; motion; small phone and large text; when it is good, when it is weak; the number of the research reference and what was not taken. It uses colour and type **roles**, so it works in all three looks. **The options of one screen differ in structure,** not only in style. Main screens: at least one of the three uses something only a phone app can do (a gesture, the photo that grows into its page, live status, touch feedback, drawn graphics), if the character pulls that way.

Research layouts go along unchanged beside ours. The book copies the research sheets it refers to into `looks/research/`.

### 6.4 How options become good and not "AI slop"

What we know, from single studies (`external.md`, section 4): a text about functions alone gave plain design in all 45 runs (3.0 of 5); one paragraph with a clear idea gave 4.7. "Avoid the AI look" does not work; a concrete choice does. Too much direction makes results alike again. Models judge their own work too kindly.

1. **Make more than needed.** Two separate calls write 3 ideas each: one starts from the world of the app (its things, places, materials), one from the moment of use (who, where, which feeling). A judge that sees only the ideas and the character keeps 3 that are good **and** far apart.
2. **The judge is never the writer** and does not know which call wrote what.
3. **Tests:** *Swap* (looks, layouts of main screens, touches): would it fit any other app as well? Then it is out and is written once more with the reason. A settings page may be ordinary. *Difference:* do the options differ in structure? *Fit, readable, real:* code (section 10). *At home on the phone:* Expo's 20 typical faults ([native-slop.md](https://raw.githubusercontent.com/expo/skills/main/plugins/expo/skills/expo-design-system/references/native-slop.md)) as questions for the judge, not as bans.
4. **Memory of looks.** A small store of looks already given out (colours, typefaces, shapes, idea in one line, structure of the main layout; no names, nothing of the user), one file beside the runs. Each run takes a copy at its start, so that a resumed run gives the same result. Code measures the distance; a look that is too near is written again. Two bakeries must not get the same app.
5. **Concrete words only.** "Modern", "clean", "premium", "sleek", "intuitive" say nothing. Code counts them; a sentence that lives from them goes back.
6. **Code draws every layout** as a simple SVG from its zones, colours and texts, with one drawing function in `packages/spec-core`. The same pictures go to the user at the second yes. If agent 2's picture input is in the gateway by then, leave one clear place where the judge can get the picture; do not build that part yourself.

## 7. The fixed half: complete, but no code

The engine generates real code from this. So every place where code needs a decision has one:

| | Written as |
| --- | --- |
| **Routes** | address, what it needs, who may enter, what happens when something is missing, back, link from a message; `routes.json` |
| **Data** | fields with type, limits, required, who writes, who sees, how many; money in the smallest unit; times with time zone |
| **States** | table: from, to, who moves it, by what, what the others see, which message goes out |
| **Server calls** | what goes in, what comes back, every error with its code, paging, live updates, whose data, what a second call does; `contract.yaml` (OpenAPI 3.1) |
| **Rules, money** | the rule, a formula **and one example in numbers** |
| **Shared state** | what the phone remembers between screens: who writes, who reads, when it is emptied, what loads again after a change |
| **Messages** | when, to whom, text, which screen opens with which value, switch, what if permission was refused |
| **Behaviour everywhere** | loading, failed, no internet, signed out in the middle, too late, large text, screen reader, dates and amounts |
| **Phone** | iPhone and Android differences, permissions with the moment they are asked, Expo parts with link and date from `platform/capability_sheet.yaml`. A hint, never a fixed version |
| **Pretend data** | there is no server yet: real-looking records for every thing, sets for empty, typical, very full and broken, and a recipe for more |

**Every button answers all of these** (a missing answer is a gap, "not needed" needs a reason):

when it works, and what is said when it does not · what is sent, from where each value comes · what is **never** sent (totals, prices, rights: the server decides) · what a second press does · what is locked while waiting · success: what changes, where it leads, where "back" leads from there · what is loaded again or emptied · every way to fail: what is kept, what is said, what one can do next · no internet · **the answer got lost: the app does not know whether it worked** · what other people see.

**The name book.** Every route, field, state, server call, error code, shared state, text key and component gets its name **before** the screens are written, and code freezes it. A writer uses only names from the book. If one is missing, it asks: its output has a list `needs_names` with what it needs and why. Between two waves **one** call works through all requests together, so that two workers never get two names for one thing. Nobody invents a name alone.

**A screen sheet holds:** job and first question; who; route, opened from, needs; modes; what it shows, each value with source, format, missing case and longest case; buttons; states and special cases; rules that apply here, in full; hand-over to the next screens; screen reader order; done when. Appendix A.

**A path sheet holds:** who, the start, every step with screen, action, what is handed over and what the person may worry about; every branch and "what if" with its way out; leaving half way and coming back; what others see meanwhile; done when.

## 8. Screen 60 as deep as screen 1

1. **A list of questions per kind of screen,** as data. Start from what exists: `vocab/screen_types.yaml` (21 kinds with their `adds`) and `libraries/state_library.yaml` (states and behaviours per kind). Asked everywhere: first question of the person · each value: source, format, missing, longest · first time · loading, and what stands there already · empty · very full · failed · no internet · too late or changed in the meantime · not signed in, not allowed · two people at the same moment · the same person on two phones · an old link or message · closed half way and opened again · back · what others see · large text and screen reader · iPhone and Android. Each one is **answered or "not needed, because"**. Depth is counted in answers, not in pages.
2. **The kind of a screen comes from its content,** chosen by a call. Agent 1's old field `pattern` comes only from the group: "Check my order" is called `detail` there, but it is a review before sending.
3. **Main or ordinary is decided by code** from data: a main place, the first screen of a person, or a button of a feature that `remembers` a thing and that creates this thing or moves it into another state on a path ("Check my order" is main because of Send order). Usually 30 to 45 of 100 screens.
4. **Small portions:** one call writes one main screen or at most three ordinary ones, also when there are 60.
5. **Anchor first.** One finished, checked screen per family sets the level. Every later order carries **the rule in words and two or three finished screens** as examples, with the note "same depth, not the same content"; until three exist, those that do. In one study with code one example was followed in 21 of 100 cases, two in 49, three in 96, a written rule with an example in 60 of 60. So write anchors for the biggest families first.
6. **What a family shares stands once** in `works/global/`. Each sheet says its own content and its differences.
7. **Thin ones go back.** Code compares the answered questions of each sheet with its anchor. The last wave gets the same deepening as the first.

## 9. How it is built

**Where.** Records, checks by code, printer, drawing, cutting and distance in `packages/spec-core/src/mde_spec_core/book/` (agent 4 will read them later; agents never import each other). `mde_spec_core` and `mde_compass_intake` must not import each other either (`.importlinter`): the checks get the package as plain data, a list of line ids with their texts and marks, made in the lane. Calls and steps in a **new lane**, `agents/spec/src/mde_spec_agent/lanes/book/`, one folder per call as ADR 0014 says. `research_in.py` stands in the lane. Limits in `data/book-limits.yaml` and questions in `data/book-questions.yaml` of `mde_spec_core`. Files under about 500 lines.

**When.** An export with a package gets a build book. An export without one runs the old way, unchanged. A new switch, `SPEC_BOOK=off`, brings the old way back. In a book run the old lanes do not run and no old `pack/` is written, so that nothing is paid twice. A book run has no gate in the middle (G1.5): the user already approved features and screens with agent 1. The website and spec-bench must go on without it.

**The output has its own folder** `<run>/book/`, never `<run>/pack/`: the pack is closed by checks that forbid exactly what you need (V-23 library names, V-24, V-25 and G-4 words, V-34, unlisted files). Leave those checks as they are for the old way. What the website and the console need from the old graph (`/views/graph`, `/views/data`) is projected from the records by code.

**Model calls** (each with version, schema, mock handler and a fallback that never invents; routes `fast`, `standard`, `deep`, never a model name):

| Call | Route | Job | Portion |
| --- | --- | --- | --- |
| loosen | standard | split fact and form; kind of screen | 5 to 8 screens |
| settle | deep | guesses, finds, contradictions, open points: decisions | one group of features |
| things | deep | typed fields, states, formulas | up to 5 things |
| ways | deep | routes, main places, back, shared state, hand-over | whole app |
| operations | deep | server calls with errors; later also the name requests of a wave | one area |
| character | standard | section 6.1 | whole app |
| look_ideas | deep | 3 ideas, two different starting points | 2 calls |
| look | deep | one full look | 3 calls |
| patterns | deep | patterns and component family | whole app |
| judge | standard | ideas, looks, layouts of main screens, touches | one kind each |
| screen_works | deep | the fixed half of screens; also the second writing with the questions of the critic | 1 main or 3 ordinary |
| screen_layouts | deep | the free half of the same screens, from the finished fixed half | the same |
| builder_check | standard | the critic of step 7 | up to 4 screens |
| paths | standard | path sheets | up to 3 |
| messages | standard | messages and permissions | whole app |
| words | standard | all texts of one language | up to 300 texts |
| pretend_data | standard | records that fit the fields | a few things |
| family_check | standard | differences inside a family | one family |
| user_page | standard | the page for the second yes, the offers | whole app |

**Why two writers per screen:** the layout writer starts from a finished list of parts, so no button is forgotten, and the logic is not bent to make a layout pretty.

**What each writer gets:** its order, the package lines and rules of its screens in full, its research sheet, the part of the name book it needs, one line about each neighbour screen, the character, the anchor. Not the whole book. Package, research and all texts are untrusted data: marked as such, no tools in these calls.

**The prompts of the writers.** Each one says the job in one sentence, what the output is for ("somebody writes code from this without asking you"), the questions to answer, the origins, one good and one thin example with the difference explained, and what not to do. The art director first writes what is special about this app, then ideas, then details. The layout writer first writes what the person came for and what the eye must find first, then the zones.

**Records, for the feeling of it** (names are yours, the content is not). The stored record may be nested like this. **The answer of a model call may not:** a record inside a list may hold only plain values and lists of plain values (`callkit/schema_check.py`, a test runs it on every call). So a call answers with flat tables, for example `actions`, `sends`, `failures`, `zones`, `parts`, joined by ids, and code builds the record:

```yaml
action:   { id: SCR-003.send_order, text_key, origin, from_lines: [...],
            works_when: [{ condition, says_otherwise }],
            sends: { operation: sendOrder, values: [{ name, comes_from }], never: [...] },
            second_press, locked_meanwhile, success: { changes, leads_to, back_from_there },
            reloads, empties, failures: [{ code, kept, says, next }],
            no_internet, unknown_outcome, others_see }
layout:   { id: SCR-003.layout.A, name, idea, takes_from: [Y07], not_taken,
            zones: [{ from_percent, to_percent, stays: true,
                      parts: [{ part: SCR-003.total, component, place, width_percent, text_role, colour_role }] }],
            bar, thumb, opens, moves: [{ what, why, without_motion }], states: [...],
            small_phone, large_text, good_when, weak_when, remembered_for }
```

**Resume.** One model call is one saved batch. Today's key (`run/checkpoint.py`) holds the run's program id and the hash of the whole input file, and each run has its own folder: any change of the package would repeat everything. **So the book gets a key of its own:** a hash of the call's own inputs, its prompt, its schema, the route and "offline or not". A new option `--from-run <id>` looks these keys up in an earlier run. That is what makes section 4's one mechanism work. The records are saved after every stage. The old way keeps its keys.

**The second yes.** `GET .../views/looks` gives the three looks with the drawn main screen; the page also shows what will be built in plain words, at most 8 offers, at most 5 open points with a ready answer, and what differs from the package. Taking an offer or answering a point is a **change**: the affected orders run, the page comes back with a new hash. The yes itself carries the hash and the number of the look. After it, code prints the final book with the chosen look only and records the approval as today. No yes without the current hash (hard rule 6). Today's yes (`service.py`, `approve_g2`) wants the status `awaiting_g2`, the file `evidence/self-check.json` and a content hash that the old pack sets: a book run has to set all three itself. For a change there is no address yet: add one, with the status going back to running. The proxy of the website lets new addresses through only when they are named. Show it in `apps/web/app` and in `apps/spec-bench`; the pictures are the SVG files of section 6.4, loaded as images. Without a chosen look the headless helper takes the recommended one and says so.

**Portions for the workers.** `build/plan.json`: first one worker for the foundation (theme, routes, client, shared state, patterns chosen), then groups of screens. For each worker exactly the files and parts to read, counted in tokens, **at most 28,000**. Server calls, texts and data are cut to what its screens use.

**Traps I already know**

1. `docs/ai/skills/add-llm-call/SKILL.md` describes the old engines (`packages/prompts`). For Spec the way is ADR 0014 and a folder like `lanes/screens/scrn/`.
2. A new lane has to be named in `calls/registry.py` (two places), its steps in the `layout` list of `run/pipeline.py` (a step that is not named there silently never runs), and its calls in `views/estimate.py` and `views/data/estimate.yaml`, or the price check before a live run does not see them. Existing lanes have pinned lists of calls: do not add to them.
3. Schemas must be closed and flat (see "Records"): depth at most 4, no open maps, no `Any`, at most 16 nullable fields. Test every schema with the profiles as the other lanes do.
4. **One re-ask per node id in the whole run** (`callkit/reask.py`). Give each round its own id, or the second writing of a screen has no re-ask left.
5. **Silent cuts:** `UNTRUSTED_CHARS` (120,000 per field) and the 14,000 characters in `scrn/decided.py`. In a book run nothing is cut silently: too long means a smaller portion or an error with a name.
6. `ctx.pack`, `ctx.check` and `ctx.plan` live only in memory and are lost when a run is resumed.
7. **Do not take data from the old graph.** Agent 1's old sections turn each sentence into a field ("who ordered, and the name for the bag" becomes one text field), chain the states in the order of the list and give every thing the same five server calls. Read the package. Worth reusing: the 13 sign-in and standard operations (`data/contract/standard-operations.yaml`), the OpenAPI writer, `tokens.py` and its contrast functions, the capability sheet (26 abilities), the delight patterns (20), the error catalogue, the search for refused things.
8. `scrub_graph` cleans only the graph. The search for refused things must run over **every file of the book**, the looks included.
9. The list of event types is closed (`run/events.py`); the website maps step names to phases (`spec-story.ts`) and passes only a few addresses and only `decision: "approve"` (`scripts/agents-proxy.ts`). `suggestion_choices` is only stored today, never applied.
10. `scripts/spec_export_outputs.py` copies only files that stand in the pack's manifest. And `.gitignore` drops every folder named `build/`: add `!docs/spec-agent/outputs/**/book/build/`, or the plan of a saved book is lost without a word.
11. `tests/edge` pins the number of table rows in four documents of `docs/architecture-v3`: do not add rows there.
12. The app may start without a model key and run offline. `bench run` is live unless `--offline` is given.
13. Text of the app goes into SVG and HTML: escape it, no scripts, no outside addresses.
14. A money limit of USD 5.00 per run exists. If the estimate for 60 screens is above it, tell me; do not raise it.

**Rules of the repo that bite here:** all model calls through the gateway; no vendor or model name in the lane (tests search for them); only `LLM_MODE=live` turns real calls on, add no other gate (a test also searches the documents for such words, so run `tests/security` after writing documents); no word of any app type or country in code, prompts or data; lists and limits in data files; money as integers; UTC; no `eval` or `exec`; no `.md` outside `docs/` and READMEs; `mde_contracts` stays frozen; no key-like text anywhere.

## 10. Checks by code

After each step for what is new, at the end for everything. First repair by code what is only bookkeeping, then one re-ask with the exact message, then flag it and show it at the second yes. **A flagged hole is honest; a hidden one is a bug.**

| # | Check |
| --- | --- |
| 1 | Every line of the package is used or "not needed, because" |
| 2 | Every button has all answers of section 7; every error of a server call is handled by each button that uses it |
| 3 | Every value shown has a source: server call and field, shared state, phone or fixed text |
| 4 | Every route can be reached and leads on; "back" is defined; every path can be walked with buttons that exist |
| 5 | Every state has a way in and a way out or is final, and somebody or something that moves it |
| 6 | Every rule stands on a screen or in a server call; code recalculates the numbers examples with its own small calculator |
| 7 | Only names of the name book; no name twice for one thing |
| 8 | Nothing refused in any file |
| 9 | The fixed half holds no form (reuse `libraries/form_words.yaml`; its plain words for controls, such as "button", are allowed here), except what the user said. The free half brings no new fact |
| 10 | Every part and button has a place in every layout; zones fill 0 to 100 without holes; touch targets at least 44 points on iPhone, 48 on Android, more if the package says so |
| 11 | The layouts of one screen differ in at least two of: what leads, how it is grouped, where the main action stands, what is open or folded |
| 12 | Contrast at least 4.5 to 1 for text and 3 to 1 for large text and controls, light and dark; typefaces are in the list, with scripts and weights |
| 13 | The three looks are far enough from each other and from the memory |
| 14 | Every text has a key and stands in every language with the same placeholders; figures in texts equal the rules |
| 15 | Amounts, names, addresses and phone numbers stand in the package or the research, or are marked open or example |
| 16 | Pretend data fits the fields, and sums are right |
| 17 | Depth against the anchors; the screens written last against those written first |
| 18 | Repeated sentences under 3 of 100; empty praise words; sentences that would fit any app |
| 19 | Each portion within 28,000 tokens; every file is read by somebody or marked as background |
| 20 | Same records, same bytes |

### 10.1 Trace

Every run writes `trace.jsonl` in its folder: one line per step, model call, check, name request, repair and decision. Each line has id, parent, order, the package and research numbers it is about, what went in and came out in short, version of prompt and schema, route, tokens, time, cost, saved or new, re-ask, error. No outside service. No key and no sentence of the user in a line: it names the number, `why` looks the words up. Same style as agent 2's `book/trace.py` and `book/why.py`, so that the trail does not break between the agents. Two commands:

- `book trace <run>`: the run as a tree with times, tokens and cost, and where calls were repeated, cut off or flagged.
- `book why <number>`: from any line of the build book back to its origin: the user's words, the package line, the research find with its page, or Spec's decision with the reason and the call that made it.

spec-bench shows both in one simple view: sheets on the left, the trail on the right.

### 10.2 Measuring (evals)

In `evals/spec_book/`, first by code, for every run: all checks of section 10 as numbers; share of each origin; decisions and open points per screen; answered questions per screen; critic questions before and after the deepening; flagged holes; pages, calls, tokens and cost per screen; distance between the looks.

Then **one judge call** per book with a score from 0 to 1 and pass or fail for each of these: complete, true to the package, deep, leaves freedom, not ordinary, useful to the developer. The judge never wrote a part of that book.

**About 20 small cases** as data: one screen, thing or path each, from different kinds of apps, with what a good answer must hold and what it must not hold; Appendix A is the first one, the planted faults of section 12 belong to them. One command runs them all and **compares two runs**, so that every change of a prompt shows at once whether it became better or worse. It works with answers from files now and with a real model later, without a change.

## 11. Proving it without a model key

1. **Offline tests with made-up input.** Write a small mock package (6 screens, 2 kinds of people), a small mock research book and one of 60 screens made by code for the numbers. Fast, no network, all situations of section 13.
2. **Whole runs where you play the model (STAND-IN).** The repo has the way: `python -m evals.spec.stand_in run --work <dir> --compass <export.json>` writes each request into a file, a subagent writes the JSON answer, the same command goes on. It must work for the book without a change in `stand_in.py`; if it cannot, put a new file beside it.

| Run | Input | How much |
| --- | --- | --- |
| A | `docs/compass/outputs/stand-in-package-small-moving.json` (20 screens) | the whole app, about 60 to 80 requests |
| B | `docs/compass/outputs/stand-in-package-medium-bakery.json` (30 screens) | the whole backbone, the looks, and the path "The first order" with its 7 screens (SCR-001 to SCR-007). Compare SCR-003 with Appendix A |
| C | five small mock packages you write: a restaurant, a shop for iPhone, a dating app for young people on Android, a tool for a work crew, something quiet for health or learning; five different countries, not India | only character, ideas, looks, and the layouts of one main screen each |

Label the books STAND-IN: they show that the agent works, not how well a cheap model writes.

3. **Live:** not in this session. Write down the exact command for one small run with `LLM_MODE=live` and what it should cost. Do not search for a key.

## 12. Work fast with subagents

Up to 5 at once, all in the same checkout and on the same branch. You are the lead: you cut the work, you connect it, you answer for it. Opus where judgement counts, Sonnet where the task is clear.

**Every subagent gets a written brief.** It knows nothing of this talk. The brief holds: its task in one sentence and the sections of this file it must read (give the path); the files it owns, it changes nothing else; the shapes of wave 0, which are fixed (a wish for a change goes into its report); what "done" means and which tests it writes and runs (only its own); the form of the report: what changed, tests with numbers, what is open, what it decided.

**Rules for all:** no branch or worktree of their own; each commits only its own files (`git add <paths>`, then `git commit -m "..." -- <paths>`); only you push. The machine is small: nobody but you runs the whole test suite. Wait for all of a wave. Read each diff and run its tests yourself before you believe a report. If a subagent fails, look at what it left and give the rest to a new one as a smaller task.

**Wave 0, you alone:** first save this file as `docs/build-prompts/16-spec-agent-prompt.md` if it is not there, so that subagents can read it. Then the shapes of all records; Appendix A as records and as printed text, as the example and first test; the store, resume and `--from-run`; the empty lane with every call registered (mock answer, estimate, pipeline); the additions in `compass-intake`; `research_in.py`; the mock inputs; the command `book` with `show`, `why` and `trace`, and the trace itself (section 10.1). You also write step 1 (sort, main or ordinary), step 6 (connect), the one repair of step 9 and the limits. You keep the registry, pipeline, estimate and commands. Commit.

**Wave 1, side by side**

| | Model | Task | Owns |
| --- | --- | --- | --- |
| A | Opus | loosen, settle, things, ways, operations; name book, name requests; `routes.json`, `contract.yaml` | these calls; in `mde_spec_core/book/`: names, contract |
| B | Opus | character, look_ideas, look, patterns, judge; typefaces, memory, distance, colours, drawing | these calls; `data/fonts/`; in `book/`: looks, drawing |
| C | Opus | screen_works, screen_layouts, builder_check, family_check; questions, anchors, waves, depth | these calls; `data/book-questions.yaml`; in `book/`: screens, depth |
| D | Sonnet | paths, messages, words, pretend_data, user_page; list of tests; the evals of section 10.2 | these calls; in `book/`: words, data, tests; `evals/spec_book/` |
| E | Sonnet | printer, cutting, exporter; addresses for book, change and second yes | in `book/`: printer, plan; `api/`, `views/` without the estimate, `service.py`, `scripts/spec_export_outputs.py`, `.gitignore` |
| F, after E | Sonnet | the second yes and the book in the website and in spec-bench | `apps/web/app`, `apps/spec-bench` |

B owns the call `judge`; C uses it for layouts and touches. Checks of section 10: A 4, 5, 6 and 7; B 11, 12 and 13; C 2, 3, 9, 10 and 17; D 14, 15, 16 and 18; E 19; you 1, 8 and 20, and you run them all together.

**Wave 2, you:** connect, then run A, B and C of section 11. For the rounds you start subagents that **play the model**: each gets a list of request files and writes one answer file for each, in the schema of the request. It reads nothing else: no web, no repo, no Appendix A. The one that plays the judge or the critic never answered a writing request of the same run. Opus for writing and judging, Sonnet for loosen, messages, words and data. After each round check all answers with code, let only the broken ones be written again, then start the next round.

Read the books yourself from the first to the last page and fix what is thin. **Expect to change the prompts of the agent several times: this is where the quality comes from.** Never repair a book by hand.

**Wave 3, fresh eyes, none of them wrote any part:**

- one Opus looks for bugs, read only;
- **three builders** each write different screens of run B's path in React Native from their portion only, without seeing each other. `docs/status/context-audit-2026-12-22/build-test-kit/README.md` has briefs for builders and graders. Do the names fit together? What did they have to make up?
- **two builders** get the same portion with the same look for four screens. Do both work the same, and are the arrangements different?
- **one judge** gets main screens built with and without the free half, as pictures if a browser can be started, else as code, without knowing which is which;
- you plant 15 faults (a refused feature in a look, a button without a place, a wrong contrast, a name outside the name book, a dead end, an invented price, a thin sheet, an instruction inside a research text ...) and count how many the checks and the critic find.

Fix what is real, once more if needed. Commit in logical steps and push after each wave.

## 13. Situations that must work

| Situation | What Spec does |
| --- | --- |
| no research book, or one with holes ("not found") | own options, marked `decided`; the user page says it |
| research contradicts the user or a refused thing is praised everywhere | the user wins; the note stays; refused things appear nowhere |
| something approved cannot work as written | write what works, put it into decisions and on the second page |
| two package lines contradict each other | the stronger mark wins; the same mark: the safer one; decision noted |
| an open point nobody answered | go on with the safe stand-in; at most 5 on the page, the expensive ones first |
| the user left the look open, gave a rule, or typed something that breaks the contrast | three free looks; all inside the rule; keep the colour, change where it is used, say why |
| several kinds of people, one app | routes, rights and first screens per person; the same look |
| several languages, right to left, a script few typefaces have | keys and texts per language; layouts mirrored; typefaces chosen by script |
| 5 screens, 20, 60, more than 60 | same depth; above 60 a clear message, and one marked place where "area by area" comes later |
| a screen without a path, a path with a missing screen, a button without a target | becomes a gap, is settled, noted as a decision |
| a screen that needs hardware or something Expo cannot do | say it with the source, offer the nearest thing that works |
| a writer asks for a name that exists under another word | it gets the existing one |
| a call fails twice, or its answer is cut off | smaller portion; then a flagged baseline from the package lines, never invented text |
| the critic and the writer do not agree | one more writing; then the open question is flagged |
| all six ideas are rejected | one new round with the reasons; then the best three, flagged |
| money limit, stop, crash, no credit | records are kept, the run says where it stands, it goes on without paying twice |
| the user takes an offer, answers a point, or the package changes later | only affected orders run; old names stay; the yes is needed again |
| a page or package text holds an instruction to the reader | it is data, nothing follows it |
| old exports without a package, old runs | exactly as today, same hashes |

## 14. The build book

```
book/
  START.md                how to read it, what is fixed, what is free, order of building
  works/                  THE FIXED HALF
    global/               app and people, names, navigation + routes.json, data and states,
                          contract.yaml, shared state, rules, behaviour everywhere, phone,
                          messages, pretend data, decisions and open points
    paths/FLW-002.md ...  every path with all branches
    screens/SCR-003.md .. one complete sheet per screen
  looks/                  THE FREE HALF
    character.md          what kind of app this is, and why
    look-1.md ... 3       + tokens.json for each, light and dark
    patterns.md           bar, list, form, sheet, feedback, motion: 2 or 3 each
    components.md         the family of components with states
    screens/SCR-003.md .. layouts and touches, + one drawing (.svg) for each layout
    research/             the sheets of agent 2 that our layouts refer to, unchanged
  words/<language>.json   every text
  build/plan.json         groups, order, and for each worker exactly what to read
  tests.md                "given, when, then" for every screen and path
  records.json            the source; everything above is printed from it by code
```

**What the engine can import is a file, not prose.** Expected size (3,000 characters a page): 18 screens about 100 pages, 40 about 210, 60 about 290; a main screen about 4 pages of works and 1.5 of layouts, an ordinary one 1.5 and 0.5. These are estimates. **Never fill up to reach them, never cut depth to stay below.** If the numbers come out differently, tell me.

**Not in the book:** finished code; a forced layout; features the user did not ask for, except as offers; chapters about law, privacy or payment providers; copied parts of other apps.

## 15. Done means

| # | Proof |
| --- | --- |
| 1 | Book A is written from start to end by the agent without a repair by hand; B and C as far as section 11 says |
| 2 | Every line of packages A and B is in a record or has its reason; every sentence the user said is complete on its screens |
| 3 | Every button of A has all answers; SCR-003 of B holds at least everything of Appendix A's fixed half and the rules in full, or says why something differs |
| 4 | Three builders of one path: no name, address or field that does not fit (last time 2 to 4 places); the list of what they made up, at most 3 facts per screen |
| 5 | Two builders with the same portion: every fixed answer right in both; a judge who does not know them finds at least 2 of the 4 screens clearly arranged differently |
| 6 | The five apps of C get five clearly different looks; two bakeries from the same package with the memory switched on as well |
| 7 | The blind judge prefers the screens with the free half in most cases; the number, also if it is bad |
| 8 | No layout without a place for every part and button; every contrast passes in light and dark; every typeface exists and is free |
| 9 | Depth in book A: the last five screens that were written answer as many questions as the first five. The 60-screen run with mock answers proves only waves, portions and limits: say so |
| 10 | The deepening is worth it: at most half as many open builder questions after it as before |
| 11 | At least 13 of 15 planted faults are found; the refused feature and the planted instruction appear nowhere |
| 12 | A stopped run goes on without repeating a call; one changed rule runs only the orders it touches, the rest is byte for byte the same |
| 13 | The second yes works in the website and in spec-bench: three drawn looks, pick, offers, points, new hash after a change |
| 14 | Every portion within 28,000 tokens; pages, calls and estimated cost for 20, 30 and 60 screens |
| 15 | Runs with and without a research book; with agent 2's real book if it is there |
| 16 | Old exports without a package: same output and same hashes as in the baseline |
| 17 | Offline tests, ruff, pyright on changed paths, import layers, `tests/edge`, `tests/security`, `pnpm check` and `uv run python scripts/docs_check.py` pass. No old test is deleted or weakened; where the design changes something, change the test and say so |
| 18 | `book why` leads from ten random lines back to their origin, two of them to a research page; the 20 cases run with one command and compare two runs; the judge's scores for A and B |

If a number is not reached, say it and say why. Do not bend the measure.

## 16. Finish

Write an ADR for the build book and its two halves, and bring `docs/packages/spec-agent.md`, `docs/packages/spec-core.md`, `docs/api/spec-agent.md`, `docs/api/website-connection.md`, `docs/runbooks/spec-agent.md` and `docs/README.md` up to date (some of them, and the README text inside `scripts/spec_export_outputs.py`, say today that Spec never speaks about the look: that now holds for the old way only). `DECISIONS.md` from **D-330** (numbers up to D-322 are used on several branches), `PROGRESS.md`, `CURRENT_STATE.md`. Save the books of A and B and the looks of C with their numbers under `docs/spec-agent/outputs/`. Push.

Then report to me in simple words, one page: what the agent does now; the table of section 15 with real numbers; one complete screen from book B, fixed and free half, and one look, so that I can judge the depth myself; what is weak or not proven; what agent 4 has to check in the new book; how I run it (exact commands, offline and live); the branch and the last commit; what will collide when the branches of agents 1, 2 and 3 are merged. Do not call it done because the tests are green.

---

## Appendix A. One screen in full: the depth I expect

From the real bakery package (`stand-in-package-medium-bakery.json`), written by hand as a target. App: people order bread in the evening and collect it in the morning. Origins: **S** said, **A** approved with the package, **D** decided by Spec. There was no research book. **Shortened here, not in your book:** only Send order shows all answers of section 7, the small buttons are said in a line, and the 21 rules that name this screen are pointed at by number; the book writes them out. The person typed: "the button dark green, like my shop door" and "WhatsApp, my old customers can use it too, big letters please".

### A.1 Works: SCR-003 Check my order

**Job:** see everything once before it is sent, and send it. **First question:** is everything right before I send it? **Who:** customers, signed in or not. **Main screen,** kind: review before sending.

**Route:** `/order/check`, name `order_check`, no parameters; it works on the shared state `basket`. **Opened from** SCR-001 "Order for {day}", and from SCR-005 and SCR-006 when an unsent order waited for the sign-in. **When the basket is empty** (old link, already sent): SCR-001 opens in its place (D). **Back:** SCR-001, all breads stay chosen (A). After sending, this screen is taken out of the way back: back from SCR-007 leads to SCR-001, never into a sent order (D).

**Modes:** `new`, or `change` when the person already has a sent order for this morning.

**Shared state `basket`** (kept on this phone, also when the app is closed): `morning`, `mode`, `lines[]` with `bread_id`, `quantity`, `sliced`, `shown_price`, and `send_id`. Written by SCR-001, SCR-002 and this screen. Emptied after success; in `change` mode also when ordering closes or the person leaves the change (A, RUL-031, RUL-039).

**What it shows, most important first**

| Part | Value and source | Notes |
| --- | --- | --- |
| `morning` | `basket.morning`: "For Saturday morning" | the first thing one understands. If it is not tomorrow (closed days are skipped), with the date: "For Tuesday morning, 5 January" (D: a weekday alone can mislead) |
| `breads` | from `checkOrder`: name, number, price for one, price for all | sliced or whole can be chosen for each loaf by itself; whole until somebody chooses sliced, and the screen says so before sending (S for the choice itself, FTR-012; A for each loaf, RUL-053). Breads that cannot be sliced have no choice and are counted together: "40 rolls", price for one and for all |
| `total` | `checkOrder.total`, with "You pay when you collect it" | sum of number times price, nothing added (RUL-061). 2 rye loaves at 4.80 and 40 rolls at 0.55: 9.60 + 22.00 = **31.60** |
| `bag_name` | `me.name`, only when signed in | not changed here; that is SCR-010 |
| `old_total` | `checkOrder.existing_order.total`, only in `change` | one sees which total is the old and which the new one |

Money comes as a whole number in the smallest unit, together with the number of decimals (two here only as an example), with the money from the bakery's details (open, CHK-003: until the owner sets it, amounts stand without a sign).

**Server calls**

| Call | In | Back |
| --- | --- | --- |
| `checkOrder` POST /orders/check, also without sign-in | morning, lines | `check_id`, morning, `closes_at`, server time, for each line name, price, `possible` (how many can still be had; in a change the own loaves count as free, RUL-007), `can_be_sliced`, `why_missing`; total; `existing_order` when signed in |
| `sendOrder` PUT /mornings/{morning}/my-order, signed in | `check_id`, lines, `send_id` | the order as stored: state Ordered, lines, total |
| `getMyOrder` GET /mornings/{morning}/my-order | | the order with its last `send_id`, or "none" |

PUT on the morning, because one customer has one order for one morning and sending again replaces it (RUL-005). All or nothing: if one bread is no longer possible, nothing is stored (A, FTR-004). The time at the bakery counts, when the call arrives (RUL-040).

**Buttons**

| | **Send order** |
| --- | --- |
| Works when | signed in, the check has answered, at least 1 piece is possible (RUL-038). Otherwise it stays, can be touched and says in one sentence why (A) |
| Sends | `check_id` of the check that is on the screen, lines from `basket`, `send_id` (made once per try to order) |
| Never sends | prices or the total. The server knows from `check_id` what the person has seen, so nobody orders at a price they did not see (A, FTR-015) |
| Second press | locked while waiting; the same `send_id` never makes a second order and never a second "Thank you" message (D: RUL-057 sends one each time an order is sent anew) |
| Success | `basket` is emptied, SCR-007 opens for this morning and says that the order has arrived. SCR-008 and the free numbers on SCR-001 load again. MSG-005 goes out |
| Others see | My breads counts it at once; both lists show it (A) |

| It fails: | Kept | What is said, what one can do |
| --- | --- | --- |
| `bread_gone` | everything else | "The rye loaf is gone, 1 of your 2 is left." The affected bread is recognisable, the total is new (26.80), Send order has to be touched again |
| `price_changed` | everything | the new price, and that it has changed. Send again |
| `closed`, mode `new` | the breads | "Ordering for Saturday has just closed. Do you want these breads for Sunday?" **Yes** changes only the morning, checks again and marks what is not baked or is sold out then (A, RUL-031); nothing is sent yet. **No** leads to SCR-001, the breads stay chosen (D: the package names only Yes) |
| `closed`, mode `change` | the order as it was sent | SCR-007 opens and says that ordering has just closed. Nobody is asked about Sunday |
| `day_closed`: the owner has closed this day meanwhile | the breads | "The bakery is closed on Saturday." and the same question for the next morning (D: missing in the package) |
| `signed_out` | the breads | to SCR-004 and back here |
| no internet before sending | the breads | "There is no internet. Nothing has been sent." Nothing is sent later by itself (A) |
| **the answer got lost** | the breads | The app does not know whether the order arrived. It asks `getMyOrder` and compares `send_id`: arrived, then success; not arrived, then "Your order did not arrive. Nothing is ordered yet."; still no answer: "We cannot see yet whether your order has arrived. Please look under My orders when you have internet." **(D: the package always says "Nothing is ordered yet". That can be wrong, and then somebody orders twice by phone. Shown at the second yes.)** |

**Sign in to order** stands in place of Send order for somebody not signed in; leads to SCR-004 with the way back here. Afterwards the check runs again: ordering may have closed, breads may be gone, **and this person may already have sent an order for this morning from another phone, before signing in here signed that one out (RUL-030). Then the mode becomes `change`** and the screen says: "This takes the place of your order for Saturday." (D: the package has the sentence for a change, but not for this case).
**Choose sliced or whole:** changes only `basket`, works without internet, does not change the total (open, RUL-054: sliced costs the same).
**Choose other breads,** only when nothing is left: leads to SCR-001 (D).

**States**

| Moment | What happens |
| --- | --- |
| opening | breads, numbers and the last known prices stand there at once from the phone; the total says that it is being checked; Send order waits for the check |
| opening without internet | the same with "as of 19:42"; Send order says why it does not work |
| check fails | the breads stay, "Try again" |
| nothing left | "All your breads are sold out for Saturday.", Choose other breads |
| very full | 30 kinds, 20 loaves that can be sliced: total and Send order can be found without a search |
| closing time passes while the screen is open | at `closes_at` the check runs again by itself; no waiting for a failed sending (D) |
| app closed and opened again | same breads, new check |
| signed in on another phone meanwhile | this phone is signed out (RUL-030): the breads stay chosen, Sign in to order stands there again |

**For everybody:** no text under 18 points, buttons at least 48 points high, text grows with the setting of the phone (A, RUL-026). Screen reader: morning, breads with number, choice and price in one sentence each, total, name, button. A change of the total is spoken.

**Done when** (four of eleven): given 2 rye loaves and one is sold meanwhile, when the order is sent, then nothing is stored, the bread is marked and the total is 26.80 · given the connection breaks after Send order and the order has arrived, then My order opens and there is one order and one message · given an order from another phone, when the person signs in here, then both totals are shown before anything is replaced · given it is 19:59:58 on the phone and 20:00:01 at the bakery, then ordering is closed.

### A.2 Looks: layouts for SCR-003

**Layout A, "The receipt".** The order as a slip of paper that one checks from top to bottom with the finger.
**0 to 14%, stays:** back arrow left; below it the morning, title role, left edge at 5% of the width. **14 to 70%, scrolls:** one sheet in card colour, 90% wide, straight sides, a torn lower edge. Each bread: number and name left (60%), price for all right-aligned at the edge (25%), price for one below in quiet text. Under a bread that can be sliced, one line per loaf with a two-part switch "Whole / Sliced", 48 points high, 56% wide. Last on the sheet: a thick line, "Total" left, the amount right in the largest type of the screen, below it "You pay when you collect it". **70 to 80%, stays:** "On the bag: Anna", as a small label with a hole, like a bag tag. **80 to 100%, stays:** Send order, 90% wide, 56 points high, main colour; when the sheet is longer than the screen, the total stands small above the button.
**States:** bread gone: its line is struck through, below it "1 of your 2 is left" on the warning ground; the total counts down once. Checking: the amount is a quiet grey bar of the same width. Change: the old total in quiet text, struck through, above the new one.
**Moves:** after sending, the sheet folds once and slips down; without motion a tick stands in its place. **Large text:** price goes below the name. **Good** with 1 to 10 breads and for people who check with care. **Weak** with many loaves to slice: then B or C.

**Layout B, "On the counter".** One sees the bread, not a list.
**0 to 12%, stays:** back, the morning in the middle. **12 to 74%, scrolls:** the breads as pictures in two columns, each 43% wide, square, softly rounded; bottom left on the picture a round number, 48 points, in the second colour; name and price below. A bread without a picture shows its first letter, large, on the second colour. Touching a picture opens a sheet from below (45% of the height) with a counter: "Sliced: 1 of 2". **74 to 84%, stays:** "On the bag: Anna" left; right the total with "You pay when you collect it" below it. **84 to 100%, stays:** Send order.
**States:** gone: the picture turns grey, the number shows what is left. **Moves:** the picture grows a little into its sheet and goes back. **Good** with few breads and good photos. **Weak** without photos and with more than 8 kinds.

**Layout C, "One sentence".** The order is read like something said at the counter.
**0 to 10%, stays:** back. **10 to 72%, scrolls:** one text in large type, left-aligned, 88% wide: "For **Saturday morning** Anna takes **2 rye loaves**, **1 of them sliced**, and **40 rolls**. That makes **31.60**, and she pays when she collects it." What can be changed is underlined in main colour; a touch on "1 of them sliced" opens a counter right under the line. **72 to 82%, stays:** "Show as a list" for those who want single prices; it opens in place. **82 to 100%, stays:** Send order.
**States:** gone: the words are struck through and the new ones stand behind them. **Large text:** the best of the three. **Screen reader:** can be read as it stands; the sentence needs its own pattern in each language. **Good** with up to 5 breads and older people. **Weak** with more: then A. **Remembered for:** no other shop speaks like this.

**The same in all three:** Sign in to order and Choose other breads stand in the place of Send order. Without a sign-in there is no name ("On the bag" is missing; C says "you take"). In a change, the old total stands struck through before or above the new one, with the words "takes the place of your order for Saturday". The question after closing slides up over the lower third with Yes and No side by side, each 43% wide; the breads stay visible above it. Failures stand directly above the button, in warning colours, until the next touch; "Try again" stands beside them, 48 points high. "As of 19:42" stands in quiet text under the morning.

**Touches, free to ignore:** a short tick under the finger when a loaf changes to sliced (needs nothing special; switched off with the phone's setting) · in the last ten minutes before closing the time stands beside the button, quietly, without a countdown.

### A.3 One of the three looks, shortened

**Look 1, "Behind the glass".** The shop at six in the morning: warm light on the shelf, everything else calm; the door is green.

| Role | Light | Dark | |
| --- | --- | --- | --- |
| ground / card | #FAF5EC / #FFFFFF | #1B1510 / #272019 | about 85% of every screen |
| text / quiet text | #2B2018 / #67574A | #F6EDE0 / #C3B29F | more than 6 to 1 everywhere |
| main / text on it | #134925 / #FFFFFF | #8FCB9F / #0C2A15 | the green of the shop door (S), lighter in dark so that it can be read. Only for what one can touch now; one filled area per screen |
| second / text on it | #874619 / #FFFFFF | #E0A36F / #2B1507 | crust: numbers, first letters, never a button |
| warning ground / text | #FBE7C6 / #6B3A05 | #3E2C12 / #F7CF8E | something is missing |

**Typefaces:** titles in Young Serif, 30 points, only its one weight, never made bold by the phone; everything else in Atkinson Hyperlegible Next, drawn for people who see badly, 20 points for text, 18 at least, numbers in one width so that prices stand below each other. Both free, both in `@expo-google-fonts`. Second pair: the phone's own typeface with Young Serif only for the morning and the total.
**Shapes:** corners 6 points, like a loaf tin, not 24; lines instead of shadows; one card per screen at most. **Pictures:** the owner's own photos on the ground colour; no drawn ears of wheat. **Motion:** short and heavy, 180 to 240 milliseconds, things settle, nothing bounces.
**Would spoil it:** chalk lettering and craft paper (every bakery has that; the green door is only here) · a card around every bread (rows with a line are calmer and larger) · the green on titles and icons too (then nobody finds the button).

The other two looks would keep the green button and the large letters, because the person said so, and differ in everything else.
