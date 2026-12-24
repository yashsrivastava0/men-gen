> Copy of the plan the owner approved on 2026-12-23, word for word. It was written on the Windows laptop. Where it differs from
> [WEBSITE-V5.md](../WEBSITE-V5.md) (decision numbers, names of folders), WEBSITE-V5.md is newer. State of each phase: [HANDOFF.md](HANDOFF.md).

# Plan: a premium Mobigen website, from the first idea to the code being written

## Context

You asked for a website that feels premium, smooth and advanced, not generic. It should fit our real agents, show the coding stage, and work for a normal user, a medium business and a big company. You gave me full authority over the design.

Before planning I read the website and the agents' code, had six research agents report back, walked through the current site in Edge on your laptop, and tested the main ideas there as quick mock-ups with speed measurements.

**What stays:** the homepage's first screen (the Living Meadow), the sign-in dialog, the phone, day and night.

**What is wrong today**

| What I saw | What it does to the user |
| --- | --- |
| When the questions start, the colourful app on the phone turns into a grey outline, then into a different app | The magic breaks at the moment they commit |
| Brief, Research and Plan are white text on see-through glass over flowers | Hard to read; scrolling drops to 44 to 54 frames a second |
| Only one or two answers fit on the screen, and "Send answers" is two scrolls down | The questions feel like a long form |
| Every step looks the same, and the step names appear in three rows | No sense of progress |
| An idea for 40 clinics produced a Brief for "one clinic with 6 doctors" | A company stops trusting it |
| The journey ends at "Back to your projects" | No coding stage at all |
| The website has no connection to any agent | Everything is example data |
| Below the first screen: an empty phone and four icon cards | This is the generic part |

**Result:** one continuous journey, from idea to code, built from our agents' real output, and connected to the real agents on this computer.

**One change to the look you approved:** reading areas become solid light paper (dark at night), like your sign-in dialog. The meadow stays around them, softly out of focus.

**What other builders do, and where we can win.** I read "inmychat.sh" as Emergent (emergent.sh). This comes from eight builders' own pages and guides; none was tested signed in.

- Chat on the left and preview on the right is now standard (Lovable, Replit, Rork, Base44). We keep it, but it does not make us special.
- Since 17 December Lovable also builds real iPhone and Android apps from a sentence. So our promise is different: **you see and approve every screen before any code is written.**
- Rork stops after two rounds of questions. Our interview is longer, so it has to feel quick and always show how much is left.
- I found no builder that says how much time is left, shows what an edited answer changes, has a map for 100 or more screens, puts sources next to decisions, or greets you with "Since you left". We build all five.
- The most common complaints are paying again for failed fixes and losing work. So the Brief and the plan files can be downloaded at any time.
- Looks to avoid, because others use them or design critics call them generic: cream pages with orange buttons, typewriter text in the input box, tilted floating screenshots, glass cards, gradient text. Our paper is a cool white.

## 1. The design idea

1. **One phone, one camera.** The phone from the homepage never disappears, never goes grey and never becomes another app. Moving between steps is a camera move: focus, pull back, go in, turn around.
2. **Paper for reading, meadow for feeling.** Glass is only for small floating controls.
3. **Every answer changes something you can see**, on the phone or in the list "Your app so far".
4. **Your app's own colour runs through your project** (selected answers, map, progress). Coral stays for the one main button.
5. **Only real progress.** Text says what is happening to what ("Reading koalendar.com, pricing"), never "Working magic…". Approval and "done" come only from the server.

## 2. The journey, step by step

| Step | What the person sees |
| --- | --- |
| **Home** | First screen unchanged. Below it, the same phone goes through the four steps while you scroll, using the real workspace screens. Then three real examples (small, medium, large), then a company section with a real 65-screen plan and its approval record. Evening falls near the end, unless the visitor chose a light |
| **App size** | First card, at once: Small (8 to 15 screens, about 7 questions), Medium (20 to 30, about 12), Large (40 or more, about 25). Compass needs this before it reads the idea |
| **Reading the idea** | This really takes 24 to 34 seconds, and once took 64. The page says so, and lets them add a file or link meanwhile. Then "Here is what I understood", every line editable |
| **Questions** | One at a time, at the bottom of the left column, above the chat box. The button is always visible. Details below |
| **Brief** (approval 1) | A clean document. Beside it, "Please check": what we assumed, most important first, with Keep or Change. Any line can be edited in place, and any selected text can get a comment. The approval bar is always visible and says what happens next |
| **Research** | A board, not a log: the topics being checked, facts as they are confirmed with their source, then "What this changes in your app" with Add or Leave out |
| **First version or later** | Only for big apps, when Spec asks: move features between two columns. It warns that a change restarts the plan |
| **Plan** (approval 2) | A map of every screen, grouped by area. Zoom, search, filter by role, follow one journey. A list view gives the same content. While Spec writes, tiles fill in as real batches finish. Beside the map: journeys, who may do what, the look, data in plain words, what research added, differences from the Brief, risks, downloads. Verify's result sits above the approval bar as a short list: passed, or needs your decision (today Verify runs only for large apps) |
| **Build** | Left: progress in plain words. Middle: the code being written, with the file list. Right: the phone. A sketch becomes the real screen when its file is finished. Then the user tries the app (switching role, journey and state) and approves the look (approval 3). The phone turns around to show data and API being written; it can be turned back at any time and stays usable. Then tests |

These steps follow the rules already decided in `docs/architecture-v3/06-preview-and-gate-experience.md`: every item shows where it came from (you said, your file, assumed, researched), every change can be undone, every approval page shows what changed since the last look, long runs have a Stop button, and raw files appear only in the files view and downloads.

The two main layouts, both tried as mock-ups at your laptop's window size:

```
QUESTIONS
+---------------------------------------------------------------------------+
| M  Riverside Clinic       Questions > Brief > Research > Plan > Build     |
+----------------------------+----------------------------------------------+
| What it does   Book visits |                                              |
| Size           Medium      |        +----------+     Your app so far      |
|----------------------------|        |          |     For    Patients,     |
| Who uses it   3 of about 12|        |  phone,  |            Doctors       |
| Who should use the app     |        |  in the  |     Where  40 clinics    |
| for your clinics?          |        |  app's   |     Still open           |
| [x] Patients               |        |  own     |            Sign-in,      |
| [x] Doctors                |        |  colours |            payments      |
| [ ] Receptionists          |        |          |                          |
| Something else  You decide |        +----------+                          |
|                     [Next] |                                              |
| Ask me anything...         |         soft-focus meadow behind             |
+----------------------------+----------------------------------------------+

BUILD
+--------------------+----------------------------------------+-------------+
| Building your      | app              | book-visit.tsx      |             |
| screens  4 of 12   |  book-visit   *  | 1  import { use...  |   phone:    |
|                    |  choose-time  ok | 2  import { Doc...  |   sketch    |
| ok Choose a time   |  confirm         | ...                 |   becomes   |
| *  Book a visit    | components       | 14   <DoctorRow     |   the real  |
|    Confirm         |  doctor-row   ok | 15      key={d.id|  |   screen    |
+--------------------+----------------------------------------+-------------+
```

**Questions in detail** (sized from the 82 questions Compass asked in five real runs: average 86 characters or about 14 words, longest 146; 34 of them are open questions)

- Question at 20 px, slightly smaller when it is long, so it never takes more than three lines. A one-line reason under it, then 3 to 8 answers with a short explanation each.
- "Something else" is a text row inside the list. "You decide" shows what we would choose. "Decide the rest for me" is always there, so nobody feels stuck in an interview.
- Questions about the look show small pictures of the person's own app in each style, not words.
- Keys 1 to 9 pick, Enter goes on. Ranking works by dragging or with up and down buttons. Open questions offer examples to tap.
- A group is sent once, so there is no wait between questions. "Show all questions" gives fast users the whole group.
- Earlier answers shrink to one line each and can be changed until approval.
- "Question 3 of about 12"; the "of about" goes away once we pass the target.
- Our questions are about twice as long as other builders' (about 7 words). The card handles both; I will note it for the Compass work, not change it here.

**What the phone shows, and why it is honest**

- While typing: the closest example sketch, as today. If no example fits, a neutral sketch with the person's own title, not the restaurant.
- During the questions: the same sketch, labelled "Sketch". Their own words replace the sample words as they answer (name, users, features). Undecided parts are lighter, in the app's own colours.
- After the Brief: sketches of their real screens, drawn from the screen list Compass wrote.
- In Build: the real screens.

**While something runs.** The waits are real: about 30 seconds for the first questions, about 3 minutes for the Brief, 5 to 10 minutes for Research, and an estimated 7 to 42 minutes for the Plan. So every wait has:

- one line on what is happening now, naming the thing itself;
- results that appear as they are confirmed (facts, map tiles), never a bare spinner;
- one useful thing to do: check an assumption, add a file, rank what matters;
- the time left when the agent gives it, and "You can close this page".

Compass sends nothing until it has finished a turn, so there the page shows the time passed and the usual time, not invented steps.

## 3. The moves between steps

| From, to | What happens | Time |
| --- | --- | --- |
| Home, questions | The typed words rise and become the first message, the phone glides over showing the same app in the same colours, the meadow goes out of focus, the first card comes up | 0.9 s |
| Question, next question | The answer shrinks into a line; the part of the phone it affects lights up briefly | 0.25 s |
| Questions, Brief | The answer lines move into the document | 0.7 s |
| Approval | The button becomes a stamp with the version, and a gust of wind crosses the meadow | 1.2 s |
| Research, Plan | The camera pulls back: the phone becomes one tile on the map | 0.8 s |
| Plan, Build | The camera goes into the first screen and the code opens beside it | 0.8 s |
| A screen is finished | The first time, the sketch clears like water into the real screen; after that, a plain fade | 0.9 s, 0.3 s |
| Screens, data | The phone turns around in 3D | 0.9 s |

**From one agent to the next**, the chat shows a short hand-over card along with the camera move: what was finished, what starts now, how long it usually takes, and what the person can do meanwhile. People see the job ("Checking 15 topics on the web"), not our internal agent names. The same card carries the change from the frontend engine to the backend engine later.

Moves inside the workspace can be interrupted, and none of them blocks typing. With reduced motion, each is a short fade.

In the example build, the finished menu screen is the dinner screen from the homepage: the first thing people saw is what gets built in front of them.

## 4. 3D, shaders and physics: what I chose

| Idea | Measured on your laptop | Choice |
| --- | --- | --- |
| Real HTML phone, turned with CSS 3D | 60 fps | **Yes** |
| Three.js scene | Not run: adds about 196 KB and text gets no sharper | No |
| Shader: water clearing the sketch into the real screen | 60 fps when prepared in advance; stalls up to 0.1 s if created at that moment | **Once**, in our own small code, prepared early. A plain fade where WebGL is missing |
| Map with 140 real phones | 5 fps | No |
| Map with 140 light drawings | 58 fps | **Yes**; only the open screen is a real phone |
| Blurring the moving meadow live | 55 fps with a visible jump | No |
| Fading to a picture blurred once (9 to 22 KB) | 60 fps | **Yes**, and the moving meadow then stops, which saves battery |
| Code view that keeps every line | 46 fps, half-second freeze | No |
| Code view that draws only visible lines | 60 fps | **Yes** (CodeMirror 6, styled like Monaco) |
| Physics engine | Not run: nothing here collides | No. Springs for dragging, ranking and the phone's tilt; the existing wind for the gust |

Monaco itself is about 1 MB and does not support phones; Replit replaced it with CodeMirror in 2022, partly for those reasons. Monaco can be added later behind an "Edit" button.

## 5. Small, medium and large apps

- **Small:** few questions, a short Brief, a map that fits on one screen, no company controls.
- **Medium:** areas and roles appear, and the map has filters.
- **Large:** areas are accepted one by one, Ctrl+K finds any screen, the map filters by role, "What changed since version 2", and a record of who approved which version and when. Web portals are drawn in a browser window, not a phone (four of the freight example's five apps are web portals).
- Company features that need a server we do not have (teams, company sign-in, audit export) are not shown as if they worked.

## 6. Arriving, leaving and coming back

| Address | For |
| --- | --- |
| `/` | Everyone. A signed-in user also gets one line: "Continue: Riverside Clinic. Your Brief is waiting for you." |
| `/examples/:slug` | A complete real example to look through, no sign-in |
| `/sign-in` | Unchanged; the typed idea is kept |
| `/app` | Projects, grouped: Waiting for you, Working now, Done. Search for people with many |
| `/app/p/:id/:stage` | A project at a step, so links, refresh and Back work |
| `/app/settings` | Light, motion, notifications |

Situations designed and tested: first visit, signed-out draft, sign-in expired, refresh in the middle, two tabs open, offline and back, agent failed (retry without losing answers), spending limit reached, approval of an old version, leaving during a long run ("You can close this page"), and a "Since you left" summary on return. The tab title shows when it is the person's turn. Notifications are asked for only when someone taps "Tell me when it's done".

## 7. Connection to our agents, and streaming

- **Streaming uses SSE (a one-way live feed), not WebSocket.** Compass, Research and Spec already send it, it resumes after a lost connection, and progress only flows one way. Answers and approvals are normal requests. The connection sits behind one small interface, so WebSocket can replace it later without touching the screens.
- **One event log per project.** Every screen is drawn from it. The same log can come from a recorded example or a live agent.
- **Compass:** full interview, Brief and approval 1. **Spec:** "first version or later", the live map, approval 2, and the real plan files in the code view. **Research:** its connection is built and tested against its offline test server; it needs live mode and keys for real runs, so examples show a real recorded run.
- On this computer the dev server passes requests to the agents and adds their sign-in header, so no token reaches the browser. Only listed addresses are passed on.
- The three examples come from our agents' saved runs: `docs/compass/research-inputs/`, `docs/research-agent/outputs/claude-2026-11-13/`, `docs/spec-agent/outputs/mock-2026-11-14/` (its structure is real, its wording is placeholder, so I show names and structure only).
- **Honest labels:** recorded data always shows "Example". If someone types their own idea while no agent is connected, the page says which example it is showing; it does not pretend that example is their app. The coding engines do not exist yet, so the Build step plays an example build, and I write down the list of events those engines must send. A real project ends at "Your plan is approved and saved", with its plan files.

## 8. Phones, access and speed

- **Phone:** the question is a sheet at the bottom with a small phone preview above it. The steps become "Step 2 of 5". The map becomes a list of areas with sideways rows. In Build, the phone comes first and the code is one tap away.
- **Access:** WCAG 2.2 AA, everything works by keyboard, buttons as an alternative to every drag, calm announcements for screen readers. Hindi text is displayed properly.
- **Limits:** homepage at most 200 KB of JavaScript, workspace 350 KB before the code view, main content in 2 seconds, no more than two blur layers, and at least 55 fps for the first screen, scrolling, the map and the code view on your laptop.

## 9. Build order

Git first, following the repository's rules: tag `pre/web-studio-<date>`, then a new branch `feat/web-studio` in its own folder (`../wt-web-studio`), so this folder and the other running sessions are not disturbed. After each phase: checks pass, commit, tag, push. Nothing is merged into `main` without your yes.

**What is replaced:** the workspace screens and the lower part of the homepage. **How to go back:** today's site stays unchanged on `feat/combined-work` and at the tag. This is a large rebuild, so approving this plan is the yes your repository rules ask for.

| Phase | Who | Work |
| --- | --- | --- |
| 0. Safety | me | Tag and branch. Keep Node 24 in `data/tools/` (it now sits in a temporary folder). Run the existing tests. Save all research in `docs/frontend/research-2026-12-23/` |
| 1. Base | me | Paper surface, motion values, soft-focus meadow and gust, step addresses, event log and replay, new workspace frame with the phone that stays |
| 2. Workspace | 4 Opus agents in parallel | A: size card, questions, chat, "Your app so far". B: Brief and Research. C: Plan map, journeys, search. D: Build with code view, phone reveal and turn, and the example build's files |
| 3. Around it | 3 Opus agents in parallel | E: homepage and example pages. F: projects, settings, all the situations in section 6. G: connection to Compass, Spec and Research |
| 4. Review | 3 reviewers, then fixes | Design against the mock-ups and quality bar; keyboard, screen reader and phone; speed |
| 5. Finish | me | Final tests, pictures of every screen, documents, report |

Each agent works in its own git folder and branch, owns its own files, and never runs live models. Builds and browser tests run one at a time, because the laptop has under 1 GB of free memory.

**Downloads this needs** (from npm, exact versions pinned): pnpm 12.30.1, CodeMirror 6 packages, `eventsource-parser`, and for development `@hey-api/openapi-ts`, `web-vitals` and Playwright's WebKit (Safari's engine, to test page moves).

## 10. Files

All under `apps/web/app/app/` unless noted.

**Change**

- `app.css`: new `paper` utility taken from `dialog-surface`, plus tokens for rows, the app's colour and code.
- `scene/living/meadow.ts`, `components/scene/SceneCanvas.tsx`: a resting mode, soft pictures, `gust()` (through the wind strength `renderGrove` already takes).
- `root.tsx`, `routes.ts`, `routes/home.tsx`, `routes/project.tsx`, `routes/projects.tsx`: step addresses, and React's `<ViewTransition>` instead of the router's `viewTransition` option, which is now deprecated.
- `components/workspace/*`: replaced by `components/{studio,questions,brief,research,plan,build}/`.
- `components/home/{HowItWorks,Examples,Companies,FinalCta}.tsx`: rebuilt.
- `vite.config.ts` (proxy) and `playwright.config.ts` (Edge on Windows; it is set up for the Mac today).

**New:** `session/` (events, reducer, replay, SSE, text smoothing, agent adapters, one wording file for all progress text), `lib/motion.ts`, `lib/screenSketch.ts` (Compass's 17 screen patterns to drawings), `demo/recordings/`, `demo/builds/table-ordering/`, and a development-only page that shows every state.

**Reuse:** `Phone.tsx`, `PreviewArt.tsx`, `DinnerScreen.tsx`, `sketchFor` in `components/home/sketch.ts`, the pure functions in `demo/workspace.ts`, `buildThread` in `demo/thread.ts`, `SignInDialog.tsx`, `state/ui.ts`, Base UI (already installed: drawer, scroll area, toast, dialog, autocomplete), `scripts/shoot*.mjs`.

**Documents:** `docs/frontend/WEBSITE-V5.md`, ADR 0020 (streaming, code view, surfaces), `docs/api/build-events.md`, `DECISIONS.md` from D-241, `PROGRESS.md`, `CURRENT_STATE.md`, `docs/README.md`.

**Not touched:** `agents/*`, `apps/web/console/`, ChatGPT's version, `main`.

## 11. How I check it

1. `pnpm check` and `pnpm e2e` in `apps/web/app`, then `just docs-check`.
2. New browser tests: the whole journey for the small, medium and large example; refresh, Back, two tabs, offline, failed step, old-version approval, keyboard only, reduced motion.
3. Accessibility scan of every screen, day and night.
4. Pictures at 1440×900, 1920×1080, 1366×650, 820×1180, 390×844 and your own window (1528×732), day and night. I look at every one.
5. A speed script on this laptop against the limits in section 8.
6. With real agents: start Compass (port 8110) and Spec (port 8130) in mock mode, go from idea to approved plan in Edge, and confirm that approving an old version is refused.
7. The page moves in Safari's engine as well.

No live model calls and no spending in this work.

## 12. What I need from you later

None of this blocks the work above.

1. **Going live for customers** needs a sign-in provider, a host and domain, and a small server that keeps each customer's projects and checks both approvals. That server does not exist yet. After phase 5 the site can go online as a public demo with the examples.
2. **Live model credits** when you want real answers instead of practice ones.
3. **Five minutes on a real iPhone**, which I cannot test from here.

Also left for later, because it needs the coding engines: a price range and acceptance checks shown at approval 2, installing the app on a real phone, and editing code in the browser.
