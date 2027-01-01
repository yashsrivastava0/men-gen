# Claude Frontend: handoff for the next chat

**For a fresh checkout** use the [tracked design assets](design-assets/README.md) for ChatGPT's design (the V4 starting files are in git history, last in commit `a10cbafb`). **Since 2026-12-23 ChatGPT's design is one version there, Living Meadow; V1 and V2 were removed (D-240).** This page is the record of an earlier chat: the local paths below describe the original Windows layout, and version 4 is now built in `apps/web/app/`.

Written 2026-12-23 at the end of the design chat. Read this page first, then [ADR 0019](../adr/0019-customer-website-frontend-stack.md) (the technology choice and its reasons). `CLAUDE.md` and `docs/implementation/GLOBAL_RULES.md` still apply.

## 1. The task

Build **version 4** of the Mobigen homepage: Claude's own version, based on ChatGPT's meadow design, improved, and rebuilt in our technology stack.

The owner's last instruction (dictated; "text tag" means tech stack): leave ChatGPT's version alone because ChatGPT is still working there; make a new folder named Claude Frontend; copy both versions into it; create a fourth version of your own inside it; then improve that one and match it to the tech stack, using the images we already have. ChatGPT's code is a reference to be changed to suit this project.

| Done | Not done |
| --- | --- |
| ChatGPT's design read; screenshots taken at several window sizes | Version 4 itself: no page, no code |
| Stack chosen and recorded (ADR 0019, D-204) | Node.js and packages are not installed |
| `Claude Frontend` folder made; all 42 files match the originals by SHA-256 | The 24-second video was not watched and the demo was not clicked through to the end |
| Starting pictures and font placed in `04 Claude/starting-assets/` | Nothing pushed to GitHub |

## 2. Where everything is

All under `data/design-references/`. **`data/` is not in git**, so these files exist only on this laptop.

| Path | What it is | May I change it? |
| --- | --- | --- |
| `frontend-gpt-generated/` | ChatGPT's workspace | **No, never** |
| `Claude Frontend/01 Original/`, `Claude Frontend/02 Meadow Breeze/` | exact copies of ChatGPT's versions 1 and 2, for comparison | No, keep as received |
| `Claude Frontend/README-from-GPT.md` | ChatGPT's own handoff: colours, sizes, copy, interaction model, motion details | No |
| `Claude Frontend/04 Claude/` | **our version; all work goes here** | Yes |
| `2026-12-22/` | the owner's earlier references A1 to A5 and B1 to B6 (described in `docs/README.md`) | No |

There is no `03` on purpose: ChatGPT's notes reserve "03 Working" for its own next version, at `C:\Users\Abhijeet\Desktop\Mobigen\`. That Desktop folder is also ChatGPT's; do not touch it.

To see the design, open `Claude Frontend/02 Meadow Breeze/Mobigen-Breeze.html` in Chrome.

ADR 0019 names `apps/web/app/` as the website's home in the repository. The owner's newer instruction puts version 4 in `Claude Frontend/04 Claude/` first. Moving it into `apps/web/app/` is a later step that needs the owner's yes.

## 3. Start here in the new chat

1. **Node.js.** It is not on this machine's PATH. The last chat asked to install it and start "background first, in a new branch". The owner answered with the folder instruction and "go ahead", without mentioning Node. Confirm the installation in one short question.
2. **Give version 4 a safety net.** Because `data/` is ignored by git, nothing in `04 Claude/` can be undone. A local git repository inside that folder is the simplest fix (proposal).
3. Set up the ADR 0019 stack there and build the background first, because it is the riskiest part. Measure it on this laptop before adding the interface.
4. Then the homepage layout at all sizes, then the move into the workspace, then the simulated flow. Show the owner after each step.

## 4. What the owner wants

**Product.** A person describes a mobile app in plain words. The AI asks a few questions, writes a plan, and builds only after approval. The first screen must say "AI mobile app builder" within seconds, to ordinary people and to companies.

**Flow.** Homepage, type in the box, sign in if needed, then the workspace. If already signed in, go straight in. Keep the typed words through sign-in.

**Taste, confirmed over many rounds:**

- Likes: bright skies, clouds, night skies, meadows, flowers, water, real wind and physics, liquid glass, a background that follows the time of day, interactive details, a scroll journey, an Apple-like font, a matching palette. "Dark contrast but sky." Realistic or anime are both fine.
- Wants: premium, advanced, a "wow" first impression, very smooth, easy to use, 2026-level.
- Dislikes: generic or "AI slop" looks, purple gradients, glowing orbs, robots, floating cards, motion everywhere or irritating motion, a literal copy of a reference (a Mount Fuji version was rejected as travel-like; a Windows XP feel is fine, the XP picture is not).
- "Bright Day After Rain" is rejected. Do not use it.
- Liked the current meadow and calls it "nearly perfect", but the layout "is broken" and the background can be "much better".
- Did not like petals seeming to come out of the phone. Petals start in the meadow; app parts appear inside the screen.
- Deferred: chat on the left and preview on the right. Keep the phone left and the panel right until told otherwise.

**Other images the owner liked,** for mood only:

- `C:\Users\Abhijeet\.codex\visualizations\2026\12\22\01a29d3d-622e-7ec3-bfc7-00d54852a4c9\Mobigen-02-Type-It-Tap-It.png` (typing box linked to the phone)
- `data/design-concepts/mobigen-hero/01-nightfall.png` (midnight sky, golden clouds; its weakness is flat cards and heaviness). A good guide for the night state.
- `C:\Users\Abhijeet\Downloads\anime-rainbow-landscape.jpg`. Do not ship pictures that belong to others.

**How to work with the owner.** Not a designer and new to front-end work; often dictates, so read for intent. Use plain words and short answers. Decide technical matters yourself and explain briefly. Show results as pictures or a page to open. Too many options led to average results before: offer one strong version and refine one thing at a time.

## 5. The design to keep

Exact sizes and colours are in `README-from-GPT.md`, section 3. In short: a slim glass menu; small "AI mobile app builder"; one-line headline "Type it. Tap it."; one unbranded phone in the centre; a wide, low glass typing box over the phone's base; "You approve the plan before anything is built." below it. On the homepage only "Build my app" is coral. The example is "Let guests order dinner and pay from their table", with Table 12, 2 dishes and Pay bill on the phone. The original folded white logo is inline SVG in `02 Meadow Breeze/Source/work/shell.html` (`#logo`).

When the person starts typing, the same phone glides left and grows while the box moves right. This is the best idea in the prototype; keep it.

## 6. What is wrong with ChatGPT's version

Seen in the code and in screenshots at 1366 x 650, 1920 x 950, 820 x 1180 and 500 x 900:

- **Layout.** One 1600 x 900 stage is scaled to the window (`resize()` in `motion.js`). Wide windows look right. On tall or narrow ones everything shrinks to a tiny strip and the flowers are cropped away. A `small` class is set, but no style uses it. The owner may mean something else by "broken": ask if unsure.
- **Background.** One 1672 x 941 picture is cut up in the browser with hand-typed outlines and colour tests for each flower. It is soft on sharp screens, tied to that one picture, always the same daylight, and does not react to the pointer. The bee is drawn by code and looks pasted on.
- **Weight.** The HTML file is 6.4 MB. Two PNG files of about 2.3 to 2.4 MB each are embedded, one of them for a small food photo.
- **Glass.** CSS blur and highlights only; nothing really bends.
- **Demo logic.** Keyword matching, restaurant only, a timed build, no sign-in, no AI. Treat it as throwaway.

## 7. Proposals for version 4

These are Claude's ideas. The owner has heard the background ones in short form and said to improve the design; none is a fixed requirement.

- **Layers instead of cut-outs.** Separate, larger pictures for sky, clouds, far grass, middle flowers and near blurred flowers, with real transparency. We have only the flat `meadow.png`, so either separate it carefully or ask the owner to generate matching layers in ChatGPT from a prompt you write (this was the working pattern for all images so far).
- **One wind.** A Three.js WebGL 2 scene behind the HTML. A gust crosses left to right, bends each layer from its roots, moves clouds slowly, and reacts gently to the pointer. A few petals, no more.
- **Light that follows the day:** morning, day, golden hour, night, from the visitor's clock. Check text contrast in every state.
- **Real glass:** the shader bends its own picture under the menu and the box, so it does not rely on a Chromium-only CSS trick. Where the box overlaps the HTML phone, plain blur is still needed. Untested.
- **Real layouts** for desktop, laptop, tablet and phone. On a phone: normal-size text, the box within thumb reach, and a switch between conversation and preview.
- **Speed and comfort.** A still image first, animation after. Pause when the tab is hidden. Limit the resolution. Honour reduced motion with a still scene. This laptop has Intel Iris Xe graphics and 7.7 GB of memory (0.9 GB free when measured), so it is a fair worst case.
- Replace the bee with a properly made one, or leave it out.

## 8. The stack

ADR 0019 has versions, rules and rejected options. In short: TypeScript, React 19, Vite, React Router (static output, no JavaScript server), Tailwind, Base UI through shadcn/ui, Motion, Three.js, TanStack Query, `EventSource`, Zustand, Inter, Lucide, Biome, Vitest, Playwright, Node.js 24 LTS and pnpm.

- TypeScript stays at 6.0.x until the API type generator supports 7.
- Do not use GSAP (licence risk for an app builder).
- `inter.woff2` in `starting-assets/` is a small 47 KB file from the prototype. Prefer the full self-hosted Inter variable package.
- Keep `node_modules` and build output out of git. No live AI calls are needed for the homepage.

## 9. Connecting to the real product (later, only when asked)

Version 4 starts as a front-end demo with example data; label it as an example. When it is connected:

- The Python services own all logic. Contracts: `docs/api/compass.md`, `docs/api/research-agent.md`, `docs/api/spec-agent.md`, `docs/specs/events-and-api.md`, `docs/api/openapi.json`.
- There are **two approvals**, not one: the Brief, then the Plan, each by version and hash. Show progress only from server events.
- The engine currently ends with an approved specification. It does not generate an app, so never say "Your app is ready" for a real project yet.
- Undecided: the sign-in provider, whether the site talks to the Context API or to the separate agents, and hosting. Today's API sign-in is a developer token and is not for customers.
- `apps/web/console/` is the existing test console. Leave it alone.

## 10. State of the repository

Branch `main`, ahead of `origin/main`: eight earlier commits, the ADR 0019 commit (`4c42df4`) and the commit with this page. Nothing was pushed; pushing to `main` needs the owner's word. Version 4 is a medium or major task, so follow "Commit checkpoints" in `CLAUDE.md` for anything that touches the repository.

## 11. First message for the new chat

> Read `docs/frontend/CLAUDE-FRONTEND-HANDOFF.md` and continue. Build version 4 in `data/design-references/Claude Frontend/04 Claude/`. Do not touch ChatGPT's folder or the 01 and 02 copies. Start with the background and show me the result.
