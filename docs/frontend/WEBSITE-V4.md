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
| 4 | Sign in | `/sign-in` and a dialog on the homepage | Keeps the typed idea ("Your idea is saved"). Example only: no password, no real account |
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
