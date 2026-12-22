# apps/web/app: the Mobigen website (version 4)

The customer website (homepage, sign-in, projects and the workspace) as a static React and TypeScript app (ADR 0019): React 19, React Router 8 in framework mode with `ssr: false` (public pages pre-rendered), Vite 8, Tailwind 4, Base UI, Motion, Three.js (the living meadow), Zustand, TanStack Query. It is a **front-end demo with example data** until it is connected to the Python services.

Design and build brief: `docs/frontend/WEBSITE-V4.md`.

```bash
pnpm install
pnpm dev                      # http://127.0.0.1:5180
pnpm check                    # lint, typecheck, unit tests, build
pnpm build && pnpm preview    # serve the static output on http://127.0.0.1:5190
node scripts/shoot.mjs --paths / --sizes 1440x900,390x844 --tod day,night --out shots/home
```

Address parameters for demos and screenshots: `?tod=dawn|day|golden|night`, `?freeze=<seconds>`, `?still=1`, `?quality=low|medium|high`, on a workspace `?stage=interview|brief|research|plan|handoff`, and `/app/p/new?scenario=<id>` to start from one example (`table-ordering`, `yoga-studio`, `site-safety`, `clinic-appointments`).

## ChatGPT's reference pictures

The living meadow is drawn in code. To also use the exact pictures of ChatGPT's meadow prototype, copy its folder to this machine (for example the whole `data/design-references/` folder into the main checkout's `data/`), then:

```bash
node scripts/import-reference.mjs                      # or: node scripts/import-reference.mjs "<path to the prototype folder>"
pnpm build && pnpm preview
```

The script reads every picture, also the ones embedded in the prototype's HTML, takes the widest landscape as the meadow (one per light when the file names say morning, golden hour or night; otherwise the day picture is graded for each light, with stars at night), measures its horizon and writes WebP files and `manifest.json` to `public/reference/`. The light menu then offers **Background: Living meadow / Reference picture**, and `?background=reference` shows it directly. Commit `public/reference/` to ship the pictures with the site. Nothing in the source folder is changed.
