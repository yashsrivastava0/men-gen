# Session B: the premium look (Phase 3). Runs on the Mac.

Read [COMMON.md](COMMON.md) first. Your report is `REPORT-B.md`. Anthropic share: **USD 1.50**.

## Aim

Apps from this harness must look designed: depth, motion, transitions, good type, pictures, charts. Today they would come out clean but flat (white cards, hairlines, one accent). Done when a sample screen set of **two apps with different looks** is in `night/shots-b/`, taken in the browser and on the iOS Simulator, and you would honestly call it premium.

## Your area

`harness/template/` except `runtime/` and `backend/`; `harness/skills/`; `harness/src/context/prompts/` (role texts and house rules, **not** `how-to-work.txt`); `harness/src/roles/` (skill lists); `harness/src/generators/app/`; `harness/src/app-model/ops/look.ts`; `harness/src/checks/house/`; `harness/src/phone/`.

## Work, in this order

Found by reading the code on 2027-01-01; check each before you fix it.

1. **Chosen fonts must arrive.** The art director is not told which of the 21 families exist, `look.set` takes any name, and `fontProblems` runs only in tests; the one real run chose a family the app does not have. Proof: an unknown family is refused with the list; a build prints no "No file for" line.
2. **Close the consistency hole.** `@kit` re-exports all of base, so a screen can style `ButtonBase` itself and skip the kit (the layout skill's own example does). Screens may use layout and text parts of base; anything with a look of its own comes from the kit. Proof: such a screen fails `check`.
3. **Header and transitions.** The house rules say the frame gives both; it gives neither. A header part with back, and a page transition chosen by the look. Proof: two looks move differently in a recording.
4. **Depth and type.** Elevation levels, more than one corner size, letter spacing, in the look and the theme. Proof: visible in the gallery.
5. **Motion and touch.** Press motion on by default; a part for the one special moment of a journey; list enter and leave; a collapsing header; a swipe pager. Every one with a calm fallback for less motion and slow phones. Proof: recording.
6. **Missing parts.** Segmented control, avatar, progress ring, stepper, slider, rating, carousel. `heroui-native` 1.1.2 is pinned but imported nowhere: first prove it renders in the web preview with Expo SDK 58. If an hour does not get it there, write the parts yourself and say so.
7. **Charts, maps, drawing.** `victory-native`, `react-native-maps`, `@shopify/react-native-skia` and `expo-mesh-gradient` are pinned and unused (two are refused by the import rules). Line and donut chart, a map part with a web stand-in, one mesh or Skia background with a plain fallback.
8. **Skills.** Add the fitting parts of `expo/skills` and `callstackincubator/agent-skills` (both MIT; keep their licence notices) and one short anti-slop skill of our own. Screen workers already open at 58,000 to 73,000 tokens and Haiku costs five times more past 100,000: new packs are **listed by name and opened on demand**, not pasted. `tests/unit/context/size.test.ts` must stay green.
9. **Pictures and icon.** If time: an illustration for empty states, an app icon and splash better than a drawn letter.

Keep `frontend/base/api.txt` true: workers learn the parts from it. Every new part must also appear in the gallery.

## Proof on a real renderer

- Browser: the trial tools (`look`) take screenshots. Build a small sample app from the gym book (`docs/spec-agent/outputs/stand-in-2026-12-31/gym-classes/book`) and write its screens by hand or with a model.
- Phone: the iOS Simulator tools. The browser cannot show glass, haptics, sheets, maps or native transitions.
- Get the app onto the simulator with the harness's own command, `node src/cli/main.ts phone <app> --platform ios`. It has never been seen working (tests use pretend processes), so fix what breaks: that is the owner's way to see an app on a phone.

## With a real model

When items 1 to 6 stand, spend your USD 1.50 on one thing: does a real model **use** the new parts? Let it write the kit and two example screens of the gym app (Haiku, stop there), look at the result, and fix the skills and parts it got wrong.

## The top of a page and the bar (phase 6, D-539)

Seen on the first live app: every screen was correct and plain. The reference pictures have a strong coloured top, one drawing that leads, and a floating bar. A small model does not invent that on each screen, so the ready parts do it:

- The look has `top` (`band` or `plain`, a pattern, its strength, round or not) and `bar` (`strip` or `floating`, the chosen place marked by a `line` or a `pill`). The art director sets both.
- Main places get the band and the kit's `TopArt` drawing (one per main place, added to the kit at intake) by themselves. A page about one thing passes its own drawing: `band={{ art: <LeafDrawing /> }}`. Forms and steps stay plain.
- The band scrolls away with the page. Over a list, or when something stays below it, it folds down to the small bar.
- `band`/`onBand` is a tone of its own: the strong colour by day, its deep form in the dark. Words and signs inside a coloured surface take its letters by themselves, also where a worker named a tone made for the ground (`quiet`, `main`).
- Code: `harness/template/frontend/base/layout/Band.tsx`, `effects/PatternSurface.tsx`, `layout/on.ts`, `theme/tones.ts`, `theme/top.ts`.

**Icon and splash.** `look.app_icon` names one sign of the icon library (coffee, leaf, dumbbell); the generator draws it large on the
main colour with the pattern of the top (`src/generators/app/sign.ts`). Without it the initials stay; the owner's logo wins over both.
