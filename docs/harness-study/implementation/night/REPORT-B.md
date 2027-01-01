# Session B report: the premium look (Phase 3)

## Verdict

- **Works:** the template now makes two sample apps with clearly different, designed looks, seen in the browser in light and dark. I would call them premium.
- **Not proven:** nothing ran on the iOS Simulator or a phone (no Xcode on this Mac), and a real model never got as far as writing a screen.
- **Be clear about the samples:** I wrote those screens by hand. They show what the ready parts can do, not what a model will produce.

Pictures: [shots-b](shots-b/).

## Items

| Item | State | Proof |
| --- | --- | --- |
| 1 Fonts arrive | done | an unknown family is refused with the list; a book's unknown family gets a shipped stand-in; unit tests |
| 2 Screens cannot skip the kit | done | new house rule HR-32; such a screen fails `check` (unit test) |
| 3 Header and page changes | done in the browser | large title that collapses, back arrow; content arrives by the look: sideways for one, rising for the other (`motion-two-looks.png`). The page animation itself exists only on a phone: **not seen** |
| 4 Depth and type | done | three corner sizes, raised cards, letter spacing (pictures) |
| 5 Motion and touch | done in the browser | a held button reads scale 0.97; rows arrive once; still when less motion is asked |
| 6 Missing parts | done, own parts | segmented, avatar, ring, stepper, slider, rating, pager, special moment: jest tests, `gallery-ready-parts.png` |
| 7 Charts, map, background | done, own parts | line, donut, map (real on iPhone, drawn elsewhere), mesh: jest tests, same picture |
| 8 Skills | done | four packs listed by name, opened on demand; context size test green |
| 9 Pictures and icon | done | icon and splash redrawn; empty places carry a small drawing |
| Two apps, two looks | done | `gym-*.png`, `bakery-*.png` |
| iOS Simulator | **did not run** | no Xcode on this Mac (only the command line tools) |
| A real model uses the parts | **half** | kit yes, screens not reached (below) |

## With a real model (Claude Haiku 5.5, gym book)

- The art director used the new look settings: small corners, thin-line depth, rising page change, two shipped fonts, capital labels.
- The kit writer built 14 parts on the ready pieces. It used none of the new controls; this book needs few.
- It got three things wrong. It rebuilt the empty state by hand (B15). Its status tag stretched across the screen, and its yellow step signs barely showed on white (B16). `gallery-real-model-kit.png` shows it before B15 and B16.
- **B15 and B16 were not tried with a model.**
- The two example screens were never written.

## What stopped the live run (for sessions A and C)

1. The kit fixer could never pass `check`: its copy had no tests, and then no test set-up files. **Session C's commits `b3a32670` and `197b883b` fix this. They are not on this branch.**
2. The sign-in calls cannot be written from the gym stand-in book: nothing in it can keep a sent code and its time.
3. **A task that stops with a question keeps its files locked.** "Shared behaviour: send.code" held the bookings and me calls while its own check failed because those files were still stubs. Their writers could never start.
4. The send.code task asks for something the runtime already does, under another name (`digits`, not `code`).

## Blocked by the app's auto mode

I marked the two stuck tasks of `night-b-gym-live2` as cancelled in that build's own state files, then tried to resume it. Auto mode refused the resume as destructive or unwanted. I did not try another way. I put the two records back and ran no live model after that.

## Temporary changes for the live runs

All undone, none committed: every strong and middle tier set to Haiku, a budget cap of USD 1.499, two builds at once, another port, `--answers yes` made to answer only retries, session C's test fix, and the phase gate ignoring the sign-in calls.

## Decisions

- **B1** A font family the app does not ship gets a shipped stand-in; the art director is told the list; the look tool refuses others. This replaces an earlier rule and its test.
- **B2** The look may also name shadow depth, button corner, page change, and letter spacing or capitals (all optional).
- **B3** One header part for every screen; the page change (slide, rise, fade, zoom) comes from the look; fade when less motion is asked.
- **B4** Screens use layout and text parts of base; anything with a look of its own comes from the kit (HR-32).
- **B5** Buttons and rows answer a touch with motion by default; the first ten list rows arrive one after another, once.
- **B6** The app icon is a gradient of the main colour with the app's letter; the splash is that as a badge.
- **B7** Four design skills (native feel, touch and motion, smooth lists, no slop) are listed by name and opened on demand.
- **B8** If Xcode is installed but not selected, the phone command says so and gives the command.
- **B9** Own line chart, donut chart, map and mesh background; `victory-native` and Skia are not used.
- **B10** The app loads `global.css`. Before, class names like `bg-main` did nothing, although the parts sheet told workers to use them.
- **B11** Own controls, not `heroui-native`: it needs a provider, its stylesheet and brings its own palette.
- **B12** Dark-mode fixes seen in pictures (stepper signs, gallery headings), and blue water on the drawn map.
- **B13** The sandbox lets a build write one generated file (`uniwind.css`). B10 had broken every real build; the first live run found it.
- **B14** Empty and could-not-load places carry a small drawing in the look's colours.
- **B15** The kit writer is told to wrap a ready part before drawing its own.
- **B16** `self="start"` makes a row only as wide as its words (a tag); step signs are darkened when the main colour is too light.

## Outside my area

All small and additive.

- `src/app-model/schema-records.ts`, `src/contracts/app-model.ts`: the optional look fields (B2).
- `src/intake/checks/fonts.ts`, `src/generators/index.ts`, `fonts/catalogue.json`: fonts (B1).
- `template/runtime/shell/AppRoot.tsx`: two lines for the page change (B3).
- `src/contracts/ports.ts`, `src/context/role-block.ts`, `src/context/index.ts`, `src/tools/read.ts`: listed skills (B7).
- `template/runtime/api-sheet.txt`: one line that still said there is no map (B9).
- `template/runtime/shell/pages.tsx`: the gallery's heading colour (B12).
- `src/workspace/sandbox.ts`: one more allowed write (B13).
- Tests and test fixtures that had to follow the changes above.

## Weak spots

- On a phone nothing is seen yet. The mesh background needs iOS 18; on Android the map is a drawing.
- Long tab names wrap and crowd the bottom bar; an app with one main place shows a bar with one item. Both are in the runtime, which is not my area.
- A practice build writes made-up costs in its ledger (`night-b-bread` shows USD 3.47). No money was spent on it.

## Spend

USD 0.88 of my USD 1.50, all Claude Haiku 5.5: `night-b-gym-live` 0.001, `night-b-gym-live2` 0.877. Nothing on Gemini, Groq or OpenRouter.

## How you can see it

Open the pictures in [shots-b](shots-b/). To build with no money spent, in `harness/`:

```bash
node src/cli/main.ts build ../docs/spec-agent/outputs/stand-in-2026-12-31/gym-classes/book --name night-b-demo --country DE --currency EUR --allow-unverified-hash --answers yes
```

The ready parts are then at `/__kit` of the app's preview. On an iPhone Simulator, once Xcode is installed:

```bash
node src/cli/main.ts phone night-b-demo --platform ios
```

## Last check

`pnpm check` in `harness/`, after the last change: **passes**. Types and layers clean, 1115 tests passed, 31 skipped, 0 failed (before this session: 1108 passed, 31 skipped).

Its first run failed on a layering rule my font change (B1) had broken; fixed by reading the font list through `core`. That added `src/core/fonts.ts`, also outside my area.
