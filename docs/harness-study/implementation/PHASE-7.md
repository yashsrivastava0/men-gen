# Phase 7: apps that look designed

Written 2027-01-02. **A proposal: it starts only on the owner's word.** This page is the brief for the session that builds it. The start message is at the end.

![Today's coffee app beside the target](shots/phase7/today-and-target.jpg)

The two screens on the left were built by the harness. The four on the right are **drawn by hand in HTML** to show the aim: fonts the harness already ships, and only shadows, gradients, patterns and vector drawings, no photos. The drinks' names and prices are the book's; some words, and most of the gym and plant text, are made up. They prove that the look is possible with what is installed. They do not prove that the harness can make it yet.

## The goal

Any book, of any category, becomes an app that looks as if a designer made it: one clear idea, composed screens, depth, real pictures or drawings, motion that explains. It holds on screen 50 as on screen 1, and with cheap models writing the screens.

**The principle: move the taste out of the model and into the harness.** A cheap model is good at filling a well-made composition with the right data. It is bad at inventing one.

## Why the apps look plain

Read in the code and the books on 2027-01-02. The libraries for effects and motion are installed already, so a missing library is not the main cause.

| # | Cause | Where |
| --- | --- | --- |
| 1 | **The instructions ask for plain.** "Motion: none of your own", one gradient or glass part a screen, three text sizes, "hairlines instead of boxes", an effect "is not worth it as decoration" | `src/context/prompts/screen.txt:23-30`, `kit.txt:25`, `skills/depth`, `skills/motion`, `skills/skia-and-effects`, `skills/no-slop`, `inputs/taste.txt` |
| 2 | **Every screen worker copies a plain example.** Two finished screens of a tool-lending app stand in its context: a title and white boxes | `skills/build-a-screen`; picture: `shots/reference-app/SCR-002-shelf.png` |
| 3 | **The test books are plain.** Coffee, gym and plant shop come from a script that gives every screen the layout "One column", with no moments and no movement. Coffee also says "Thin lines, no shadows" and "No photos". The layout skill says "Build that one". The Box by Box book has 19 different layouts, 75 moments and 17 movements for its 20 screens | `make_book.py` of each book, `screen_looks` in `records.json` |
| 4 | **The ready parts are small.** Buttons, fields, rings, charts. No composed piece: no hero, no product stage, no timeline, no ticket. So each app's kit is drawn from zero | `template/frontend/base/api.txt` |
| 5 | **The screens that set the bar are written by the cheapest model.** All later screens then copy them | `example: {model: builder}` in `config/settings.yaml` |
| 6 | **No pictures.** Without a Pexels key nearly every drink gets the same cup | `src/tools/pictures.ts` |
| 7 | **Nobody asks "is it good?"** The reviewer looks for faults, and "a clean screen gets no finding" | `src/context/prompts/reviewer.txt:29` |

**A better model alone does not fix this.** In the coffee app the strong model already made the look and the kit. Outside evidence agrees: a test of 15 models, the strongest included, found them over 90% appropriate but far less varied than human designers (range 0.58 against 0.90) ([Design Creativity Bench](https://arxiv.org/abs/2610.11539); web pages, not phone apps).

## What to build

### 1. Blocks: composed pieces, made once, very well

A new layer `template/frontend/blocks/` between `base` and the app's kit. A block is a finished **composition** with slots, its motion and its states inside. About 30, in six groups:

| Group | Blocks |
| --- | --- |
| Tops | object hero, figure hero, editorial title, photo that collapses, map top |
| Collections | feature carousel, media rows, poster grid, mixed-size grid, agenda by time, comparison tiles, board |
| One thing | object stage with a sheet over it, fact tiles, picture pager, choice tiles with a drawing each |
| Figures | big number with its change, ring, chart to drag along, week bars, heat calendar, progress track, ranking |
| Actions | action bar with a live total, floating bar, swipe to confirm, message composer |
| Moments | empty scene, success scene, ticket or receipt, error scene, first-start scene, loading in the block's own shape |

Rules:

- At least three variants each, different in **structure**, not in colour. The style family (2) decides which fit.
- All colour, type, corner, depth and light come from the theme.
- Every state is drawn: loading, empty, error, pressed, chosen, busy, off, long text, missing picture. Light, dark, text at 200%, less motion, slow phone, browser preview.
- Each keeps test IDs, screen-reader labels and 44-point targets, as `base` does.
- Only blocks may import the effect libraries. House rules HR-04, HR-23, HR-24 and HR-32 stay as they are for screens and kit.

**Against sameness,** the danger of any parts list: each app also draws two to four **signature parts** of its own (its hero object, its main figure, its row). The kit worker's job changes from "draw 17 parts" to "choose and dress blocks, then draw the signature parts".

### 2. Style families: a whole visual world as data

`harness/styles/<name>.yaml`, eight to start: editorial, painted sign, night glow, soft daylight, precise instrument, playful, crafted material, photo-led. Each file sets, for light and dark separately:

- four surface levels (ground, sunken, raised, floating), a light and gradient recipe, a texture;
- type scale and contrast, a font for figures;
- depth, corners, density, icon style, how pictures are treated;
- a motion character, the block variants that suit it, and what would spoil it.

The art director starts from one, may mix in a second, and bends it to the idea of this app. Category gives **weights** in a data file (fintech leans to precise, meditation to soft daylight), never a fixed answer: two coffee apps must be able to look nothing alike. `look.set` gets the new fields, all optional, so old books still work. The variety check also compares family, hero form and row form.

### 3. A screen plan before any screen is written

Recipes as data, `harness/recipes/<family>.yaml`: two to four compositions for each kind of screen (start and sign-in, home, search, list, detail, form, wizard, checkout, tracking, dashboard, calendar, map, chat, activity, profile, settings, receipt). Each says what leads, which blocks in which order, what moves, and when not to use it.

Code gives **every** screen a composition before the first worker starts, and the art director may change it:

- The book's own layout wins when it says something. "One column", no moments and no movement counts as "no layout".
- Two screens that follow each other in a journey do not share a composition unless they are the same kind.
- A screen worker gets its recipe, the chosen blocks in full, and one finished example **of that recipe**. The tool-lending screens leave `build-a-screen`; what they teach about data, failures and test IDs stays, as a short code pattern.

### 4. Motion inside the parts

Workers do not write motion. They get it:

| Moment | What happens |
| --- | --- |
| Touch | the thing gives, the phone ticks, the chosen mark slides to its new place |
| A value changes | figures roll, bars and rings grow from the old value |
| A list | rows arrive in turn once; a removed row closes its gap |
| List to detail | the picture travels into the next screen |
| Scrolling | the hero shrinks into the bar; pictures move a little slower |
| Waiting | the block's own shape, then a soft change to the content |
| Done | one success scene for each main journey |

Ordinary motion stays under 250 ms, can be interrupted, and has a still form. **Limits to know:** the travelling picture works on iPhone and Android only. Reanimated has it from 4.8; the template's 4.7.1 has an experimental version behind a flag. The browser preview shows a plain change, so say so in the preview page.

### 5. Pictures, one for each thing

In this order: the owner's own files, photo search, a drawing of that very thing.

- **Pexels** stays. It has **paused new keys**, so the owner's existing key matters.
- **Pixabay** as a second source: free key, photos, illustrations and vectors. It asks that files be downloaded, which is how the harness works.
- **Not Unsplash:** its API requires loading pictures from its own addresses, with a credit each time.
- **A drawing job** (strong model, once an app): layered vector drawings with light and shadow, one for each thing or kind, in the family's style.
- One treatment for all pictures of an app: crop, light, tint. Never one picture for more than a third of the rows.

Made-to-order AI pictures are a later choice of the owner: they cost money for each picture.

### 6. A judge of beauty, besides the judge of faults

1. **Code measures the running page,** free: how full the first view is, largest against body text, surface levels, share of outlined boxes, repeated pictures, and the page's skeleton in grey against its neighbours. Does something move after a touch?
2. **The reviewer compares pairs:** this screen beside the app's approved example and the owner's references. Which looks more finished, and what one change would close the gap? It must name a block, a variant or a value.
3. **One round of improvement, and the best version is kept,** not the last. A version that breaks a test never wins.
4. **The whole app on one sheet,** every ten screens and at the end: does screen 40 still belong, and is it made with the same care?

Calibrate first: today's six coffee screens must fail the measures and the target picture must pass. AI judges are weak at taste (in [one study](https://arxiv.org/html/2603.14724) different judges hardly agreed), so the owner ranks 20 pairs once, and the judge counts only as far as it agrees.

### 7. Books that carry design

- Give the three test books real layouts, moments, movement and picture wishes, in each `make_book.py`.
- `check` warns when every screen has the same layout or nothing moves.
- Agent 3 is not changed in this phase. Write down what it should deliver.

## Rules to loosen

| Today | Becomes |
| --- | --- |
| One gradient, glass or mesh part a screen | One **rich surface** a screen is expected on main places and detail pages; lists and forms stay calm |
| "Motion: none of your own" | Motion comes with the blocks; the screen names the moment |
| Three sizes, not more | The family's scale, with one size clearly above the rest |
| "One strong colour, used rarely" | One leading colour **and** its tones on surfaces; the main action still stands out |
| "Hairlines instead of boxes", rows never in cards | The family decides the row form |
| `no-slop`: a list of don'ts | Each "don't" gets a "do": the block or recipe to take instead |

`inputs/taste.txt` is the owner's page: propose the new wording, change it after a yes.

**Not loosened:** readable contrast, 44-point targets, large text, less motion, one main action, no colours or sizes typed into a screen, the limits on context size (`tests/unit/context/size.test.ts`).

## Libraries

| | Decision | Why |
| --- | --- | --- |
| Reanimated, gesture handler, SVG, blur, glass, gradient, mesh, haptics, Lottie | use fully, inside blocks | installed already |
| [Reacticx](https://github.com/rit3zh/reacticx) (MIT, 163 parts) | copy and restyle single parts, with the licence notice | its source is meant to be copied; browser support is not stated, so test each |
| Skia | only if a block cannot be made without it | its browser version is an extra download of about 2.9 MB |
| [HeroUI Native](https://github.com/heroui-inc/heroui-native) (Apache 2.0) | no | turned down in phase 3: it brings its own palette and provider (decision B11) |
| [enzomanuelmangano/demos](https://github.com/enzomanuelmangano/demos) | look, never copy | its licence forbids reuse |
| 3D, heavy shaders | later | few apps need them; cheap Android phones suffer |

## Order of work

Each step ends with pictures in `shots/phase7/` and a commit. Practice mode is free; nothing live before step 5.

1. **Proof by hand.** In the real template: 8 blocks, 3 families, and four screens each of coffee, gym and plants. Record the motion. **Stop: the owner looks at it and says yes or no.** If these do not look premium, nothing after them will.
2. **The cheap fixes:** the three books, the loosened rules, the first example screen on the strong model, `anchor_picture: true` (each screen worker then sees the approved example as a picture).
3. **The rest of the blocks and families,** recipes and the screen plan.
4. **Pictures, the measures, the pair review.**
5. **Live:** coffee, gym and plants with the default models. Then the same coffee book in three families, and a 20-screen book in practice.

## Done means

Each line must be **seen**.

| # | Done when |
| --- | --- |
| D1 | The owner calls the three live apps premium, on a phone, beside their reference pictures |
| D2 | One book in three families gives three apps that do not look related, also in grey |
| D3 | Three apps of one category do not look like one template |
| D4 | In a 20-screen app, no screen falls below the measures, settings and errors included |
| D5 | Every state of every block is seen in light, dark, large text and with less motion |
| D6 | Scrolling and transitions stay smooth on a cheap Android phone |
| D7 | All earlier tests pass; a six-screen app costs at most twice today's USD 1.03 |

## Money and models

- Steps 1 to 4 need no harness money. Step 5: about USD 4.50 on Meta for the three apps once, estimated from the coffee run (1.03) and the harness's own formula for the other two. **Ask for USD 8** to leave room for a second try. The shipped Meta limit is USD 5 in all.
- The first example screen on the strong model: about USD 0.30 to 0.50 more an app (estimate), against 0.02 now. It is the best place for a better model, because every later screen copies it. The drawing job is second, the pair review third.

## For the owner

1. **Yes or no to this phase,** and to the budget for step 5.
2. **10 to 20 screenshots of apps you find premium,** from different categories, and a few screen recordings. None are in the repository. This is the only way the harness can learn your taste.
3. **Your Pexels key,** if you have one, in `.env` on the Mac as `PEXELS_API_KEY`; or a free Pixabay key.

## From the outside design review

The owner sent a review by another AI, made from screenshots (overall 4.5 of 10). It matches the causes above. Taken from it: whole-app consistency over 20 to 60 screens, every state designed, the test in grey, category as a leaning and not a rule, dark mode as its own design. Confirmed in the code: its suspicion that a parts list and earlier screens anchor the model. Not taken: its scores as a goal (they are one opinion), and 3D or shaders now.

## Start message

Paste this into a new session:

```text
Read docs/harness-study/implementation/PHASE-7.md: it is your brief. I said yes to it.

Goal: every app the harness builds, of any category, must look as if a designer made it: a clear idea of its own,
composed screens, depth, real pictures or good drawings, and motion that explains. Put the taste into the harness
(blocks, style families, screen recipes, a judge of beauty), so that cheap models get it for free.

Do step 1 only, then stop and show me: 8 blocks, 3 style families, and four screens each of the coffee, gym and plant
apps, by hand, in the real template, running in the browser. Take pictures in light and dark and record the motion.
Aim at least as high as shots/phase7/today-and-target.jpg. Use my reference pictures if I gave any: take the quality,
never the design.

Before you show me, compare your screens with the target side by side, name the three weakest things, and fix them.
Tell me honestly what still looks generic. No live model calls, no changes to agents 1 to 4. Work on main, in small
commits. Keep every existing check green; where a house rule stands in the way, follow the table "Rules to loosen".
```

## Sources

[Zoom transition in Expo](https://docs.expo.dev/router/advanced/zoom-transition/) (iOS 18 and later only) · [shared elements in Reanimated](https://docs.swmansion.com/react-native-reanimated/docs/shared-element-transitions/overview) · [Pexels API](https://www.pexels.com/api/) · [Pixabay API](https://pixabay.com/api/docs/) · [Unsplash API terms](https://unsplash.com/api-terms) · [Skia in Expo](https://docs.expo.dev/versions/v58.0.0/sdk/skia/) · [Anthropic's frontend-design skill](https://github.com/anthropics/skills/tree/main/skills/frontend-design) · [Design Theater](https://arxiv.org/abs/2607.22928): about a quarter of what AI design tools said about their design was not in the result, so judge the picture, never the description
