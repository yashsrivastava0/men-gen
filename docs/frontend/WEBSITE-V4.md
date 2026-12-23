# Mobigen website, version 4: design and build brief

Written 2026-12-23 by the lead for the agents building `apps/web/app/` (branch `feat/web-app`). Read this page, then [CLAUDE-FRONTEND-HANDOFF.md](CLAUDE-FRONTEND-HANDOFF.md) (the owner's taste and what was wrong with ChatGPT's prototype) and [ADR 0019](../adr/0019-customer-website-frontend-stack.md) (the stack).

## 1. What we are making

The public website and the signed-in workspace of Mobigen, an AI mobile app builder. A person types an idea, answers a few questions, approves a Brief, watches research, approves a Plan, and the plan is handed to the builder. **This version is a front-end demo with example data**, labelled as an example where a real product would show real results. It never says "Your app is ready": the engine ends with an approved plan.

The visual direction is ChatGPT's V3 "Living Meadow", which the owner called "nearly perfect" except for its layout. Its files are in the repository since afadda1 (`docs/frontend/design-assets/frontend-gpt-generated/03 Living Meadow/`), and the site now follows it exactly (D-238): V3's own photographs and motion behind every page, day and night with V3's sun/moon and pause buttons, V3's glass, type, colours, logo and font file, and its first screen in V3's own places. The owner's newest instruction (2026-12-23): **the layout must work like Emergent, Lovable and Replit** (a big prompt on the homepage; a workspace with the conversation on the left and the live preview on the right), and nothing may look generic.

## 2. Screens (ten)

| # | Screen | Route | Notes |
| --- | --- | --- | --- |
| 1 | Home, first screen | `/` | "AI mobile app builder", "Type it. Tap it.", the phone, the glass prompt box over the phone's base, "You approve the plan before anything is built." |
| 2 | Home, composing | `/` (state) | On the first keystroke the phone glides **right** and grows; the box glides **left**, grows taller and shows example chips; the phone sketches the closest example live |
| 3 | Home, scroll journey | `/#how`, `#examples`, `#companies` | Four steps (Describe, Answer, Approve, Build), example apps, why companies trust it, final call to action, footer. The meadow stays still behind the reading; V3's frame never pans |
| 4 | Sign in | a dialog over the homepage ("Build my app" when signed out), and `/sign-in` for direct visits | Keeps the typed idea ("Your idea is saved"). Example only: no password, no real account. After sign-in the homepage makes the project and goes straight to `/app/p/<id>`, so the phone glides into the workspace |
| 5 | Projects | `/app` | Cards with a small phone and a status (Interview, Brief approved, Researching, Plan ready, Handed off) |
| 6 | Workspace: interview | `/app/p/:id` stage `interview` | Chat left with multiple-choice cards ("You decide", "Something else", why we ask); phone right builds up part by part |
| 7 | Workspace: Brief (Gate 1) | stage `brief` | The plain-language Brief on the right; "Approve the Brief" with version and short hash |
| 8 | Workspace: research | stage `research` | Live research feed (example events), coverage; skip button |
| 9 | Workspace: Plan (Gate 2) | stage `plan` | Areas, screens with small phones, journeys, data, build order; "Approve the plan" with version and hash |
| | Right-side tabs | all stages | Preview, Brief, Research, Plan (each enabled once it exists); the hand-off shows as a banner on the Plan tab |
| 10 | Workspace: handed off | stage `handoff` | "Plan approved and sent to the builder", file name `APP_SPEC.md`, version, hash, what happens next |
| (11) | Not found | `*` | The meadow, a short line, a way home |

`/app/p/new?scenario=<id>` starts a project from one example (`table-ordering`, `yoga-studio`, `site-safety`, `clinic-appointments`). `?stage=interview|brief|research|plan|handoff` on a workspace URL jumps to a stage (for screenshots and demos). `?tod=day|night` fixes the light (kept for the tab's session, until the visitor uses the sun and moon button), `?freeze=<seconds>` holds the meadow's clock (comparable screenshots), `?still=1` shows the still photographs only, `?scene-debug=1` exposes `window.__meadow.stats()` for tests.

## 3. Layout rules (what was "broken" before)

ChatGPT scaled one fixed 1600 x 900 stage to the window, so tall or narrow windows shrank everything to a strip. The homepage's first screen and the public menu now use V3's own geometry **on wide windows only** (1024 px and up, wider than 8 : 7), through one CSS unit, `--u` (one pixel of V3's design; `app/styles/public.css`), so text stays crisp and every place matches V3 at any wide size. Tall and narrow windows get a column. Everything else lays out with flex and grid, `clamp()` type, container units inside the phone, and real breakpoints:

| Width | Home | Workspace |
| --- | --- | --- |
| 1280 px and up | V3's first screen in V3's places (menu, headline, phone, composer, approval line), scaled by `--u` | chat column 440 to 480 px on the left, preview fills the right, top bar across |
| 768 to 1279 | V3's places when wider than 8 : 7 from 1024 px, else the column; nav links stay | chat 380 px left, preview right; the phone scales down |
| under 768 | a column: headline, phone (it gives way on short screens so the first screen fits an iPhone in Safari), the composer over its base, the approval line | one pane at a time with a Chat / Preview switch at the bottom |

Check every screen at **1440 x 900, 1920 x 1080, 1366 x 650, 820 x 1180 and 390 x 844**. Nothing may overlap the headline, nothing may be cut off, and text must be readable over the photograph by day and at night.

`PREVIEW_SIDE` (in `app/lib/layout.ts`) is the one switch for the side of the phone in the composing state and the workspace (`"right"` now, Lovable-style). If the owner wants ChatGPT's original direction (phone left), it is a one-line change.

## 4. Design system

All tokens are in `app/app.css`; components define no colours of their own.

- **Type:** V3's exact font: `@fontsource-variable/inter/wght.css` (its Latin file is byte-identical to V3's `inter.woff2`), no optical sizes and no extra font features. The first screen uses V3's sizes (eyebrow 23, headline 108 at weight 670 and -5.85 tracking, composer 30, menu 21 and brand 30, in `--u`); elsewhere the `display` utility (-0.054em, weight 670). Numbers in tables use `tabular`.
- **Colour:** V3's: white ink (`--ink`, `--ink-soft`, `--ink-faint`) on the photograph and the glass in both lights, `--ink-inverse` on white switches and chips; `on-sky` for large type straight on the photograph, `on-sky-small` (V3's tighter shadow) for small type. Inside `dialog-surface` (V3's dialogs: light paper by day, navy at night) the tokens take the dialog's values. **Coral (`btn-coral`) is used once per screen, for the main action** ("Build my app" on the homepage). No purple gradients, no glowing orbs, no robots, no floating-card collages.
- **Glass:** V3's recipe. `glass` is V3's menu glass (blue tint .34 by day, navy .67 at night, blur 13 px, bright inner rims at the top left); add `glass-strong` for the composer and `glass-sheet` for panels of reading (V3's planner tint: .80 by day, .91 at night). V3's switch (`switch-track`, `switch-on`), outlined pill (`chip`), text field (`field-box`) and coral (`btn-coral`, `btn-approve`) are utilities too.
- **Radius:** 22 px panels, 26 px prompt box, pills fully round, the phone in container units.
- **Motion:** Motion for React (`motion/react`). Springs for layout (stiffness 220 to 280, damping 26 to 32), 0.35 to 0.6 s for opacity, `ease-glide` for CSS. Nothing moves for no reason: motion explains a change (the phone moving aside, a part appearing in the app, a step finishing). `MotionConfig reducedMotion="user"` is set in the root; CSS animations stop under reduced motion.
- **Icons:** Lucide, stroke 1.9 to 2.2.
- **The phone:** `components/phone/Phone.tsx`, one unbranded phone in real HTML, sized by its wrapper (give it a height, the width follows the 9:19.4 shape). It draws a `PreviewModel` (`components/phone/types.ts`); `reveal` shows the first N blocks so app parts appear one by one.
- **The background:** `components/scene/SceneCanvas.tsx` mounts the meadow once in the root, behind every page: V3's photographs (`public/meadow/`) and V3's motion ported line by line to TypeScript and Canvas 2D (`app/scene/living/`). Pages say how busy the screen is with `useUi().setSceneMode("hero" | "composing" | "workspace" | "page")`; the light and the pause button are in the store. Pages never touch the scene.

## 5. Code layout and ownership

```
apps/web/app/
  app/root.tsx, app/routes.ts, app/app.css          lead
  app/lib/, app/state/                              lead (ask for changes)
  app/components/brand/, nav/, ui/                  lead
  app/components/phone/                             screens agent (keep the PreviewModel API)
  app/components/scene/, app/scene/                 scene agent
  app/routes/home.tsx, app/components/home/, composer/      home agent
  app/routes/project.tsx, app/components/workspace/, app/demo/   workspace agent
  app/routes/sign-in.tsx, projects.tsx, not-found.tsx, app/components/auth/, app/components/projects/   screens agent
  tests/unit, tests/e2e                             each agent adds its own files
```

Example content lives in data files (`app/demo/scenarios/*.json`, rule 8). Text from a person or a model is always rendered as text, never as HTML (`dangerouslySetInnerHTML` is a lint error).

## 6. How to check your work

```bash
cd apps/web/app
pnpm install                     # once per worktree
pnpm dev --port <your port>      # or: pnpm build && node scripts/serve-build.mjs <port>
node scripts/shoot.mjs --base http://127.0.0.1:<port> --paths / --sizes 1440x900,390x844 --tod day,night --out shots/<name>
pnpm lint && pnpm typecheck && pnpm test && pnpm build
```

`shoot.mjs` drives the installed Google Chrome with the GPU on, so the meadow's canvas runs as in a real browser. Look at every screenshot (the Read tool shows images) and fix what looks wrong before reporting. Screenshots go in `shots/` (git-ignored).

## 7. Connecting to the real product (later)

The Python services own the logic (`docs/api/compass.md`, `docs/api/research-agent.md`, `docs/api/spec-agent.md`, `docs/specs/events-and-api.md`). When connected: TanStack Query for requests, `EventSource` for progress, an HttpOnly session cookie, one address with a proxy (ADR 0019 rules 1 to 5). Two approvals, each by version and hash; progress only from server events. The demo store (`app/demo/`) is the seam that will be replaced.

## 8. Quality bar: no "AI slop" (the review checklist)

The owner's words: premium, advanced, "wow", very smooth, easy to use, 2026-level; never generic. Every screen is checked against this list at the five sizes, by day and at night, **over the moving meadow** (not the still photograph), before it counts as done.

- **Type.** One display size per screen. Headings use `text-wrap: balance`, paragraphs `text-wrap: pretty`; no orphan word on a line of its own; body lines 50 to 75 characters. A small, consistent scale (13, 15, 17, 22, 28, 40, display). Numbers in tables and prices are tabular. No body text in capitals; small caps labels only with letter spacing.
- **Space and alignment.** A 4 and 8 px rhythm; panels pad 24, 28 or 32 px; everything on a screen shares a few left edges; nothing touches a window edge; radii come from the tokens.
- **Colour.** Tokens only. Coral once per screen, for the main action. No purple or violet anywhere, no neon glow, no glowing orbs, no rainbow gradients. Shadows are soft and come from the top left (the same light as the illustrations). Text contrast at least WCAG AA in every light, measured over the meadow.
- **Glass.** One recipe (`glass`, `glass-strong`, `glass-sheet`, `glass-thin`). At most two layers of glass over each other. Long text sits on `glass-sheet`. The glass must read as glass over the moving meadow: visible blur, a bright top rim, no muddy grey.
- **Motion.** Every movement explains a change (the phone moving aside, a part appearing, a step finishing). Springs for layout, short fades for small things, nothing loops in the interface, no layout jumps, reduced motion respected.
- **Words.** Plain words, short sentences. No buzzwords ("AI-powered", "unleash", "revolutionise", "seamless", "cutting-edge", "supercharge", "magic"). No invented customers, logos, numbers or quotes. Demo content says it is an example. Buttons say what they do. Never "Your app is ready".
- **Icons.** Lucide only, one stroke weight per size, optically centred in buttons. No sparkles icon, no robot, no emoji in the interface.
- **States.** Every control has hover, focus (visible ring), pressed and disabled states; every list has an empty state; anything that waits has a calm waiting state.
- **Fit.** No horizontal scroll at any size; the main action within thumb reach on a phone; safe areas respected; nothing hidden under the top bar.

## 9. Speed, stills and motion (V3's meadow)

- **Pacing.** The meadow draws on every display frame (at most every 12 ms, as V3) on the homepage hero and while composing; behind the glass-heavy pages (workspace, projects, sign-in) 30 times a second; 20 in a window without focus. A change of light or of page always runs at the full rate. One canvas the size of V3's photographs (1672 x 941) is drawn and covered over the window by CSS, like the photograph under it.
- **Stills first.** `public/phase.js` sets the light and preloads that light's photograph before the first paint; the day photograph is an `<img>` (low priority, so React adds no preload of its own), the night one a CSS background used only at night. The moving layer draws over the same photograph, so nothing jumps when it starts.
- **Light.** Day and night, V3's two; the site opens in day as V3 does and remembers the visitor's choice. A change blends through V3's blue-hour sky in about 1.6 s; with the pause button on, at once.
- **Reduced motion.** The still photographs only: the moving canvas is hidden, the phone does not float, the first-screen glide is a cut.
- **Page transitions.** The routes sit in a `[data-page]` wrapper that is the fading layer (the document root is not captured, because its snapshot is opaque and hid the meadow); the meadow is its own layer underneath and keeps moving; an element named `app-phone` glides between pages. Glass looks unblurred for the 0.3 s of the fade, a known limit of the API.
- **Entrance.** On the first visit the words rise out of a blur without fading (readable and contrast-safe from the first frame), then the phone, then the composer.

## 10. ChatGPT's own pictures

The owner put ChatGPT's V1 to V3 files on `main` (afadda1, `docs/frontend/design-assets/`). `apps/web/app/public/meadow/` holds byte-identical copies of V3's `Source/images` (day, twilight, night, ladybird, moth, the pasta photograph); the importer planned before (D-235) is removed. The port was checked against V3's own page, both rendered at the same moment of the 24-second loop with the interface hidden: night pixel-identical, day 0.3/255 mean difference. In WebKit (Safari's engine) there is no canvas `filter`, so the cut-outs are feathered with the same Gaussian drawn as a shadow (`app/scene/living/grove.ts`).

