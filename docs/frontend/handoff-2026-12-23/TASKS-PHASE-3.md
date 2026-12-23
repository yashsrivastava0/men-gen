# Task sheets of phase 3

Written by the lead on 2026-12-23 for one helper each. They say what the part has to do, its limits and which files it owns; the
form is the helper's. State at the pause: **E not started, F not started, G begun** (what exists of G: [HANDOFF.md](HANDOFF.md),
section 5). Ports are for work side by side; alone, use the defaults. `tools/` is the folder beside this file.

## E. The homepage below its first screen, and the example pages

```text
TASK E: the homepage below its first screen, and the example pages
Folder ../wt-ws-home, branch feat/web-studio-home, dev port 5184, browser test port 5204, phase 3.

GOAL. Someone who scrolls understands in one minute what happens after "Build my app", trusts it, and starts. The first screen (Hero, meadow,
phone, prompt box, sign-in) is approved by the owner and does not change. Everything under it today is the generic part of the site (an empty
phone, four icon cards, example cards, a company block) and is replaced. Read WEBSITE-V5.md, all of it, above all 5, 6, 7, 9, 10, 11, 12.

WHAT IT SHOWS (order fixed, form is yours)
1. The same phone goes on. While you scroll, the phone of the first screen passes through the real steps: one question being answered, the
   Brief with a line being corrected, the map with the phone shrinking into one tile, the code with the sketch turning into the screen. Use the
   real workspace components with the state of a recording (session/replay.ts lookTransport, demo/recordings), never pictures or copies of them.
   One idea and one short sentence per step. Reading order and content also work without scrolling effects, by keyboard and with reduced motion.
   Say our real difference: you see and approve every screen before any code is written.
2. Three real examples, small, medium and large (yoga studio, produce market, freight company), each with its own look, its numbers from the
   recording (questions, screens, sources) and its origin note; opening one goes to /examples/<slug>. Not three equal cards in a row.
3. For companies: the freight plan with its 65 screens as the real map, areas, roles, sources next to decisions, and the record of approvals.
   Only what exists. Teams, company sign-in and audit export do not exist: do not show or promise them. No invented customers, logos, numbers, quotes.
4. The end: evening falls over the meadow near the bottom unless the visitor chose a light (state/ui.ts), and one way to start.
5. /examples/:slug/:step? : someone who came by a link knows what this is, whose words it is (origin), how to move through the steps and how to
   start their own. The page itself is the finished workspace; you own only what is around it (routes/example.tsx, components/examples/).

LIMITS. The homepage loads at most 200 KB of scripts (gzip); it was 257 KB at the start. Find out what is in it first (tools/weigh.mjs), split
session/projects.ts from the director so that the homepage loads the playing only when someone types, and load everything below the first
screen when it comes near. The text of the lower sections stays in the pre-rendered HTML. No layout shift. 55 frames a second while scrolling on
this laptop (tools/pulse.mjs). No scroll hijacking, no pinned section longer than its content deserves, no floating tilted cards, no gradient
text, no section titles in capitals. One coral button per screenful.

YOU OWN: routes/home.tsx, routes/example.tsx, components/home/** except Hero.tsx, DinnerScreen.tsx, sketch.ts and Continue.tsx,
components/examples/** (new), components/nav/TopNav.tsx, demo/index.ts, demo/types.ts, demo/scenarios/** (remove them and their tests
demo-pick, demo-scenarios, home-showcase when nothing uses them), tests/e2e/home.spec.ts and new files for your part.
Another agent builds components/home/Continue.tsx ("Continue: ...") and places it in the Hero.
```

## F. Arriving, leaving, coming back; projects, settings, every situation

```text
TASK F: arriving, leaving, coming back; projects, settings and every situation
Folder ../wt-ws-journeys, branch feat/web-studio-journeys, dev port 5185, browser test port 5205, phase 3.

GOAL. Whatever happens, the person knows where they are, what waits for them, that nothing is lost, and what to do next. Read WEBSITE-V5.md, all of
it, above all 7, 10 and 13, and docs/architecture-v3/06-preview-and-gate-experience.md.

WHAT IT COVERS
1. /app. Grouped: waiting for you, working now, done. The most useful thing first: what does each project need from me. Good with 0, 1, 4 and
   60 projects (search and filter only when there are many), small, medium and large ones look different at a glance. The examples of a first visit
   are clearly examples and easy to put away. Renaming, deleting with a way back, keyboard.
2. The homepage's line for someone signed in: "Continue: Riverside Clinic. Your Brief is waiting for you." Build components/home/Continue.tsx and place
   it in Hero.tsx with the smallest change; the first screen is approved by the owner and must look the same for everyone else. It must not add
   the director or the recordings to the homepage's scripts (another agent works on that weight): read the saved summary only.
3. /app/settings. Light, motion, notifications, and what this browser keeps (see it, save it as a file, delete it, with a clear warning).
4. Situations, each designed, built and tested: first visit; signed-out draft; sign-in over while working (nothing typed is lost, back to the same place);
   refresh in the middle; two tabs of one project; a project deleted in another tab; offline and back; the connection lost while something runs;
   an agent that failed (try again without losing answers); the spending limit reached; approving a version that is no longer the current one;
   leaving during a long run and "Since you left"; storage full or blocked; an unknown project, step or page; a broken page (error boundary).
   Start with a table of what the base already does for each (much exists: session/, components/studio/, ViewTransition moves), then fill the gaps.
5. "Tell me when it's done": a notification only after someone asks for it, with the browser's own permission question only then; the tab's title shows when
   it is their turn. No sounds.
A development page (routes/dev/situations.tsx) opens every situation by address, so it can be looked at and tested. Failures come from a transport for
tests, never from a hidden button or a timer in the real site.

YOU OWN: routes/{projects,settings,app-layout,new-project,not-found}.tsx, components/projects/**, components/situations/** (new),
components/home/Continue.tsx (new), components/nav/{AccountMenu,AppTopBar}.tsx, lib/notify.ts (new), session/{since,status}.ts, the error boundary in
root.tsx, tests/e2e/screens.spec.ts and new files for your part. session/projects.ts is shared with two other agents: smallest changes, additive.
```

## G. The connection to our real agents

```text
TASK G: the connection to our real agents (Compass, Spec, Research)
Folder ../wt-ws-live, branch feat/web-studio-live, dev port 5186, browser test port 5206, phase 3.

GOAL. On this computer someone types their own idea and is interviewed by the real Compass, approves its Brief, and goes on to the real Spec's plan and
its approval, on the same screens as the examples. Read first: WEBSITE-V5.md 3 and 7; docs/adr/0019 and 0020; docs/frontend/research-2026-12-23/
integration.md, compass-agent.md, research-spec-verify-agents.md (they name every address, event and trap, and how to start the agents on Windows
without a database or a key); then the agents' own code, read only.

WHAT TO BUILD
1. session/live/: one Transport (session/types.ts) made of small adapters, one per agent, that turn what the agent says into StudioEvents. Pure
   mapping functions with unit tests on saved answers of the agents in mock mode; the connection separate from the mapping. No screen knows whether it
   is live. If the agent does not tell something, the page does not invent it: no made-up progress; for Compass the time passed and the usual time.
2. Live events over SSE with fetch and eventsource-parser: resume from the last event, wait longer after each failure, notice a silent connection,
   stop when the page is hidden for long and catch up afterwards, never deliver an event twice.
3. The proxy for the dev server (scripts/agents-proxy.ts, used in vite.config.ts): a list of allowed methods and paths, everything else 404. It adds the
   agents' identity header itself; no token, key or agent port ever reaches the browser. Research GET /api/session returns its token and is never passed
   on. It listens on 127.0.0.1 only, refuses other origins, and passes no cookies on. Say in docs/api what a real server has to do in its place.
4. Rules of the agents that must hold: a blank answer means skip and the page says so before sending; the size goes first; a repeated request uses the
   same event_id; "decide the rest" is decide_rest; hard_cap is never read or shown; approvals carry version and hash; an approval of an old version is
   refused by the agent and the page shows it (that path is part of the test); the browser never decides that something is approved or finished.
5. When it is used: an own idea while Compass answers is a live project; otherwise the closest example plays and says so, as today. No extra switch,
   setting or variable for this, and none about live models: LLM_MODE belongs to the agents alone (CLAUDE.md rule 13).
6. Research only runs live with keys: connect it against its own offline test server and saved runs; without it the project says plainly that research is
   skipped and goes on to Spec if Spec accepts that; say in your report what Spec needs and what is missing between the agents (docs, not code there).
7. A run through everything with the real agents in mock mode in a headless browser: scripts/live-walk.mjs, pictures of every step, and what the mock's
   placeholder words look like on our screens.

YOU MAY start Compass (port 8110) and Spec (port 8130) yourself, always with LLM_MODE='mock' set in the command, from your own folder. For Python use
your own folder's environment: uv sync --all-packages --offline; if that lacks something, stop and report it, do not download. scripts/dev_db.py can touch
Docker: do not run it. Never port 5432. Never read or print .env. Stop what you started. Never change anything in agents/, packages/ or apps/ outside
apps/web/app: write it under Requests.

YOU OWN: session/live/** (new), vite.config.ts, scripts/agents-proxy.ts, scripts/live-walk.mjs, tests/unit/live-*.test.ts, tests/e2e/live.spec.ts (against a
small stand-in server in tests/, never real agents), docs/api/website-connection.md, and the one place in session/open.ts and session/projects.ts that
chooses the transport (shared with others: smallest change).
```
