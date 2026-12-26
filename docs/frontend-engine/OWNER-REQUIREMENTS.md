# Agent 5, the coding harness: the owner's requirements

Status: **requirements complete, the owner's word, 2026-12-26.** The next step is the architecture. Parts 1 to 9, 11, 13, 15 and 16 record what the owner said, tidied from dictation. Parts 10, 12, 14 and 17 hold Claude's additions and corrections: proposals, not decisions, except where the owner's later parts say yes. Where two parts differ, the later one is newer. Nothing here is a build order until the owner says so.

## How we work on this

- The owner tells the requirements in parts. Claude saves them, understands them, and builds nothing.
- The owner may miss major points. Claude's job is to add what is missing and to correct what is wrong.
- Claude is the guide and guards quality.

## Part 1: what we are building

- The platform is a no-code AI mobile app builder. A user arrives with any app idea, for example a dating app, an app for a local restaurant chain, or a shop for baby products.
- The idea goes to Compass, then Market Research, then the third agent (Spec), then the fourth agent (Verify).
- Agent 5 is our own coding harness. It generates the frontend code and also the backend code of the mobile app.
- The task is the architecture of agent 5.

## Part 2: input, size and order

- **Input:** it comes from the Verify agent or the Spec agent; the owner left open which one. It carries the complete context needed to build the app.
- **Size:** a small app has about 20 screens, a medium or big one about 60, a big one about 100.
- **Order:** the frontend is generated first.

## Part 3: tech stack (proposed by the owner, 2026-12-26)

Mobile app generator for iPhone and Android.

**Base**
- Expo SDK 58, React Native 0.88, React 19.3, TypeScript (strict)
- Expo Router (file-based screens, native tabs)
- Our own Expo development build (not Expo Go)

**Build and speed**
- Metro bundler, Hermes V1 engine, New Architecture
- React Compiler (on)
- Bun or pnpm for installs
- EAS Build and EAS Update, or local builds

**Design system**
- Uniwind (Tailwind classes)
- One theme per app: colours, fonts, spacing, corners, shadows
- Own component kit, built once per app, then locked

**Component sources (copy into the kit)**
- react-native-reusables: basics (MIT)
- Reacticx: animated pieces (MIT)
- HeroUI Native: polished components (Apache 2.0; Pro is paid)
- Expo UI: system pickers, switches, menus

**Motion and effects**
- Reanimated 4 + Gesture Handler 3: motion, gestures, transitions
- Skia: shaders, glows, gradients, particles
- expo-mesh-gradient, expo-blur, expo-glass-effect (iPhone glass)
- expo-haptics (touch feedback)
- Rive: interactive characters and icons
- Lottie: ready-made animations

**App parts**
- FlashList (long lists), Victory Native (charts), Lucide (icons)
- expo-image, react-native-keyboard-controller, sonner-native
- TrueSheet (bottom sheets), react-native-maps, expo-camera

**Data and forms**
- TanStack Query, Zustand, expo-sqlite, React Hook Form, Zod

**Quality checks**
- TypeScript, ESLint, Jest, Testing Library
- Maestro (taps through the app), screenshot review, real phone

**MCP servers and skills**
- Expo MCP + Expo Skills: docs, correct installs, simulator
- HeroUI Native MCP: component docs
- agent-device, Argent or mobile-mcp: the model sees and taps the app
- Mobbin MCP: screens from real apps as design reference (paid)

**Anti-slop rules**
- Screens use only kit components and theme values
- 4 motion styles, reused everywhere
- Every screen has loading, empty and error states
- Every effect has an Android and a slow-phone fallback
- 2 or 3 excellent example screens before the rest are generated

## Part 4: generating the frontend

**Context.** One global context for all screens, and one context per screen (20 screens, 20 screen contexts; 60 screens, 60).

**Speed.** Screens are made in parallel by subagents or workers, or in batches; the owner left open which.

**Quality.** The app must be:
- consistent across every screen: design, theme, colours, behaviour
- deep: features worked out in full and connected to each other, not an MVP
- modern and advanced, never AI slop: layout, position of things, colour palette, premium fonts, effects, animation, motion, transitions
- logically correct: routes between screens are right, and features work even when they are demos
- filled with real pictures (the owner has a "Pixel" API key, read here as Pexels, and also named Pixabay)

It must also cover structure, fields, behaviour, user stories, debugging, testing and repair.

**Mocked for now, in the frontend and in the backend:** login and OTP, user session, payment, and data where needed.

## Part 5: repair, preview and edits

- **Auto repair:** a failure while writing, compiling, building or running is traced, fixed and run again without the user. At most 3 tries, never an endless loop. After that it shows the failure or proceeds. The repair gets the right context for the fault. It works the same for a small and a big app.
- **Preview:** once the frontend is compiled, built and running, the user sees and uses it. There is no backend yet.
- **Edits:** the user types a wish in an input box. They can add, remove or change a screen, a feature or any other thing, at every level, including theme and colours. Every change stays consistent across all screens.
- **Approval:** the backend starts only after the user has made their changes and approved the frontend completely, by pressing a "Build backend" button.

## Part 6: the backend

- **Input:** the approved frontend code. The owner believes this may be enough. The build book, or something the harness writes itself, may be added. The choice is left to Claude.
- **Correctness:** the backend fits the frontend, deeply integrated, with correct code and no more than is needed.
- **It keeps what users do:** a photo or comment in a dating app, an item in a shop's cart.
- **Same way of working:** parallel work, repair loop, consistency.
- **Folders:** frontend code in `/frontend`, backend code in `/backend`.
- **Second preview:** after the backend is built, the user previews the app again, now with frontend and backend together.
- **Integration:** a real database, ports and settings joined up, tested and repaired. An `.env` file may exist, as in normal app development; the owner will handle it later.
- **Later, not now:** real OTP, real login and real payment, added from ready-made templates that are patched into the app.

### Backend stack (proposed by the owner, 2026-12-26, open to Claude's changes)

The rule for choosing: AI writes both sides, so the stack must be easy for AI to write, debug, trace, log and observe.

**One program**
- Node 24 (long-term support), TypeScript, run with tsx
- Hono 5 (API)
- Zod (data shapes)

**Real**
- Database: PGlite (real Postgres inside the program, saved to a folder)
- Drizzle ORM and migrations
- Images: saved to a folder, path kept in the database; sharp resizes them
- What each user did: saved in the database

**Faked, each behind one swappable file**
- Login and session: pick or create a demo user
- Payments: a "Pay" button that writes a real order marked "demo"
- Push, email and other outside services: written to the log, not sent

**How it connects to the app**
- `apps/mobile`, `apps/api`, `packages/shared` (Zod shapes); the owner's later words say `/frontend` and `/backend`
- The app calls the API with Hono's typed client inside TanStack Query
- The API address is one setting in the app (`EXPO_PUBLIC_API_URL`)
- The phone reaches it over the same Wi-Fi or a tunnel
- Demo user ID stored on the phone, sent with every call
- Photos: expo-image-picker uploads, expo-image shows them

**Seeing what happened (app and API)**
- React Native Grab: tap an element, get its file and component
- One request ID from the phone to the database
- pino: one log line per request
- Activity table: who did what, before and after
- `/debug` page to read the activity
- React Native DevTools for the app's network calls

**Seeing what the harness did**
- One log per run: each step, screen, files changed, tokens, cost
- Patch edits: change only the needed lines, never rewrite a whole file
- One git commit per task, so any step can be undone
- The screen ID from the spec appears in file names, logs and commits

**Checks**
- TypeScript, a few Vitest API tests, Maestro tap-through

## Part 7: testing

Necessary testing only, not too much: enough for a correct app, a correct preview and a correct backend. It covers the frontend, the backend, and the two after they are joined.

## Part 8: tools, skills and freedom

- The owner's candidate tools: `read`, `write`, `edit`, `apply_patch`, `grep`, `glob`, `bash`, `list_directory`, `exec_command`, `write_stdin`, `lsp`, `view_image`, `web_search`, `web_fetch`, `task` / `spawn_agent`, `todo_write`, `ask_user`. Claude picks from the list and may add to it.
- Skills, MCP servers, plugins and component libraries can be added later in a modular way, for the frontend and the backend.
- Web search only when needed.
- The harness has complete authority: no permission prompts and no approvals for its own work.

## Part 9: not a concern right now

Privacy, security and cost.

---

## Part 10: Claude's additions (proposals, waiting for the owner)

### Corrections

1. **Backend input.** Frontend code alone does not say who may see what, or which rules hold when no screen shows them. Input should be the approved frontend, plus a `/shared` folder written in the frontend phase: data shapes, the list of server calls, business rules and demo data. The build book is read only where those are silent.
2. **Three folders:** `/frontend`, `/backend`, `/shared`. Both sides import `/shared`, so they cannot disagree.
3. **Three levels of context, not two:** global (all screens), path (the 3 to 7 screens of one user journey), screen. One worker builds one path. The build test of 2026-12-24 found that screens of one path written by different hands broke the hand-over.
4. **Not everything in parallel.** Order: shared parts, then 2 or 3 example screens, then all paths in parallel, then whole-app checks.
5. **"A lot of animation" works against "no AI slop".** The 4 motion styles go everywhere; one special moment goes on each main path.

### Missing requirements

| # | Missing | What it should be |
| --- | --- | --- |
| 1 | A definition of done for a screen | every button does something, every state renders, every link lands, no check fails |
| 2 | Edits that reach everywhere | an edit changes `/shared` first, then every screen it touches; removing a screen also removes the links to it |
| 3 | Undo | every edit is a version; the user can go back to any of them |
| 4 | Edits after the backend exists | one change updates screen, API and database together, and saved data survives |
| 5 | How a person without code sees the preview | see "Choices" |
| 6 | Early look check | the user sees the 2 or 3 example screens before the rest are built |
| 7 | Resume | a build that stops at screen 40 continues at 41 |
| 8 | An honest end after 3 tries | the unfinished screen gets a working placeholder and a plain sentence; the other screens go on; the whole build also has a limit |
| 9 | Believable demo data | one set for the whole app: the same person has the same name and photo on every screen |
| 10 | Moving from demo to real | the backend starts with the same demo data and what the user did in the first preview |
| 11 | Live features | chat, order status and matches need updates without a refresh; start with polling through TanStack Query |
| 12 | More than one kind of user | a switch between demo users, for example customer and restaurant staff |
| 13 | Real phone conditions | small and large screens, dark mode, long text, keyboard open, no internet, permission refused |
| 14 | App identity | name, icon, splash screen |
| 15 | Which model does what | strong model for shared parts, example screens and hard repairs; a cheaper one for plain screens |

### Tools

| Who | Tools |
| --- | --- |
| Every worker | `read`, `grep`, `glob`, `edit`, `write`, `check` |
| Screen builder, also | `look`, `request` |
| Fixer, editor and backend builder, also | `bash`, `look`, `tap`, `logs` |
| Reviewer | `read`, `look`, `tap`; it cannot edit |

New tools, not on the owner's list:

- `check`: types, lint and house rules for the worker's own files, in one short answer
- `look`: open a screen in a chosen state and return a picture (replaces `view_image`)
- `tap`: use the app like a person (Maestro or agent-device)
- `logs`: app and API logs by request ID
- `request`: ask for a change to a shared part, which a screen builder may not edit
- `find_image`: Pexels or Pixabay, saved into the app

Optional, and when:

- `apply_patch`: in place of `edit` for models trained on it, set in the model settings; never both at once
- `lsp`: later, if finding every use of a name with `grep` proves too weak in big apps
- `web_search`, `web_fetch`: the fixer, after a first fix failed or for a library question
- `ask_user`: only in the edit chat, never during a build

Left out:

- `list_directory`: `glob` does it
- `exec_command`, `write_stdin`: the harness itself starts and stops the bundler and the API
- `task`, `spawn_agent`: plain code starts the workers from the build plan
- `todo_write`: the build plan is already the list

Parallel screen builders get no `bash`. This is not about permission: ten workers installing and building in one project break each other's runs.

**Skills and MCP:** one folder per add-on, with a short file saying what it is, which worker gets it and when. A worker sees only its name until it needs it.

### Necessary tests

| When | Test |
| --- | --- |
| Each screen | types and lint; opens with data, empty and with an error |
| Frontend done | the main paths tapped through on demo data |
| Backend done | one API test for each rule that matters |
| Joined | the same paths tapped through on the real backend; restart it, and the data is still there |

### Stack: keep it, with five changes

Versions read from npm and Expo on 2026-12-26.

1. **Pin Victory Native to 42.0.1.** Versions 43 and newer need a renamed Skia package (`react-native-skia`), while Expo SDK 58 lists `@shopify/react-native-skia` 2.14.0. The newest charts version would not match it.
2. **One component base:** HeroUI Native. Use react-native-reusables only for gaps. Two bases give two looks.
3. **Leave Rive out of version one.** It needs animation files made by hand in its editor. Lottie covers ready-made animations.
4. **Reacticx is young** (0.2.0). Copy chosen pieces into the kit and test them; do not depend on it.
5. **PGlite allows one connection at a time.** That is fine for a demo, but only the API program may open it, so `/debug` lives inside that program. Its own README says to move to a normal Postgres server for shared use.

Uniwind stays the owner's choice, with a check that rejects unknown class names, because a wrong class otherwise fails silently.

### Choices for the owner

| Choice | Claude's pick |
| --- | --- |
| Preview in version one | iPhone simulator and Android emulator on the owner's Mac, plus a development build on a phone. A web preview does not show the glass, native tabs and some transitions as the phone does. How customers see it is chosen later |
| Size of version one | one phone app of about 20 screens, frontend and backend; then 60, then 100 |
| Where the harness lives | its own TypeScript project, because this repository's rules forbid agent loops |

Still open from before: which harness code to build on (Pi is one candidate). Whether the input comes from Spec or Verify does not block the design, because it is the same build book.

---

## Part 11: the owner's answers to part 10 (2026-12-26)

**Agreed**
- Frontend code alone is not enough to generate the backend.
- Three folders: `/frontend`, `/backend`, `/shared`. The backend reads the frontend code and `/shared`, so it knows everything that was done.
- Not everything runs in parallel.
- Animation, effects, motion and layout go in the right place and situation, consistent across all screens.
- The "missing" list of part 10 may be added, including app content.
- First version: 20 to 25 screens. The MVP limit can be 40 screens. 60 must be possible.

**Proposed by the owner**
- Put the output of the Spec and Verify agents in `/shared` too.
- One global context and one context per screen. The first screen is made alone, so the global context lands in the model's cache; then the rest follow in batches or in parallel. A worker may take a batch and make its screens one after another. Claude proposes what is most reasonable. The cache policy is decided later.
- The demo data made for the frontend preview lives in `/shared` and is used again by the backend.

**New**
- "We are generating both a mobile and web application" for users who are not technical. What "web" means is not settled yet (part 12).

## Part 12: Claude's reply (proposals)

### Folders

| Folder | Holds | Who writes it |
| --- | --- | --- |
| `/spec` | the approved build book, and Verify's report if there is one | nobody; it is only read |
| `/shared` | data shapes, server calls, business rules, demo data, log of the user's changes | the shared-parts step and the edit step; screen workers only read it and send requests |
| `/frontend` | the app | screen workers |
| `/backend` | the API and database | backend workers |

The book gets its own folder because `/shared` is code that both programs run, while the book is text to read. After the user's edits the book is out of date. **When they disagree, `/shared` wins, because it holds what the user approved.**

### Order of building

1. Code generates `/shared`, routes and theme values from the book.
2. One strong worker builds the component kit and the app's frame. Then they are locked.
3. The same worker builds 2 or 3 example screens, one after another. The user looks at them.
4. The other journeys run in parallel: one worker per journey of 3 to 7 screens, its screens one after another. For 20 to 25 screens that is about 4 to 6 workers.
5. Whole-app checks, repair, preview.

"Screen context" is the name for the per-screen part, so it is not confused with the `/shared` folder.

**Cache.** Making the first screen alone is right, but the first reason is quality: it is the example the others copy. For the cache, Claude's documentation says a cached start can be used only after the first response has begun, and that changing the tool list clears it. So one parallel worker starts slightly before the others, and all screen workers get the same model, the same tools and the same global context, word for word.

### Demo data

One set in `/shared`. The preview reads it, the backend loads it into the database, and the tests use it.

### Gaps still open

| Gap | Why it matters |
| --- | --- |
| Web | Agent 3's design covers iPhone and Android only, with web apps later, so no web screens reach agent 5 today. Parts of the stack are phone only: Expo lists the glass effect for iOS and the map for Android and iOS, and native tabs only have a basic stand-in on the web. |
| Real input | No real model has written agent 3's build book yet; the 20-screen sample is a STAND-IN. The harness can start on it, but it proves little about real input until agent 3 has run. |
| The user's own content | Logo, menu, product photos and prices. The harness needs a place to receive them and must use them before any stock picture. |
| Faults found late | The backend step will find mistakes in the frontend. It must be allowed to fix them, then the affected screens are checked again. |
| Preview, and the harness's home | Claude's picks in part 10 are not answered yet. |

---

## Part 13: the owner's second round of answers (2026-12-26)

- **Upstream problems:** report them here. The owner will change the earlier agents where needed.
- **Context:** the earlier agents will give more than enough context for 20, 40, 60 or 120 screens.
- **Web:** the user previews the React Native app in the browser, and on their own phone through a QR code. Read here as: "web" is a way to preview the same app, not a separate website.
- **Pictures:** the harness fetches the pictures the app needs.
- **The user's own content** (logo and other files): later, not in scope now. A plus button in the chat will take uploads, in the first agent or in the fifth.
- **In scope:** resume, pause, repair and edit.
- **Not tied to a model or a provider:** the model and its reasoning level are easy to change, and work goes on when an API fails or is switched. The model cache, the global context and the screen context must be right.
- **Nothing hard-coded:** the platform makes many categories of app. Apps must differ from each other; for example, not the same navigation bar every time.

## Part 14: Claude's reply (proposals)

### Problems in the earlier agents

| # | Problem | What to do |
| --- | --- | --- |
| 1 | The new versions of agents 1, 2 and 3 are built and tested, but the product's own model calls have never run in them. The sample books were written by coding assistants (STAND-IN). The 31 agent 3 runs saved on the owner's Mac are all older than the new version (14 November to 23 December). Older versions did run live in November. | one live run of a small app through agents 1, 2 and 3, then read the book |
| 2 | Agent 3 stops above 60 screens (`screens_max: 60` in `book-limits.yaml`) | fine for the 40-screen MVP; needs building before 120 |
| 3 | `records.json`, which agent 5 reads, has no promised, versioned format | declare it as the contract between agents 3 and 5 |
| 4 | Agent 4 (Verify) reads only the old pack | rework it once agent 5 has an app to check |
| 5 | Agent 3 cuts a screen into two steps for workers that cannot look anything up | agent 5 ignores that split; no change needed now |

### Preview

- **Browser:** yes. It is what most users will judge first, so every effect needs a web fallback, next to the Android and slow-phone ones. The user also sees real phone screenshots, because some effects look different in the browser.
- **QR on Android:** yes. The scan installs a preview build.
- **QR on iPhone:** only after our preview app is on the phone, and that needs an Apple developer account. Apple then allows either registered phones or TestFlight testers. That works for the owner's own phone now; the way for customers is not solved.

### Model and provider

- One settings file gives each role (shared parts, screens, repair, review) its model, its reasoning level and a backup model.
- When an API fails: retry, then the backup model, then pause and keep everything, so the build resumes at the unfinished screen.
- A cache belongs to one model at one provider. After a switch the global context is loaded again once. So switch between screens, not in the middle of one, unless the provider is down.

### Nothing hard-coded

| Fixed for every app | Different for each app |
| --- | --- |
| quality checks, tools, folders, order of building | navigation style, layouts, component shapes, fonts, colours, motion, pictures |

- Inside one app everything is consistent; between two apps the look differs.
- This changes two earlier points. HeroUI Native gives behaviour only and is restyled for each app, or all apps would look alike. The 4 motion styles are chosen for each app, not the same 4 for all.
- **Test:** build three apps of the same category and put them side by side. If they look like one template, it fails.
- Different does not mean strange: a familiar tab bar is right for many apps.

### Still open

- The harness as its own TypeScript project (Claude's pick, not answered).
- Which harness code to build on.
- How customers with an iPhone get the preview.

---

## Part 15: the owner closes the requirements (2026-12-26)

- **Size limit:** 60 screens for all the agents, not only agents 1 to 3. This replaces the 120 of part 13 for now. Apps of 120 screens and more come in the future.
- **Real run:** the owner will run the agents on a small app once the API account is recharged.
- The requirements are done.

What follows for the design (Claude): the 60 is a setting, not something built into the harness, so 120 later means raising a limit and testing, not a rewrite.

---

## Part 16: the owner adds observability, app quality and supplies (2026-12-26)

- **Observability and traceability:** needed so the AI can debug. Simple, only what is required. Evals are not necessary now.
- **App quality** is seen as one of the major risks: layout structure and features in depth, consistency, a beautiful and advanced look (effects, animation, components, premium fonts), pictures, features that work even as demos, correct steps from screen to screen, and user stories that are logical and true to the real world.
- **Supplies:** the owner asks what they must provide, for example a picture API, component libraries or credits. Mostly free or open source, but premium in quality. Outside pieces may come in as plugins or skills.

## Part 17: Claude's reply (proposals)

### Tracing: two logs, two IDs, one fault report

Plain files in the app's project, no outside service.

| Piece | What it holds |
| --- | --- |
| Build log (`logs/build.jsonl`) | one line per step of the harness: time, screen ID, worker, model, tool, files changed, result, try number, tokens |
| App log (`logs/app.jsonl`) | one line per server call or error: time, screen ID, request ID, call, result, error with file and line |
| Screen ID (`SCR-006`) | in folder names, test IDs, both logs and commits; leads from an error to the code, the spec page and the step that wrote it |
| Request ID | follows one tap from the screen through the API to the database |
| Fault report | written by plain code when a check fails: what failed, screen ID, file and line, last log lines, screenshot, last change, what earlier tries did |

- The fixer starts from the fault report, not from the full logs.
- The pretend server of the frontend phase writes the same app log.
- The full text of each model call is kept in its own file and opened only when needed.
- Keys are never written to a log.
- Not now: dashboards, monitoring services, evals.

### App quality: who makes it and what checks it

| Wish | Made by | Checked by |
| --- | --- | --- |
| Layout and depth | the spec's parts list and 2 or 3 layouts per screen | code: every part and button on the list exists |
| Consistency | theme and component kit, locked before the screens | code: nothing outside the kit and theme |
| Beauty, motion | example screens by the strong model, a tuned motion kit | a reviewer with screenshots and reference pictures, then the user |
| Features work | demo data that is saved, one shared set of rules | every journey tapped through |
| Logical story | the spec | a reviewer who has not seen the code tries to finish the user's task |

Code can prove that an app works. It cannot prove that it is beautiful. So the look test comes before the harness: about 10 animated pieces and 5 screens, seen on a phone by the owner.

### Supplies

Read on 2026-12-26 from the providers' own pages, except the Apple price.

| Supply | Choice | Cost |
| --- | --- | --- |
| Model API credit | the owner is recharging it | paid |
| Pictures | Pexels, the owner has a key; it has a rate limit. Pixabay only as a backup: its rules ask for no large automated use, a download of each picture and a note of the source | free |
| Fonts | Google Fonts: open source, free for commercial use | free |
| Icons | Lucide, Phosphor | free |
| Components, motion | HeroUI Native, react-native-reusables, Reacticx, Reanimated, Skia, Lottie files | free |
| Google Maps key | only for apps with a map on Android | later |
| Apple Developer Program | only to give iPhone previews to other people (about USD 99 a year, from memory) | later |
| **Reference pictures** | 10 to 20 screenshots of apps the owner finds premium | the owner's taste |

Not to use:

- **HeroUI Pro** (USD 299): its licence forbids passing on the component source, and our users' apps contain the source.
- **Fontshare's own fonts:** free, but their licence forbids offering them to other people through a platform or design tool. Its open-source fonts are fine.

Keys go in `.env`, never in the chat and never inside a generated app.

**Add-ons:** each one is a folder with a short file saying what it is, which worker gets it and when. First ones: Expo Skills, HeroUI Native's free MCP, picture search, our motion kit.
