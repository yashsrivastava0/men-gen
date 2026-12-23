# apps/web/app: the Mobigen website (version 4)

The customer website (homepage, sign-in, projects and the workspace) as a static React and TypeScript app (ADR 0019): React 19, React Router 8 in framework mode with `ssr: false` (public pages pre-rendered), Vite 8, Tailwind 4, Base UI, Motion, Zustand, TanStack Query; the living meadow is ChatGPT's V3 ported to TypeScript and Canvas 2D (`app/scene/living/`). It is a **front-end demo with example data** until it is connected to the Python services.

Design and build brief: `docs/frontend/WEBSITE-V4.md`.

```bash
pnpm install
pnpm dev                      # http://127.0.0.1:5180
pnpm check                    # lint, typecheck, unit tests, build
pnpm build && pnpm preview    # serve the static output on http://127.0.0.1:5190
node scripts/shoot.mjs --paths / --sizes 1440x900,390x844 --tod day,night --out shots/home
```

Address parameters for demos and screenshots: `?tod=day|night`, `?freeze=<seconds>` (hold the meadow's clock), `?still=1` (the still photographs), `?scene-debug=1` (`window.__meadow.stats()`), on a workspace `?stage=interview|brief|research|plan|handoff`, and `/app/p/new?scenario=<id>` to start from one example (`table-ordering`, `yoga-studio`, `site-safety`, `clinic-appointments`).

## ChatGPT's V3 meadow

The background, the look and the first screen follow ChatGPT's V3 "Living Meadow" exactly (D-238). Its files are in `docs/frontend/design-assets/frontend-gpt-generated/03 Living Meadow/`; `public/meadow/` holds byte-identical copies of its pictures, and `app/scene/living/` is its motion ported line by line (wind springs, the cut-out flowers, grass and cloud, the bee, petals, ladybird, moth and fireflies, the day and night blend). Keep the numbers in step with V3 when changing either side; `docs/frontend/WEBSITE-V4.md` sections 9 and 10 say how it was checked.

