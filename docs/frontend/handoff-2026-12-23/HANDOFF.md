# Handoff: Mobigen website, version 5

> **Done on 2026-12-23, late evening:** the work this file hands over is finished for this round. The state is in `docs/implementation/CURRENT_STATE.md` (first banner), what is open in `docs/implementation/PROGRESS.md`, "Website version 5". This file stays as the record of the hand-over.

Written 2026-12-23, evening, on the Windows laptop, for the Claude session that goes on with this task on the owner's MacBook.
The owner asked for a pause here and a move to the other computer. Nothing is running any more, all code is on one branch, and
this folder holds everything that existed only on the laptop.

> **Later the same evening:** `feat/web-studio` was merged into `feat/combined-work` and deleted (D-256). Work goes on there, in the main folder, without
> another branch (D-257). Where this page says `feat/web-studio` or asks for a `git worktree`, read `feat/combined-work` and use the folder as it is.

**In one minute**

- Task: make the Mobigen website (`apps/web/app`) premium and complete, from the typed idea through the four agents to the code
  being written, and connect it to our real agents. The owner approved a written plan: [APPROVED-PLAN.md](APPROVED-PLAN.md).
- Branch with everything: **`feat/web-studio`** (pushed; tag `web-studio/pause-20261223`). Not merged into `main`: that needs
  the owner's yes.
- Done: safety, base, and all five steps of a project (Questions, Brief, Research, Plan, Build). Begun: the connection to the
  agents. Not started: the lower homepage, projects/settings/situations, the reviews, the finish. Roughly 65 %.
- Start with section 3 (set up), then section 6 (what to do next, in order).

## 1. What the owner wants

The owner is not a designer and is new to front-end work, often dictates, and wants short answers in plain words, with pictures.
They gave full authority: "You have complete authority because I have no idea about it. You will be the sole decider over here."
Several Opus helpers in parallel are explicitly allowed for this task.

What was asked, in short:

- The existing site "is looking okay" but basic. Make it premium, smooth and advanced; never vague, generic or "AI slop".
- A complete, working front end that can go live, for a normal user, a medium business and a big enterprise (apps with 100 and
  more screens).
- The journey of other builders: the idea goes in, the input moves to the left, the right side is the preview. The first four
  agents gather and enrich context, ask questions and show their output; length of a question, options and level had to be
  researched. After them real coding starts: a Monaco-like view that shows which file is being written, with a designed
  transition between agents and engines. Streaming everywhere later.
- Routing for new and existing users, coming, leaving and returning. A home to first screen transition that is not generic.
  Mobile and web. Compare 3D, shaders and physics, and use them only where they help.

Taste: bright skies, meadows, real wind, liquid glass, day and night, details that react, an Apple-like typeface. Dislikes: purple
gradients, orbs, robots, floating tilted cards, sparkle icons, motion everywhere, invented customers or numbers.

The first screen of the homepage (the Living Meadow with the phone and the prompt box) and the sign-in dialog are approved. They
do not change.

## 2. Where everything is

| What | Where |
| --- | --- |
| All code of this task | branch `feat/web-studio`, folder `apps/web/app/` |
| Safe point before the task | tag `pre/web-studio-20261223-1304` |
| Finished phases | tags `web-studio/safety-p0`, `web-studio/base-p1` |
| This pause | tag `web-studio/pause-20261223` |
| The design, step by step (read it completely) | [../WEBSITE-V5.md](../WEBSITE-V5.md) |
| The approved plan, word for word | [APPROVED-PLAN.md](APPROVED-PLAN.md) |
| Task sheets of the three parts of phase 3 | [TASKS-PHASE-3.md](TASKS-PHASE-3.md) |
| Rules for helpers | [HELPER-RULES.md](HELPER-RULES.md) |
| A prompt to start the next session with | [NEXT-SESSION-PROMPT.md](NEXT-SESSION-PROMPT.md) |
| All research (builders, agents, motion, UX): read it, do not repeat it | [../research-2026-12-23/README.md](../research-2026-12-23/README.md) |
| Every address between the site and our agents | [../../api/website-connection.md](../../api/website-connection.md) |
| Events a coding engine will have to send (proposed) | [../../api/build-events.md](../../api/build-events.md) |
| Decisions | ADR 0019, ADR 0020, D-250 to D-255 in `docs/implementation/DECISIONS.md` |
| Measuring tools and saved agent answers | `tools/` and `agent-answers/` beside this file |

`feat/web-studio` contains all of `feat/combined-work` (the site before this task, kept as the way back). It does **not** contain
`feat/frontend-engine-inputs`, the branch of another session with documents for the coding engine (11 commits), nor the two newest
commits of `main` (removal of `.claude` settings). Leave the other sessions' branches alone; expect conflicts in `DECISIONS.md`,
`PROGRESS.md` and `CURRENT_STATE.md` when they meet.

The helpers' branches (`feat/web-studio-questions`, `-plan`, `-brief`, `-live`, `-examples`, `-recordings`, `-journeys`) exist only
on the Windows laptop. Every commit of them is in `feat/web-studio`; nothing has to be fetched from there.

## 3. Set up on the MacBook

The repository's rule: the main folder keeps its branch, this work has its own folder beside it.

```bash
cd <the repository>            # the folder men-gen
git fetch --all --tags
git worktree add ../wt-web-studio feat/web-studio
cd ../wt-web-studio/apps/web/app
node --version                 # has to be 24 or newer
pnpm install --frozen-lockfile # pnpm 12.30.1, named in package.json
pnpm dev                       # http://127.0.0.1:5180
```

- Use `127.0.0.1`, not `localhost`.
- Open `/dev/states` first: it lists every example at every step, and `/dev/plan/ready`, `/dev/questions`, `/dev/code`,
  `/dev/drawings` show the rest. They exist only in `pnpm dev`.
- Browser tests use Playwright's own Chromium on a Mac (`pnpm exec playwright install chromium` once; never the installed Google Chrome, which the owner uses) and need a finished build: `pnpm build && pnpm e2e`. One file:
  `pnpm exec playwright test tests/e2e/plan.spec.ts`. `E2E_WORKERS=4` makes them faster, `E2E_PORT` moves them.
- Pictures: `pnpm shoot --out <folder outside the repository> --signed-in --light both --sizes 1528x732,390x844 "plan=/dev/states?example=freight-fleet&at=plan"`.
  The top of `scripts/look.mjs` explains every option.
- Python parts (docs check, recordings, the agents): `uv sync --all-packages` once in the new folder, then
  `uv run --no-sync python scripts/docs_check.py`.
- Everything about PowerShell, `web-env.ps1`, `build.ps1` and `turn.ps1` in older notes is only for the Windows laptop.
- Not tried on a Mac yet: this branch as a whole. Version 4 was built there, version 5 only on Windows with Edge. Look at the first
  screen, the turning phone and the water reveal once in Chrome and in Safari.

## 4. What is done

| Phase | State |
| --- | --- |
| 0 Safety | done |
| 1 Base: paper, motion, resting meadow, step addresses, event log and replay, the frame with the phone that stays | done |
| 2 The five steps | built, merged; the open points are in section 5 |
| 3 Around it: E homepage, F journeys and situations, G connection to the agents | G begun, E and F not started |
| 4 Review by three reviewers, then fixes | not started |
| 5 Finish: all tests, pictures, documents, report | not started |

**What a person can do today.** Type an idea on the homepage, sign in (example sign-in), choose the size, answer one question at a
time while the phone and "Your app so far" change, check and correct the Brief, approve it, watch the research board, take or leave its
suggestions, read the plan as a map of every screen, approve it, watch the code being written with the sketch turning into the real
screen, approve the look, see the phone turn around to data and API, and read the tests. All of it from recorded examples; the page says
so. Four examples: yoga studio (small), produce market (medium), freight company (large), restaurant (the only one with a build).

**How it works, for whoever changes it**

- One event log per project (ADR 0020). `session/types.ts` has the events, `reducer.ts` turns them into `ProjectState`, and every screen
  only reads that state. A `Transport` delivers the events: the example player (`replay.ts` with `director.ts`), a finished example to look
  at, or later a live agent. No screen knows which.
- `director.ts` works out the same log again from the idea and the person's timed commands. That is why an example project saves so
  little (localStorage `mobigen-studio`; the interface's own state is `mobigen-ui`).
- `components/studio/` is the frame: top bar with the steps, left column (conversation, docks, text box), and the sheet. The phone
  (`studio/phone.tsx`) is mounted once per project and never leaves; a step gives it a place with `PhoneSlot`.
- Each step has its folder: `components/{questions,brief,research,plan,build}`; the code view is `components/code` (CodeMirror 6).
- `components/ui`, `styles/paper.css`, `lib/motion.ts` and the `t-*` text styles are the kit. No colours or timings of one's own.
- All words about progress are in `session/wording.ts`.
- Recordings are in `demo/recordings/*`, produced by `scripts/recordings/*.py` from our agents' saved runs, so change both together.
  The example app's code is in `demo/builds/table-ordering`.

## 5. Where exactly the work stopped

**Checks on the combined branch** (Windows, Edge): 436 unit tests pass, lint and types are clean, the site builds, the docs check is clean. All 115
browser tests ran after the merge; the failures were followed up one by one and the ones concerned ran again alone (32 of 33). As it
stands **one browser test fails for a real reason**: `plan.spec.ts`, "a journey is walked, and the finder leads to an area" (below). There is no
single run yet in which all 115 passed on the last commit. Three more failed only while two test runs shared the busy laptop and passed
alone: the lost message (below), `brief.spec.ts` "what we assumed is judged one by one", and the contrast check of `research.spec.ts` at night
(a line caught while it was fading in). Watch them on the Mac.


**Questions** (`components/questions`): finished apart from one thing. A message typed while a page is still opening, with Enter in the
same moment as the last letter, can get lost when the computer is busy. `lib/typed.ts` (new) stops React from putting an older text back
into the field; with a tiny pause before Enter the message always arrived. The case is held by `tests/e2e/questions.spec.ts`, "a message
sent while the page is still opening is not lost", which failed twice under load and passed twice on a quiet laptop. The cause is not found: `submit` in
`ChatBox.tsx` already reads the newest text from the store, so look at what happens to the `say` command while the project is still being
opened (`session/open.ts`, `session/projects.ts`, `session/replay.ts`).

**Plan** (`components/plan`): everything of WEBSITE-V5 8.4 is built, also for phones and tablets. The browser tests were a first draft and ran
for the first time after the merge. Still to do:

- For some screens the small drawing shows another title than the screen's name (freight: `trip`, `status`, `track`, `assign`, `invoices`;
  clinic: `times`, `confirm`). The link now carries the name as text, so the accessibility check passes; the two titles should still agree.
- On a phone the finder brings an area into view when it is opened directly (looked at), but not after a journey was walked in the same
  visit (the test "a journey is walked, and the finder leads to an area"). The scroll is in `plan/narrow/NarrowPlan.tsx`, line 38.
- A last look at the map with the plan of 120 screens (`/dev/plan/ready`) and with the smallest example, in both lights.

**Merge.** Questions and Plan met in `components/studio/Conversation.tsx`. I kept the new conversation and carried over the Plan's rule that the
words about waiting go when the plan is there; `questions/follow.ts` lets go when such a card disappears. I have read that code but not
watched that moment on the screen: open `/dev/states?example=yoga-studio&at=research`, press "Write my plan" and see that the left column
does not jump.

**Not reviewed yet.** Brief, Research and Build were read, looked at in all sizes and corrected by me. Questions and Plan come from helpers
that were stopped before their final report: I scanned them for network calls, keys and unsafe code (none), but have not judged their
design in all sizes and both lights. Do that before phase 4.

**The connection to the agents** (task G). In the branch, tested by unit tests, **not used by the site yet**:

- `session/live/stream.ts`: follows an agent over SSE (goes on after the last event, waits longer after each failure, notices silence,
  rests when the page is hidden); `session/live/http.ts`: one request with a clear answer in plain words; 
  `tests/unit/live-stream.test.ts`.
- `docs/api/website-connection.md`: every address, event, error and rule, checked against Compass and Spec running in mock mode.
- `scripts/agents-proxy.ts`: the dev server's way to the agents. **A first draft that has never run**: not in `vite.config.ts`, no
  tests. I read it: a closed list of methods and paths, own origin only, no cookies, the approved Brief goes from Compass to Spec inside
  the proxy. Test it hard before it is used (foreign origin and host, encoded paths, too large bodies, Research's token address).

Missing in G: the mapping from the agents' answers to our events, the one place that chooses live or example (`session/open.ts`), the walk
through everything with the real agents, and its browser tests.

**The journeys part** (task F) was given to a helper two minutes before the pause. It had written nothing.

## 6. What to do next, in this order

1. **Close phase 2.** Fix the lost message and the finder on a phone, look at Questions and Plan in all sizes and both lights
   (section 9), all browser tests green, tick `PROGRESS.md`, tag `web-studio/workspace-p2`, push.
2. **Phase 3**, three helpers side by side, each in its own folder and branch from `feat/web-studio`. The task sheets are ready:
   [TASKS-PHASE-3.md](TASKS-PHASE-3.md), with [HELPER-RULES.md](HELPER-RULES.md) for all of them.
   - **E, homepage**: the same phone passes through the real steps while you scroll, three real examples, the company section, the evening
     at the end, the example pages; at most 200 KB of scripts. It also removes what is left of the old demo: `demo/{types,index}.ts`,
     `demo/scenarios/`, `components/home/{HowItWorks,Examples,Companies,FinalCta,showcase}` and the tests `demo-pick`, `demo-scenarios`,
     `home-showcase`.
   - **F, journeys**: projects, settings, "Continue" on the homepage, and every situation (signed out, offline, two tabs, failed agent, old version
     approved, storage full, and so on).
   - **G, connection**: goes on from section 5.
   Review and merge them one by one with `--no-ff`; read G's proxy with special care. `session/projects.ts` is touched by all three.
3. **Phase 4.** Three reviewers with fresh eyes (design against WEBSITE-V5 and its checklist; keyboard, screen reader and phone; speed), then fixes.
4. **Phase 5.** All tests, pictures of every screen, the whole way with the real agents in mock mode, page moves in Safari, documents
   (`CURRENT_STATE.md`, `PROGRESS.md`, `README`), and a short report for the owner with pictures and the commands to go back.

If time is short, the order of value for the owner is: 1, E, F, G, 4, 5.

## 7. Our real agents on your own computer

Practice mode only. It costs nothing and needs no key and no database. Set `LLM_MODE` in the command every time: the settings also read
`.env`, and a live value there would spend money.

```bash
LLM_MODE=mock COMPASS_STRUCTURE=on uv run --no-sync python -m mde_compass --memory --port 8110
LLM_MODE=mock uv run --no-sync python -m mde_spec_agent serve --port 8130
```

- `tools/probe-compass.mjs <folder> "<idea>" budget_quick` walks through the real Compass and saves every answer;
  `tools/probe-spec.mjs <export.json> <folder>` does the same with Spec.
- `agent-answers/` has such answers already, for unit tests of the mapping: a small bakery app through Compass
  (`compass-small-bakery`), a busy turn and "decide the rest" (`compass-busy-and-decide-rest`), a small and a large Spec run
  (`spec-run-1`, `spec-run-3`) with a refused old approval (`g2-stale.json`) and "first version or later" (`g15.json`).
- Learned the hard way: a Brief whose features are all "nice to have" makes Spec stop with `missing_need`, although Compass approved it.
  Approving version 9 in Compass gives an approved version 10. Compass says nothing until a turn has ended.
- Research runs only live, with keys. Do not start it live. Connect it against its offline test app
  (`agents/research/tests/e2e/fake_app.py --port 8140 --slow`) and saved runs.
- `scripts/dev_db.py` starts a Docker container when Docker answers. Do not run it for this task.

## 8. Lessons that cost time

- No `container-type`, `@container` or `cqh` around anything text streams into: it cost 50 frames a second. Use a ResizeObserver.
- Only the component that shows streaming text subscribes to it; its neighbours are memoised.
- `view-transition-name`, `overflow: hidden`, opacity under 1, filters and clip-path flatten the 3D phone.
- Never ask a WebGL shader for its status right away: it stops the page.
- React Router's pre-rendering has a fixed limit of 10 s. "Prerender: Request failed for /" means the computer was busy: build again.
- Tests: a phone page shows the leaving and the arriving screen for a moment; use exact names when one is part of another; folded parts are
  `inert` but still found by role. A helper called `after` is taken for a test hook by the lint rules.
- `playwright test studio` also matches the folder name. Give the file's path.
- Helpers can be cut off (network). Let them commit after every piece that works.
- No GSAP, no Three.js, no physics engine, no Monaco: decided and measured (plan section 4, D-254, D-255).

## 9. How to look at the work

Take pictures and look at every one, as a design lead who is hard to please. Sizes: 1528×732 (the owner's window on the laptop), 1440×900,
1920×1080, 1366×650, 820×1180, 390×844; day and night. WEBSITE-V5 section 13 is the checklist. Limits: 200 KB of scripts on the homepage,
350 KB in a project before the code view (gzip), 55 frames a second, WCAG 2.2 AA.

`tools/` (each file's first lines explain it; they find the site by themselves, `APP` and `PW_CHANNEL` change that): `film.mjs` puts the frames
of a move on one sheet, `frames.mjs`, `pulse.mjs`, `gaps.mjs`, `trace.mjs` and `profile.mjs` measure smoothness, `weigh.mjs` weighs each page of the
built site, `walk.mjs` goes from the idea to the finished build, `probe.mjs` asks a page something.

Scripts per page today (gzip, `weigh.mjs`): homepage 260.8 KB (limit 200), projects 399.6, example Brief 378.3 (limit 350), example Build 507.7 with the
code view. All are over their limits, so this is work for E and for the speed review: `Studio` alone is 48 KB, the projects page loads four recordings,
and `AccountMenu` with its popup parts costs about 60 KB.


Notes from my own looking, for the polish round. Check first whether they are still true:

- The stamp of an approval stands both in the conversation and on the paper.
- Joined answers keep their capitals in the middle of a sentence (`session/answers.ts`).
- At 1366×650 a tall dock can hide "Add" until one scrolls.
- On a phone the row of source counts is cut at the edge.
- "What changed" in the Brief knows only versions seen since the page was opened.
- Plan files show codes such as `SCR-006`; say so where they open.
- The pause between plan and build should be measured again on a quiet computer (`gaps.mjs`).
- Missing small drawings: crops, a truck, a list icon that is not a knife and fork.
- "Grocery delivery for my neighbourhood" opens the market example, "Food delivery app with drivers for my restaurant" the restaurant.
- A native speaker should read the Hindi, Marathi and Kannada words. The example's SQL was checked by a parser and never run.
- `docs/frontend/WEBSITE-V4.md` still names the removed `shoot.mjs`.

## 10. Rules that stay in force

`CLAUDE.md` and `docs/implementation/GLOBAL_RULES.md` win. The ones that matter here:

- No live model calls and no spending. Never read, print or commit `.env` or a key. No second switch for live mode.
- Nothing into `main` without the owner's yes. No force push, no `reset --hard`, no moved or deleted tags or branches. Never switch the
  branch of the main folder. Leave `agents/*`, `apps/web/console/` and ChatGPT's folders alone.
- Small commits, `type(scope): summary` (72 characters at most), a body with what, why and tests, the lines `Task: web-studio` and `Phase: n`.
  Tag each finished phase and push after it.
- `.md` files only in `docs/`, `.claude/` and as README, CLAUDE or AGENTS. Update the documents with the behaviour.
- The browser talks only to its own address; no token, key or port of an agent reaches it; Research's `GET /api/session` returns its token
  and is never passed on. Approved and finished come only from the server's events.
- Never fake progress, never invent customers or numbers, never say "Your app is ready". Recorded data says "Example".
- New downloads need the owner's yes, apart from those in plan section 9. Playwright's WebKit is on that list and not installed yet; a font is not.
- Do not ask the owner questions during the work (`CLAUDE.md` rule 12); decide and write it down.

## 11. What only the owner can give, at the end

1. A sign-in provider, a host with a domain, and a small server of ours that keeps each customer's projects and stands where the dev proxy
   stands now (`docs/api/website-connection.md`, "What a real server has to do"). Until then the site can go online as a public demo.
2. Live credits, when real answers are wanted.
3. Five minutes with a real iPhone.
4. On the Windows laptop, helpers stopped three times with "Self-signed certificate detected". Certificate checks were not switched off;
   the owner decides there.

## 12. Going back

```bash
git switch -c recover/website pre/web-studio-20261223-1304   # the site as it was before this task
git revert -m 1 <merge commit>                               # one merged part, for example a492dad (Plan) or bd8a287 (Questions)
```
