# Phase 7: apps that look designed

Decided 2027-01-02, after the research in [phase-7-research/](../phase-7-research/). It replaces the first proposal of the same day (commit `a767754`). **Nothing of it is built yet.** The work starts on the owner's computer, on the owner's word, with the start message at the end.

![Today's coffee app beside the target](shots/phase7/today-and-target.jpg)

*Left: two screens the harness built. Right: four drawn by hand in HTML as a direction. They are not the look to copy: the dark one with a glow and the one with soft cards on a gradient stand close to what AI tools always make.*

## The plan in short

1. **The book brings the idea. The harness brings the craft.** Colours, shapes and compositions come from the app's own subject. Light, spacing, type, motion and every state come ready-made from the harness, once, for all apps.
2. **First find out where the plainness comes from,** with one cheap live build of a book that has a design in it.
3. **Then build in four layers:** a finish for every part, a shared frame for every page, 12 blocks, and 2 to 4 parts each app draws for itself.
4. **Models stay a separate part.** Which model does which job is a few lines in one file. No block, prompt or check names a model.
5. **Money:** at most USD 8 on Meta, 7.40 planned. No Anthropic. Two free judges from other makers.

## What we know now

**The coffee app was built from a book without a design.** It is the only app a real model has drawn so far. All its screens say "One column", "Nothing is kept". The gym and plant books are the same. The pictures of the gym, the bakery and Box by Box in `shots/` are practice stand-ins, not designs.

**A full book of agent 3 is different.** Two exist, and no real model has ever built one:

| Book | What it gives the harness |
| --- | --- |
| Morning Bread, 7 screens | 16 compositions, 17 movements, 77 moments. "The loaf as large as if it lay in front of one." Two loaves on white paper say "two" before the number is read |
| Box by Box, 20 screens | 41 compositions, 39 movements, 157 moments. "One box is open, and all others lie shut behind it on one path" |

So part of the plain look is the book's. The rest is ours:

| # | Cause in the harness | Where |
| --- | --- | --- |
| 1 | The instructions ask for plain: "Motion: none of your own", one rich part a screen, three text sizes | `src/context/prompts/screen.txt`, `kit.txt`, skills `depth`, `motion`, `skia-and-effects`, `no-slop` |
| 2 | Every screen worker copies two plain screens of a tool-lending app | `skills/build-a-screen` |
| 3 | The ready parts are small (buttons, fields, rings). Nothing composed: no stage for an object, no large figure, no timeline, no ticket | `template/frontend/base/api.txt` |
| 4 | The screens that set the bar are written by the cheapest model | `example` in `config/settings.yaml` |
| 5 | No pictures without a key; nearly every drink gets the same cup | `src/tools/pictures.ts` |
| 6 | Nobody asks "is it good?": "A clean screen gets no finding" | `src/context/prompts/reviewer.txt` |
| 7 | The check for variety can be passed with new paint: fonts, colours and motion names are three of its seven points | `src/checks/look-variety.ts` |

## What the five reference apps teach

They are a measure of quality. Nothing of their look is copied. All 22 rules with their evidence: [01-reference-apps.md](../phase-7-research/01-reference-apps.md).

| App | What carries over to any app | Where we put it |
| --- | --- | --- |
| Airbnb | **one thing leads and takes about 40% of the first view**; it runs off the edge and a sheet lies over it; rows cut off so that one sees there is more | blocks `ObjectStage`, `CutRow` |
| Not Boring Camera | **one light for the whole app**: shadow, rim, drawing and pressed state agree; one control gets the full treatment, the others are ordinary | the finish; one signature part |
| Apple Music | glass only on what floats, never on content; colour taken from the content; the next view grows out of what was touched | bar, tool discs, `Travel` |
| Flighty | four styles of text carry eight facts; colour only means status; **bad news is the best designed screen**: what, how much, why, what next | `RichList`, `BadNews` |
| Duolingo | one big moment for each main journey, the rarer the bigger; lists, settings and forms stay quiet | `Moment` with `rarity` |

**How one app becomes premium and serious and another playful:** not by its category. Four questions decide, and the answers stand in the book or are given once by the art director: What leads (a photo, an object, a figure, a map, words)? Is a row a choice (card) or a record (line)? How often is the act done and what does a mistake cost (how much motion)? Does the app bring good pictures? A trading app gets an exact figure, hairlines and status colours. A children's app gets an object, thick edges and stages.

## The four layers

### A. The finish: every part gets better at once

In `template/frontend/theme` and `base`. No model writes any of it, and every app has it.

| What | How (all of it runs on iPhone, Android and in the browser) |
| --- | --- |
| **Light and depth** | layered shadow with a light edge on top; two to four surface levels; soft linear and radial light behind; a soft ellipse under an object; paper grain where the look wants it. The dark look has levels of its own |
| **Type** | the contrast follows what leads: a photo needs a title of 1.4 to 1.8 times the body, a figure 4 to 9 times. Digits of equal width; the unit lighter than the number. One or two new font families made for figures |
| **Touch** | no overshoot after a tap (today every spring has it, `base/motion/motion.ts`), a little after a throw; a tick in the finger for real acts |
| **Motion of a whole screen** | one clock: what leads, then title, then the rest, 40 ms apart, 320 ms in all, only on the first opening. Buttons work at once. Three characters as data: calm, precise, playful |
| **Values** | figures roll, rings and bars grow from the old value, a chosen mark slides to its new place |
| **From screen to screen** | one part, `Travel`: the touched picture grows into the next screen. Going back is a soft change at first |

`Screen` must hand out its scroll position first, and `screenRoute.tsx` must stop drawing an empty view before the screen; both stand in the way today. Details and traps: [02-effects-and-motion.md](../phase-7-research/02-effects-and-motion.md).

### B. The frame: what keeps 60 screens one app

When a model writes 20 screens, the colours hold and the frame drifts. So the frame is made once and only filled in: top of the page, section title, form group, settings rows, the question before something is deleted, loading in the shape of the content, `Empty`, and `BadNews`. Settings, forms, empty pages and errors then cost nothing and look as cared for as the home screen.

### C. Blocks: twelve, not thirty

`template/frontend/blocks/`, between `base` and the app's own kit.

| Group | Blocks |
| --- | --- |
| What leads | `ObjectStage` (object or photo, sheet over it, shrinks on scroll), `FigureLead` (label, number, unit, comparison), `WordLead` (very large words on a sign, a label, a sheet of paper) |
| Collections | `RichList` (picture, name, line, value; as card, line or with the time at the left), `CutRow`, `Path` (steps or days on one way) |
| Choosing and acting | `ChoiceTiles` (the chosen one differs in form, not only in colour), `ActionBar` (live total, or swipe to confirm) |
| Figures | `Progress` (ring, bar, route, week of dots), `DragChart` |
| Moments | `Moment`, `Ticket` (receipt, booking, label) |

- **A block fixes the craft and leaves the idea open.** Inside: spacing, light, states, motion, large text, dark, less motion, screen reader, test IDs. Outside, as slots: the object, the picture, proportion, order, any content.
- Each has two or three forms that differ in **structure**. Colour, corner, depth and light come from the look.
- Code hands a worker only the 3 to 6 blocks its screen needs, not a catalogue.
- **Nobody must use a block.** The book's composition wins. Where no block fits, the worker composes freely from `base`, and says so. That list decides which block is built next.

### D. Signature parts: what only this app has

Two to four parts for each app, drawn by the strong model from the book's idea: the loaves on white paper, the open box on its path. They may draw and move freely with the look's own values. The kit worker's job changes from "draw 17 parts" to "dress the frame and the blocks, then make the signature parts as well as you can".

**This is the answer to "will everything look alike?"** The craft is shared. What leads, the composition, the signature parts, the palette and the pictures are not.

## What happens when, in a build

| Step of a build | Today | New |
| --- | --- | --- |
| **Before: the book** | taken as it is | `check` says how much design the book has: full, or thin |
| **0 and 1, code only** | skeleton | **the screen plan**: for each screen what leads, its blocks, its row form. Two screens that follow each other do not get the same build unless they are the same kind. From a full book it is read; for a thin one code draws two or three allowed plans for each screen and leaves out what the last apps used |
| **2a, the look** | colours, fonts, shapes | the art director answers the four questions, picks one of the plans for each screen of a thin book, names the signature parts and lists the pictures |
| **2b, shared parts** | the kit is drawn from zero | the frame and blocks are dressed, the signature parts drawn, all pictures fetched or made in one go, so that they match |
| **3, the examples** | the cheapest model writes them | the strong model writes **three first drafts of the main screen with three different builds**; the best goes on. It also writes the first draft of the other examples; the cheap model finishes them. Then the owner's yes, as today |
| **4, the screens** | one plain example to copy | each worker gets its plan, its blocks, **two** finished screens of this app that differ in build, and their picture. Code measures each screen |
| **5, the whole app** | a reviewer looks for faults | the same, plus: sheets of six screens side by side, the judge, one round of improvement, the better version is kept |
| **Previews** | the app in a phone frame | the same, and a page that shows light, dark, large text and the plain form for slow phones |
| **6, wishes** | change a colour or a text | the same dials by chat: "calmer", "more depth", "other top" |
| **7, the server** | | nothing changes |

**Large apps, 20 to 60 screens:** the frame is shared (B), the plan is made for all screens at once, the two examples travel with every worker, and a sheet is looked at after every six screens, not at the end. No published method has been shown to hold over more than about 20 screens, so this must be seen, not believed.

## Pictures

One way for one kind of thing in an app; photos and drawings never mix in one list.

1. **The owner's own files.**
2. **Photos:** Pexels (ready), then Pixabay (small adapter). For real things: food, places, rooms.
3. **Made pictures:** Meta's Muse Image 2, USD 0.01 each, at most 20 an app. For a set that must share one light, such as all drinks of a menu. First test with one picture whether it can leave the ground transparent.
4. **Drawings:** the strong model draws the whole set in one go, with the look's light.
5. **No picture** is better than a wrong one or the same one on every row.

Each app gets a small page "Picture credits". **Unsplash stays out:** its rules demand that the picture loads from its own servers each time, with a credit beside each one, and an app we hand over cannot promise that. The other two are enough.

## Who judges beauty

AI judges see large differences (about 90% right) and guess on small ones (a little over 50%). Designers among themselves agree in 62% of cases. So:

1. **Code measures first,** free: what leads and how large it is, too much empty space, cut or overlapping text, too many surface levels, the same picture again and again, two filled buttons, totals that do not match. These are limits, never points to collect.
2. **Variety in grey:** the page's skeleton without colour is compared with earlier apps and with its neighbours. New paint no longer passes.
3. **Two free judges from other makers than the builder** compare pairs: one Gemini account and GPT-6 Luna. First they answer what can be checked (what leads, can the main act be found, is the text readable, does the picture show the thing), then which one is more finished. Both orders; if they disagree, it is a tie. They only decide between very different drafts and reject clear losers.
4. **Traps against decoration:** the same screen with added glow and badges goes in. A judge that prefers it is not used.
5. **The owner** ranks 60 pairs once, about a quarter of an hour. Ten of them come twice. Then we know how far each judge may be trusted.

## Models, keys and money

**Switching models is easy today, and stays so.** Tried on 2027-01-02 in practice mode: a file of a few lines put Claude Sonnet on the look and the parts, Meta on the rest and Gemini on the review, with no change in the code. This phase adds:

- ready mixes in `harness/config/mixes/`, used with `--settings`: `meta-free-judges.yaml` for this phase; `meta-sonnet.yaml` and `luna-sonnet.yaml` for later, when the owner wants them;
- one row for Experiential Labs in `src/models/vendors.ts` and its record in `config/models.yaml`;
- a model record may carry limits: requests a minute, requests a day, tokens a day;
- a test that no block, recipe, prompt or check names a model.

| Job | First | If it fails |
| --- | --- | --- |
| The layers A to C | the coding session, by hand, once | |
| Look, kit, signature parts, drawings, first drafts | Muse Spark 1.3 | Muse Ember 1.1 |
| Finishing screens, tests, data, repairs | Muse Ember 1.1 | Muse Spark 1.3 |
| Judging pairs and sheets | Gemini 3.8 Flash and GPT-6 Luna, both free | no judge; code and the owner decide. **Never a paid model by itself** |
| Made pictures | Muse Image 2 | a drawing |

**Gemini: one account, no rotation.** The four keys work, but Google's terms say "You agree to, and will not attempt to circumvent, such limitations" ([2(d)](https://developers.google.com/terms)), and limits count "per project, not per API key". Switching to the next account when one is used up is just that, and Google may close access without notice. We do not need it: a judge takes one request for a pair. On 2027-01-01 a free account gave 20 requests a day for each of the larger models, and a six-screen app needs about 14 by my count. Only the owner's 60 pairs need more, 120 requests in both orders: Luna does them in a day, Gemini spread over some days. If it gets tight, paid use of one account costs about USD 0.10 to 0.20 an app (estimate), and then nobody at Google reads along.

**GPT-6 Luna, free only,** by the owner's rules:

- Ask `GET /v1/models` first. Use only the name `gpt-6-luna:free`. Their pages do not show that name for Luna; if it is not in the list, stop and say so, and do not take the plain name.
- At most 10 requests a minute and 1,000,000 tokens a day. That is about 200 pairs, but only a twelfth of one build (clean run 6 read 12 million tokens). So Luna judges; it cannot build for free. No thinking level is sent. No web search of theirs.
- If an answer's `usage.cost` is above zero, the model is switched off at once. At `free_limit_reached` it stops until 5:30 in the morning, Indian time.
- On their website "Keep going on credits" and auto-recharge must be off. Only the owner can see that.
- **The price of free:** their terms take a permanent right to store and sell what is sent, without names, and it cannot be switched off on the free plan. So Luna sees two pictures of our own test apps and a short question. Never our prompts, our blocks or a user's idea. For free Gemini the same: Google's people may read it.

**Not used for building:** Groq and OpenRouter free (their limits stop a build after a screen or two), Anthropic (the owner's word; one line brings it back).

**Meta, at most USD 8.** Estimates: the harness's own formula (coffee 1.34, Morning Bread 1.68, Box by Box 2.89 for a whole build), corrected by what the two coffee runs really cost (1.03 and 1.30; 0.65 and 0.97 until all screens stood).

| Live run | USD |
| --- | --- |
| 0. Morning Bread with today's harness, until all screens stand: the "before" | 1.30 |
| 1. Drawing test: the same 12 objects by Spark and Ember, and six made pictures | 0.15 |
| 2. Four coffee screens under three settings: today's rules, loosened rules, with blocks. The owner ranks them without knowing which is which | 0.20 |
| 3. Morning Bread with the new harness: the "after" | 1.40 |
| 4. The thin coffee book twice, only the look and the main screen: do the two look related? | 0.30 |
| 5. An app of an unfamiliar kind, with sign-in, from the idea to the database, and three changes by chat. It also closes what phase 6 left unseen | 2.15 |
| 6. Box by Box, 20 screens, until all screens stand | 1.90 |
| **Planned** | **7.40** |
| Left for a second try | 0.60 |

That is tight, so a run starts only when the one before was good. If it must be 7, run 5 ends at its first preview, without the database (0.40 less). Each build gets `--max-usd`. The harness stops Meta at USD 5 over all builds of one computer (`budget.vendor_total`): raise it to what `data/harness/spend.jsonl` shows for Meta plus 8.

**What an app may cost afterwards:** six screens at most USD 1.60 on Meta, against 1.03 today.

## Order of work

Everything is free except what the table above names. A step is done when it was seen. Each ends with pictures in `shots/phase7/`, a commit and a push to `main`.

| Step | What | Done when |
| --- | --- | --- |
| **0. Before** | live run 0, no change in the code | 7 screens stand; one sheet beside the book's own descriptions; a list: what the book asked for and did not get, and why |
| **1. By hand** | layer A, the frame, `ObjectStage`, `FigureLead`, `RichList`, `ChoiceTiles`, `ActionBar`, `Moment`, `Travel`. With them 12 screens in the real template: coffee (before and after), gym, and **a household money app that has no pretty picture to lean on**. For each: the main page, one thing, a form, and settings or an error | the owner sees them in the browser, light and dark, with recordings and "before and after", and hears what still looks weak. **Stop for the owner's yes** |
| **2. Into the harness** | the screen plan, the new fields of the look, blocks in the worker's task, two examples, three drafts, the loosened rules, `check` for thin books, the variety check in grey | practice builds of coffee, Morning Bread and the plant shop run to the end; every earlier test passes; the limits on context size hold |
| **3. The other blocks, pictures, judge** | live runs 1 and 2 first: if the blocks do not win, stop and tell the owner. Then the remaining six blocks, Pixabay, made pictures, the measures, the judge, the page with 60 pairs, the mixes and limits | the owner has ranked; the judges are measured against the owner |
| **4. Live** | runs 3 to 6, in this order; what is weak is repaired in the harness, never in the app | the table "Done means" |
| **5. Write it down** | what worked, what each part cost, what was dropped | the report |

If step 0 shows that a full book already gives a beautiful app, step 1 shrinks and the books of agent 3 become the main lever. That is why it comes first.

## Rules that change

| Today | Becomes |
| --- | --- |
| "Motion: none of your own" | motion comes with the parts; the screen only names the moment |
| One gradient, glass or mesh part a screen | one clear subject leads; a rich surface is right where it carries that subject; lists and forms stay calm |
| Three sizes, not more | the scale follows what leads |
| "Hairlines instead of boxes", rows never in cards | a choice is a card, a record is a line |
| `no-slop`, a list of don'ts | for each "not this" a "but this" |
| Two plain screens of another app to copy | two screens of this app; what the old ones teach about data and failures stays as short code |

`inputs/taste.txt` is the owner's page: new wording is proposed and changed after a yes.

**Not loosened:** readable contrast, 44-point targets, large text, less motion, one main action, no colour or size typed into a screen, the limits on context size.

## Done means

| # | Done when |
| --- | --- |
| D1 | The owner calls Morning Bread, the unfamiliar app and the 20-screen app premium, on a screen beside the "before", and for at least one of them on a phone |
| D2 | The same thin book started twice gives two looks and two main screens that do not look related, also in grey (live run 4) |
| D3 | In the 20-screen app no screen falls below the limits, and the owner does not find settings, forms or errors worse than the home page |
| D4 | Every state of every block was seen: loading, empty, error, pressed, chosen, off, long text, no picture; light, dark, large text, less motion |
| D5 | The unfamiliar kind of app, chosen after the blocks are finished, is as good as the others |
| D6 | It is smooth on a cheap Android phone. Without such a phone this line says "not run" |
| D7 | All earlier tests pass; six screens cost at most USD 1.60 on Meta |
| D8 | Another mix of models is one file, and a test proves that nothing else knows their names |

## What I took from the two proposals, and what not

| Idea | Decision | Why |
| --- | --- | --- |
| About 30 blocks, three variants each | **12 blocks and a frame** | 90 choices confuse a cheap model and take long to make well. More come when a real book needs them |
| Eight style families | **no** | a family named by its effect ("night glow") becomes a template. The four questions and the app's own subject do the work |
| A style for each category | **no** | two coffee shops must be able to differ, and no kind of app is locked in |
| Recipes for each kind of screen | **yes, as roles** | what leads and what follows, not a fixed order of blocks |
| Motion and depth made once, free for cheap models | **yes, the core** | layers A and C |
| Pair comparison, one round, best kept | **yes** | the best supported part of the research |
| 20 pairs from the owner | **60** | with 20, a judge that is right 70% of the time fails the test more often than it passes |
| Twelve hand-made screens in light and dark with recordings | **yes, other apps** | with settings and errors among them, and one app without a pretty picture |
| An unfamiliar category in the live test | **yes** | chosen last, so that nobody builds for it |
| No Mobbin, no costly pictures | **yes** | |
| Copying parts of Reacticx | **hardly** | it is built on Skia |

**Later, not now:** Skia (2.9 MB more in the browser), Rive (a clean file needs a paid plan), 3D and shaders, blur on Android, newer shared transitions on the phone (needs Reanimated 4.8.1 and a phone to test), changes to agent 3.

## What may go wrong

- **Nobody has shown that blocks make cheap models' apps more beautiful;** only that more of them work (3% to 70% in one test). Live run 2 tests just that for USD 0.20, before the other six blocks are built.
- **Nothing here was seen on a phone.** The browser preview always shows full effects, a cheap Android phone does not.
- **The contrast check goes blind** where a parent has a background picture or gradient (`src/trial/measure.ts:100`). Light lies on a layer of its own, behind the content.
- **The strong model is not very original** (11th of 15 in one test). If its looks resemble each other, try Gemini 3.8 Flash as art director: one line.

## What needs the owner

1. Yes or no to this plan, and whether the USD 8 for Meta are new money. Phase 6 spent 10.16.
2. After step 1: look, and say yes or no. After step 3: 60 pairs, a quarter of an hour.
3. On the page of Experiential Labs: "Keep going on credits" and auto-recharge off.
4. If there is time: 10 screenshots of apps you find premium, and short recordings on your phone of the five reference apps in motion. Nobody here could see them move.

## Start message

Paste this into a new session on the Mac:

```text
Read docs/harness-study/implementation/PHASE-7.md: it is your brief, and I said yes to it. Read the notes in
docs/harness-study/phase-7-research/ only where a step needs them.

Do steps 0 and 1, then stop and show me.

Step 0 is live: Morning Bread with today's harness, with no change in the code, at most USD 1.70, until all screens stand:
press Ctrl+C once when it says "Phase 5". Before it, set budget.vendor_total for Meta to what data/harness/spend.jsonl already shows plus 8 dollars. Show me one
sheet of the 7 screens beside what the book asked for, and say what was lost and why.

Step 1 is by hand and free: the finish, the frame, six blocks and Travel in the real template, and twelve screens with
them (coffee, gym, a household money app). Light and dark, recordings of the motion, before and after. Compare them
with the rules in 01-reference-apps.md, name the three weakest things, and fix them before you show me. Say honestly what
still looks generic and which parts a cheap model can only fill in.

Only Meta's models, no Anthropic. One Gemini account. Never print a key. Repair the harness, never a generated app.
Work on main in small commits and keep every check green.
```

The commands for step 0, from `harness/`:

```bash
node src/cli/main.ts check ../docs/spec-agent/outputs/stand-in-2026-12-25/run_01MAPJ73DC7FVQ8MSTWVDV9C6Y/book --country DE --currency EUR --allow-unverified-hash
```

```bash
LLM_MODE=live node src/cli/main.ts build ../docs/spec-agent/outputs/stand-in-2026-12-25/run_01MAPJ73DC7FVQ8MSTWVDV9C6Y/book --country DE --currency EUR --allow-unverified-hash --max-usd 1.70 --answers yes
```
