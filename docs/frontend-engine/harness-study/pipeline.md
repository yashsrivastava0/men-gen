# Agent 5: the proposed pipeline

**Proposal only.** How one build runs, from the book to a working app. The parts are described in [architecture.md](architecture.md). It follows sections 4, 6, 11 and 13 of the [requirements](../OWNER-REQUIREMENTS.md); what it adds to them is marked **new**.

## 1. The whole flow

```mermaid
flowchart TD
  P0[0 check the book, machine, models] --> P1[1 code makes the skeleton]
  P1 --> P2[2 art direction, shared logic, kit]
  P2 --> P3[3 two or three example screens]
  P3 --> U1{you look}
  U1 -->|change the look| P2
  U1 --> P4[4 journeys in parallel]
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
| 2 | Art direction, shared logic, kit, frame | one strong worker | rule tests pass, the component gallery passes review |
| 3 | Example screens | the same worker | screen checks pass, **and you say yes** (new) |
| 4 | Screens | 4 to 6 journey workers | every screen is done or a placeholder |
| 5 | Whole app | code, reviewer, fixer | every journey works, or the gap is named |
| 6 | Changes | editor | the change passes the same checks |
| 7 | Backend and join | backend workers | the same journeys pass on the real database |

## 2. Before anything is built (phase 0)

- **Book:** valid shape; refused if only part of it is written; open holes listed for you.
- **Machine:** Node, free disk and memory (the worker cap follows memory), phone tools if wanted.
- **Models:** one tiny call each, with a picture for jobs that look.
- **Project:** copied from a template with all libraries **already installed**. Nothing is installed during a build. Versions are recorded. The bottom bar holds at most 5 entries (a limit of Android's native tabs).

## 3. Skeleton and shared logic (phases 1 and 2)

Code writes, from the book: types, the call list, the frame of the demo server, demo data, words, theme values, routes with a placeholder on every screen, typed jumps, test IDs, rule tests where the book gives a worked example. **The app can be clicked through from the first minute**, empty.

Then one strong worker writes what is only prose in the book: what each call does (with a test for each error), rule logic and computed values, fuller demo data, real pictures. A screen may later find a mistake here; one shared fixer at a time corrects it.

## 4. The look (phases 2 and 3)

This is where quality is won or lost, so it is settled before anything is multiplied.

1. **Art direction** for this app: navigation style, layouts, component shapes, fonts, colours, the 4 motion styles, one style of picture. It starts from the book's chosen look, reads your reference pictures and taste rules, and **is told what recent apps used, so it does something else**. A tab bar is not assumed.
2. **Kit and frame:** the book's component list, built on the base library and restyled; loading, empty and error views; headers and navigation; a fallback for every effect (Android, slow phones, browser). Then locked.
3. **Gallery** (new): a hidden screen showing every component in every state. Code takes pictures of it; the reviewer judges them.
4. **Example screens:** the main user's first screen, its detail page, one form.
5. **You look** (new: the build waits; a setting can let it continue). A change unlocks only theme and kit. Later it would touch every screen.

The rules that make all of this good are our own skills, the twelve in section 18 of the requirements (art direction, layout, depth, motion, pictures, demo data, journeys, repair, editing, backend, joining, review). **Writing them is real work, and it decides quality as much as the code does.** Ready-made Expo and React Native skill packs teach the technology only.

Name, icon and splash screen are made here; until there is a picture model the icon is a plain stand-in. Currency and date format come from the language; the book has no country, so you are asked once.

## 5. Screens in parallel (phase 4)

Code splits screens into journeys from the data: one for each main place of the app, one for "getting in", each 3 to 7 screens; a larger group is cut along its paths. On the one complete sample book this gives 5 journeys of 3 to 5 screens. Each journey has one worker, whose conversation starts fresh for each screen.

One worker starts, the others follow once its cache is warm. **For each screen:**

```
fresh copy → read → write → check (publish) → look → fix → done
```

A screen is **done** when the gate passed and, on the worker's `done` call, the conductor saw in the running app (failures go straight back to that worker):

- it opens with data, empty, and with a failing call;
- every button has a visible effect and makes the call it should;
- every jump lands, and no error appears in the console;
- its picture passes a short yes-or-no checklist.

A missing component or field: the worker calls `request` and waits while one reserved worker makes the change. No screen is parked. The same fault on two screens stops new screens until the shared part is fixed.

You see each screen as waiting, building, checking, done or placeholder. You can pause at any time; a build that stopped at screen 14 goes on from there.

## 6. The whole app (phase 5) and the first preview

1. Full type check, lint and web build.
2. Every route opened in every state.
3. Every journey walked, every jump followed, and everything marked **not checked** looked at. Code makes the taps the book names; a model fills in the typed values once, and the script is saved and replayed.
4. Phone conditions: small and large screens, dark mode, long and large text, contrast, keyboard open, no internet, permission refused, slow loading. Motion and the one special moment of each journey cannot be judged from a still picture: those are for your eye.
5. A **reviewer** per journey with a fresh head: pictures and the app only, no code. It answers narrow yes-or-no questions, measured against your reference pictures and taste rules; a missing answer is a fail. It also tries to finish the user's task.
6. Faults go to the fixer, at most 3 tries each. At most 2 review rounds; keep the better version.

The preview comes with **an honest list** (new): what works, what is a placeholder, and what was **not** checked.

**On the phone.** The web picture is the React Native app in a browser; it is not the phone. Code checks that the Android and iOS bundles build. Android: a preview build you install by scanning a QR code. iPhone: our preview app on registered phones, which needs a paid Apple account. Real phone screenshots sit next to the browser ones. This needs Xcode and the Android SDK, so it comes after the first slice.

## 7. Changes by chat (phase 6)

1. You type a wish, or tap an element and comment.
2. Unclear: **one** short question with 2 to 4 options. Big new feature: agent 3 writes an added piece of spec first, which joins `/spec` as a new file (agent 3 cannot do this yet).
3. The editor changes the app model and `/shared` first. Code regenerates, then lists every screen that uses what changed.
4. Those screens are changed and checked in the editor's own copy.
5. **The whole change is one commit** (new): edits, deleted files, generated files and the app model together. It builds in `staging/` first, so the preview never shows half of it, and if it fails nothing moves.
6. One change, one version. Going back is a new version that restores the whole app as it was.
7. After the backend exists, a change carries its database migration, and a copy of the data is taken first, so saved data survives and an older version can be restored with it.

## 8. Backend and join (phase 7)

1. **You press Build backend.** Its input is the approved frontend and `/shared`, the app model included; the book is read only where they are silent. Stack: Node, Hono, Zod, Drizzle and PGlite (one connection: only the API opens it).
2. Code writes: database tables from the things, API routes from the calls, input checks, and starting data. What you did in the preview is stored in your browser or phone, so the preview first **sends it to the harness** (new).
3. Backend workers, one for each area, fill in behaviour. They import the same rules from `/shared`.
4. One API test for each rule that matters. Live features refresh at regular times.
5. **Join:** one setting switches from the demo server to the real one. The same journeys run again. Restart it; the data must still be there.
6. A frontend mistake found here is fixed, and its screens are checked again.

## 9. What the build book should add

Found by reading the book code and samples ([research](research/our-input.md)). These are changes to agent 3; the harness can work around most, at the price of guessing.

| Gap | Effect |
| --- | --- |
| `START.md` tells the builder to write `build/chosen.json` into the book | clashes with "nobody writes `/spec`" |
| The screen API (`server.<call>`, `say`, ...) exists only as printed text | the harness must copy it by hand |
| A failure that jumps to another screen cannot pass it a value | 6 broken jumps in one sample |
| Text placeholders are not tied to data (76 of 141 in one sample) | wrong or missing words |
| Layouts leave out parts (194 of 813) | the builder places them by guess |
| Little demo data, fixed dates, a fake picture address | a thin preview |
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
| 0 | **The look test**, before the harness: about 10 animated pieces and 5 screens on a phone | whether the taste and the tools are there |
| 1 | One broken file under the bundler, web and Android; linked libraries in a copy; a fast, honest "did it build?"; a screen that crashes while loading | the copy-and-gate layout |
| 2 | One rich screen on two base libraries, web beside phone | **HeroUI Native or react-native-reusables** |
| 3 | Type check time and memory at 25 and 120 screens | how fast the gate is |
| 4 | Warm-then-fan-out with the chosen vendor; read cached tokens | cache rules and cost |
| 5 | Playwright on web; agent-device and Argent on a simulator | the `look` and `tap` drivers |
| 6 | One 20-screen book, shared parts, one example screen, **three workers**, against one worker | do the screens fit, and what does a screen cost |

This Mac cannot run experiments 2 and 5 on a phone yet: no Xcode and no Android SDK.

## 11. First slice of the harness

In two steps, so that one good screen exists before anything runs in parallel.

| Step | In | It shows |
| --- | --- | --- |
| **A: one worker** | model port, Pi loop, file tools and guards, generators (types, routes, words, theme, a small demo server) read straight from `records.json`, one folder, commit on pass, `look` in the browser, build log | is one screen any good, and what does it cost |
| **B: three workers** | copies, `staging/`, the publish gate, `request`, conductor with a task file | do screens built side by side fit together |

Everything else waits: a separate app model, fixer, reviewer, `tap`, phone, backup models, resume beyond skipping finished screens, progress page, edit chat, backend. Step B is experiment 6.

## 12. Where this differs from your requirements

Most were my proposals there, not your words. Each needs your yes.

| Requirements say | This proposes |
| --- | --- |
| HeroUI Native is the base | decide after trying it on the web |
| A worker builds its journey's screens one after another | the same, with a fresh conversation for each screen |
| You look at the examples early | the build waits for your yes |
| `/spec`, `/shared`, `/frontend`, `/backend` | the same, plus working folders beside the app |
