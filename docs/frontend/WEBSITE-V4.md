# Mobigen website, version 4: design and build brief

Written 2026-12-23 by the lead for the agents building `apps/web/app/` (branch `feat/web-app`). Read this page, then [CLAUDE-FRONTEND-HANDOFF.md](CLAUDE-FRONTEND-HANDOFF.md) (the owner's taste and what was wrong with ChatGPT's prototype) and [ADR 0019](../adr/0019-customer-website-frontend-stack.md) (the stack).

## 1. What we are making

The public website and the signed-in workspace of Mobigen, an AI mobile app builder. A person types an idea, answers a few questions, approves a Brief, watches research, approves a Plan, and the plan is handed to the builder. **This version is a front-end demo with example data**, labelled as an example where a real product would show real results. It never says "Your app is ready": the engine ends with an approved plan.

The visual direction is ChatGPT's "Meadow Breeze" prototype, which the owner called "nearly perfect" except for its layout. Its files are on the owner's Windows laptop only (`data/design-references/`, not in git), so this build follows the handoff's description: bright sky and clouds, a summer meadow with flowers and real wind, liquid glass, an Apple-like font, one unbranded phone, the light following the time of day (morning, day, golden hour, night). The owner's newest instruction (2026-12-23): **the layout must work like Emergent, Lovable and Replit** (a big prompt on the homepage; a workspace with the conversation on the left and the live preview on the right), and nothing may look generic.

## 2. Screens (ten)

| # | Screen | Route | Notes |
| --- | --- | --- | --- |
| 1 | Home, first screen | `/` | "AI mobile app builder", "Type it. Tap it.", the phone, the glass prompt box over the phone's base, "You approve the plan before anything is built." |
| 2 | Home, composing | `/` (state) | On the first keystroke the phone glides **right** and grows; the box glides **left**, grows taller and shows example chips; the phone sketches the closest example live |
| 3 | Home, scroll journey | `/#how`, `#examples`, `#companies` | Four steps (Describe, Answer, Approve, Build), example apps, why companies trust it, final call to action, footer. The camera drifts through the meadow as you scroll |
| 4 | Sign in | a dialog over the homepage ("Build my app" when signed out), and `/sign-in` for direct visits | Keeps the typed idea ("Your idea is saved"). Example only: no password, no real account. After sign-in the homepage makes the project and goes straight to `/app/p/<id>`, so the phone glides into the workspace |
| 5 | Projects | `/app` | Cards with a small phone and a status (Interview, Brief approved, Researching, Plan ready, Handed off) |
| 6 | Workspace: interview | `/app/p/:id` stage `interview` | Chat left with multiple-choice cards ("You decide", "Something else", why we ask); phone right builds up part by part |
| 7 | Workspace: Brief (Gate 1) | stage `brief` | The plain-language Brief on the right; "Approve the Brief" with version and short hash |
| 8 | Workspace: research | stage `research` | Live research feed (example events), coverage; skip button |
| 9 | Workspace: Plan (Gate 2) | stage `plan` | Areas, screens with small phones, journeys, data, build order; "Approve the plan" with version and hash |
| | Right-side tabs | all stages | Preview, Brief, Research, Plan (each enabled once it exists); the hand-off shows as a banner on the Plan tab |
| 10 | Workspace: handed off | stage `handoff` | "Plan approved and sent to the builder", file name `APP_SPEC.md`, version, hash, what happens next |
| (11) | Not found | `*` | The meadow at night, a short line, a way home |

`/app/p/new?scenario=<id>` starts a project from one example (`table-ordering`, `yoga-studio`, `site-safety`, `clinic-appointments`). `?stage=interview|brief|research|plan|handoff` on a workspace URL jumps to a stage (for screenshots and demos). `?tod=dawn|day|golden|night` fixes the light, `?freeze=<seconds>` freezes the meadow's clock, `?still=1` shows one still frame, `?quality=low|medium|high` fixes the background quality.

## 3. Layout rules (what was "broken" before)

ChatGPT scaled one fixed 1600 x 900 stage to the window, so tall or narrow windows shrank everything to a strip. **Never scale a fixed stage.** Lay out with flex and grid, `clamp()` type, container units inside the phone, and real breakpoints:

| Width | Home | Workspace |
| --- | --- | --- |
| 1280 px and up | centred column; phone up to 760 px tall; box `min(760px, 100%)` | chat column 440 to 480 px on the left, preview fills the right, top bar across |
| 768 to 1279 | same, smaller phone; nav links stay | chat 380 px left, preview right; the phone scales down |
| under 768 | headline at about 42 px, phone sized to the space left, the box near the bottom (thumb reach) | one pane at a time with a Chat / Preview switch at the bottom |

Check every screen at **1440 x 900, 1920 x 1080, 1366 x 650, 820 x 1180 and 390 x 844**. Nothing may overlap the headline, nothing may be cut off, and text must be readable over the sky in all four lights.

`PREVIEW_SIDE` (in `app/lib/layout.ts`) is the one switch for the side of the phone in the composing state and the workspace (`"right"` now, Lovable-style). If the owner wants ChatGPT's original direction (phone left), it is a one-line change.

## 4. Design system

All tokens are in `app/app.css`; components define no colours of their own.

- **Type:** Inter Variable with optical sizes (`@fontsource-variable/inter/opsz.css`), so large text uses the display cut automatically. The headline uses the `display` utility (tight tracking -0.045em, weight 680). Body 15 to 17 px, weight 450 to 520. Numbers in tables use `tabular`.
- **Colour:** ink (`--ink`, `--ink-soft`, `--ink-faint`) changes with the light; `on-sky` is for text straight on the sky. **Coral (`btn-coral`) is used once per screen, for the main action** ("Build my app" on the homepage). No purple gradients, no glowing orbs, no robots, no floating-card collages.
- **Glass:** the `glass` utility (tint, blur 22 px, saturation, a bright top rim, a soft inner shade, a specular sheen, a lifting shadow); `glass-strong` for panels that hold long text; `glass-thin` for small pills. At night glass turns deep blue with a cool rim.
- **Radius:** 22 px panels, 26 px prompt box, pills fully round, the phone in container units.
- **Motion:** Motion for React (`motion/react`). Springs for layout (stiffness 220 to 280, damping 26 to 32), 0.35 to 0.6 s for opacity, `ease-glide` for CSS. Nothing moves for no reason: motion explains a change (the phone moving aside, a part appearing in the app, a step finishing). `MotionConfig reducedMotion="user"` is set in the root; CSS animations stop under reduced motion.
- **Icons:** Lucide, stroke 1.9 to 2.2.
- **The phone:** `components/phone/Phone.tsx`, one unbranded phone in real HTML, sized by its wrapper (give it a height, the width follows the 9:19.4 shape). It draws a `PreviewModel` (`components/phone/types.ts`); `reveal` shows the first N blocks so app parts appear one by one.
- **The background:** `components/scene/SceneCanvas.tsx` mounts the meadow once in the root, behind every page. Pages set the camera framing with `useUi().setSceneMode("hero" | "composing" | "workspace" | "page")` and the homepage journey with `setJourney(0..1)`. Pages never touch Three.js.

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

`shoot.mjs` drives the installed Google Chrome with the GPU on, so WebGL is real (Apple M4 through Metal). Look at every screenshot (the Read tool shows images) and fix what looks wrong before reporting. Screenshots go in `shots/` (git-ignored).

## 7. Connecting to the real product (later)

The Python services own the logic (`docs/api/compass.md`, `docs/api/research-agent.md`, `docs/api/spec-agent.md`, `docs/specs/events-and-api.md`). When connected: TanStack Query for requests, `EventSource` for progress, an HttpOnly session cookie, one address with a proxy (ADR 0019 rules 1 to 5). Two approvals, each by version and hash; progress only from server events. The demo store (`app/demo/`) is the seam that will be replaced.

## 8. Quality bar: no "AI slop" (the review checklist)

The owner's words: premium, advanced, "wow", very smooth, easy to use, 2026-level; never generic. Every screen is checked against this list at the five sizes and in the four lights, **over the living meadow** (not the still poster), before it counts as done.

- **Type.** One display size per screen. Headings use `text-wrap: balance`, paragraphs `text-wrap: pretty`; no orphan word on a line of its own; body lines 50 to 75 characters. A small, consistent scale (13, 15, 17, 22, 28, 40, display). Numbers in tables and prices are tabular. No body text in capitals; small caps labels only with letter spacing.
- **Space and alignment.** A 4 and 8 px rhythm; panels pad 24, 28 or 32 px; everything on a screen shares a few left edges; nothing touches a window edge; radii come from the tokens.
- **Colour.** Tokens only. Coral once per screen, for the main action. No purple or violet anywhere, no neon glow, no glowing orbs, no rainbow gradients. Shadows are soft and come from the top left (the same light as the illustrations). Text contrast at least WCAG AA in every light, measured over the meadow.
- **Glass.** One recipe (`glass`, `glass-strong`, `glass-thin`). At most two layers of glass over each other. Long text sits on `glass-strong`. The glass must read as glass over the moving meadow: visible blur, a bright top rim, no muddy grey.
- **Motion.** Every movement explains a change (the phone moving aside, a part appearing, a step finishing). Springs for layout, short fades for small things, nothing loops in the interface, no layout jumps, reduced motion respected.
- **Words.** Plain words, short sentences. No buzzwords ("AI-powered", "unleash", "revolutionise", "seamless", "cutting-edge", "supercharge", "magic"). No invented customers, logos, numbers or quotes. Demo content says it is an example. Buttons say what they do. Never "Your app is ready".
- **Icons.** Lucide only, one stroke weight per size, optically centred in buttons. No sparkles icon, no robot, no emoji in the interface.
- **States.** Every control has hover, focus (visible ring), pressed and disabled states; every list has an empty state; anything that waits has a calm waiting state.
- **Fit.** No horizontal scroll at any size; the main action within thumb reach on a phone; safe areas respected; nothing hidden under the top bar.

## 9. Speed, stills and motion (as built after the review)

- **Pacing.** The meadow draws at the display's full rate on the homepage hero and while composing. Behind the glass-heavy pages (workspace, projects, sign-in) it draws 30 times a second, and 20 after 8 s without input or when the window loses focus; any camera move runs at full rate. Each meadow frame makes the browser re-blur every glass panel above it, so this halves the glass cost where nothing needs 60 frames. On sharp screens the workspace draws at 0.85 of the pixel ratio (never below 1). `app/scene/pace.ts`.
- **Quality.** `auto` starts high on desktops and lower on touch or small machines, and steps down (at most twice) when 90 frames average over 20.5 ms or more than 12 % of frames miss the display. Measured at 2560 x 1440 as a stand-in for an Iris Xe laptop: workspace and projects went from 35 to 50 fps with stutter to a steady 60.
- **Stills first.** Three posters per light (`public/scene/poster-<phase>{,-wide,-tall}.jpg`: 1600 x 900, 2160 x 900, 720 x 1415), each matching the live camera at that shape; `public/phase.js` preloads the right one before the first paint and the live clock starts at the posters' moment, so the fade from still to live has no jump.
- **Reduced motion.** One still frame in the hero framing; the camera does not follow the scroll; page changes switch the light as a cut.
- **Page transitions.** The routes sit in a `[data-page]` wrapper that is the fading layer (the document root is not captured, because its snapshot is opaque and hid the meadow); the meadow is its own layer underneath and keeps moving; an element named `app-phone` glides between pages. Glass looks unblurred for the 0.3 s of the fade, a known limit of the API.
- **Scroll journey.** The camera walks into the meadow through "How it works" and the examples, then rises, so the closing question sits on open sky.

## 10. ChatGPT's own pictures (the reference background)

The prototype's files are on the Windows laptop only, so the default background is the living meadow drawn in Three.js. `apps/web/app/scripts/import-reference.mjs` turns ChatGPT's folder into `public/reference/` (WebP files and a manifest; pictures embedded in the prototype's HTML are found too). When the manifest exists, the light menu gets a **Background** choice, saved per browser, and `app/scene/plate.ts` draws the reference picture behind the same scene interface: the meadow below the measured horizon sways in a wind that crosses left to right, the picture is graded for each light (or the light's own picture is used when the import found one), stars appear over the sky at night, the pointer moves it a little and the homepage scroll walks into it. Rehearsed with a stand-in folder (an HTML with an embedded picture, with and without a night picture); the stand-in was not committed. `tests/unit/reference-import.test.ts` covers the picking rules, the horizon and the manifest; `tests/e2e/reference.spec.ts` checks that nothing changes until pictures are imported.
