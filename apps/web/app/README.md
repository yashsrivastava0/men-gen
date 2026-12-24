# apps/web/app: the Mobigen website (version 5)

The customer website (homepage, examples, sign-in, projects and a project's five steps: questions, Brief, research, plan, build) as a static React and TypeScript app (ADR 0019): React 19, React Router 8 in framework mode with `ssr: false` (public pages pre-rendered), Vite 8, Tailwind 4, Base UI, Motion, Zustand, TanStack Query; the living meadow is ChatGPT's V3 ported to TypeScript and Canvas 2D (`app/scene/living/`). Without our agents it plays recorded examples, and says so.

One event log per project draws every screen (`app/session/`), whether it comes from a recording or from an agent. The frame, the phone that never leaves and the conversation are in `app/components/studio/`; each step has its own folder beside it. The homepage's design: `docs/frontend/WEBSITE-V4.md`. The research behind version 5: `docs/frontend/research-2026-12-23/`.

```bash
pnpm install
pnpm dev                      # http://127.0.0.1:5180
pnpm check                    # lint, typecheck, unit tests, build
pnpm build && pnpm preview    # serve the static output on http://127.0.0.1:5190
pnpm build && pnpm e2e        # browser tests, in Edge on Windows and Playwright's Chromium elsewhere
pnpm shoot --out shots/home --sizes 1440x900,390x844 --light both home=/   # pictures (scripts/look.mjs)
```

Address parameters for demos and screenshots: `?tod=day|night`, `?freeze=<seconds>` (hold the meadow's clock), `?still=1` (the still photographs), `?scene-debug=1` (`window.__meadow.stats()`). With `pnpm dev`, `/dev/states` opens every example at every step and `/dev/drawings` shows their screens; the built site does not have these two pages.

## The talk and the approval page

No size is asked: the first message starts the talk, and no line promises more than 8 questions (the look questions are counted apart). `components/questions/Features.tsx` is the feature card, `SketchedLooks.tsx` with `components/look/MainScreen.tsx` draws each look option as the person's own main screen (ten layouts), and `components/package/` is the approval page of the complete package (`session/live/compass-package.ts` reads `/package`). A Brief without a package is shown as before. The table-ordering example plays all of it.

## ChatGPT's V3 meadow

The background, the look and the first screen follow ChatGPT's V3 "Living Meadow" exactly (D-238). Its files are in `docs/frontend/design-assets/frontend-gpt-generated/`; `public/meadow/` holds byte-identical copies of its pictures, and `app/scene/living/` is its motion ported line by line (wind springs, the cut-out flowers, grass and cloud, the bee, petals, ladybird, moth and fireflies, the day and night blend). Keep the numbers in step with V3 when changing either side; `docs/frontend/WEBSITE-V4.md` sections 9 and 10 say how it was checked.
