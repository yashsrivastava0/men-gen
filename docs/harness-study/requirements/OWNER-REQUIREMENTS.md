# Agent 5, the coding harness: complete requirements

Status: **complete by the owner's word, 2026-12-26.** Requirements only: nothing is built, and nothing here is a build order until the owner says so.

**How to read it.** Text without a mark is what the owner said or agreed to. **(P)** marks Claude's proposal: the owner has seen most of these and did not object, but did not confirm them one by one. Proposals that are new on this page are listed in section 19. The earlier version, part by part in the order it was told, is in git: `git show 6b8f461c:docs/frontend-engine/OWNER-REQUIREMENTS.md`.

## 1. The product

- A no-code AI app builder. A person who is not technical brings any idea, for example a dating app, an app for a restaurant chain or a shop for baby products, and gets a working mobile app for iPhone and Android.
- Agent 5 is **our own coding harness**. It writes the frontend and then the backend.
- The way there: agent 1 Compass (interview), agent 2 Market Research, agent 3 Spec (the build book), agent 4 Verify, agent 5.
- The result must be a deep, connected, working app. Not an MVP, and never AI slop.

## 2. Size

| Step | Screens |
| --- | --- |
| First version | 20 to 25 |
| MVP limit | 40 |
| Limit for all agents now | 60 |
| Future | 120 and more |

The limit is a setting, not built into the harness (P).

## 3. What agent 5 receives

- The complete context for the app, from agent 3's build book, directly or through Verify. It is the same book either way.
- For everything exact (routes, server calls, words, rules, shapes) it reads the book's `records.json` (P).
- **Later:** the user's own logo, photos and files, through a plus button in the chat, in agent 1 or agent 5. The user's own content then comes before any stock picture (P).

## 4. The whole flow

1. Read and check the build book.
2. Build the frontend on demo data. Check and repair it.
3. **First preview.** The user tries the app and asks for changes, as often as they like.
4. The user approves and presses **Build backend**.
5. Build the backend, join it to the frontend, test and repair both.
6. **Second preview,** now with the real database. Changes stay possible.

## 5. Folders

| Folder | Holds | Who writes it |
| --- | --- | --- |
| `/spec` (P) | the approved book, and Verify's report if there is one | nobody; it is only read |
| `/shared` | data shapes, server calls, business rules, demo data, the log of the user's changes | the shared-parts step and the edit step |
| `/frontend` | the app | screen workers |
| `/backend` | the API and the database | backend workers |

- The owner first wanted the book inside `/shared`. It has its own folder because `/shared` is code that both sides run (P).
- **If `/shared` and the book disagree, `/shared` wins,** because it holds what the user approved (P).

## 6. Building the frontend

**Order.** Not everything runs in parallel. The first screen is made alone, then the rest in batches or in parallel. In detail (P):

1. Plain code makes `/shared`, the routes and the theme values from the book.
2. One strong worker builds the component kit and the app's frame. Then they are locked.
3. The same worker builds 2 or 3 example screens, one after another. The user looks at them early, while a change of look is still cheap.
4. The other screens are built in parallel: one worker for each user journey of 3 to 7 screens, its screens one after another. For 20 to 25 screens that is about 4 to 6 workers. The reason for whole journeys: in the build test of 2026-12-24, screens of one journey written by different hands did not fit together.
5. Checks of the whole app, repair, preview.

**Context**

| Level | Who gets it |
| --- | --- |
| Global context | every worker, word for word the same |
| Journey context (P) | the worker of that journey |
| Screen context, one for each screen | the worker, while it builds that screen |

**Cache.** The global context must be cached correctly. One parallel worker starts slightly before the others, because a cached start can be used only after the first response has begun. All screen workers keep the same model, the same tools and the same global context (P). The cache policy itself is decided later.

**Shared needs.** A screen worker that misses a component or a field asks for it. It does not invent its own (P).

**Pause and resume.** A build can be paused. A build that stops at screen 40 continues from there.

**Progress.** The user sees which screens are done while the app is being built (P).

## 7. App quality

The owner sees this as one of the major risks.

| Wish | Made by (P) | Checked by (P) |
| --- | --- | --- |
| Layout, structure and depth: right position of things, all fields and behaviour, features worked out in full and connected to each other | the book's list of parts and its 2 or 3 layouts per screen | code: every part and button on the list exists |
| Consistency across all screens: design, theme, colours, behaviour | theme and component kit, locked first | code: nothing outside the kit and the theme |
| Beautiful, modern, advanced: effects, animation, motion, transitions, palette, premium fonts | a strong model on the example screens, a tuned motion kit | a separate reviewer with screenshots and the owner's reference pictures, then the user |
| Features work, even in the demo | demo data that is really saved, one set of rules | every journey is tapped through |
| Correct steps from screen to screen | routes made by code | every link lands |
| A user story that is logical and true to the real world | the book | a reviewer who has not seen the code tries to finish the user's task |
| Real pictures | picture search with one art direction for each app | the reviewer; no grey boxes |

**A screen is done when** every button does something, every state shows, every link lands and no check fails.

**Anti-slop rules**

- Screens use only kit components and theme values.
- 4 motion styles for each app, used on every screen of that app.
- Animation goes in the right place and situation. More is not better: one special moment on each main journey (P).
- Every screen has loading, empty and error states.
- Every effect has a fallback for Android and slow phones, and for the browser (P).
- 2 or 3 excellent example screens come before the rest.

**Real phone conditions (P):** small and large screens, dark mode, long text, large text size, enough contrast, keyboard open, no internet, permission refused.

**App details (P):** name, icon and splash screen; language, currency and date format that fit the app's users.

## 8. Nothing hard-coded

The platform makes many categories of app, so apps must differ from each other. For example, not the same navigation bar every time.

| Fixed for every app (P) | Different for each app |
| --- | --- |
| checks, tools, folders, order of building | navigation style, layouts, component shapes, fonts, colours, motion, pictures |

- Everything is consistent inside one app. Between two apps the look differs.
- HeroUI Native gives behaviour and is restyled for each app. The 4 motion styles are chosen for each app (P).
- Test: three apps of the same category, side by side, must not look like one template (P).
- Different does not mean strange. A familiar tab bar is right for many apps (P).

## 9. Demo data and what is faked

- The preview runs on demo data in `/shared`. The backend loads the same data into the database, and the tests use it.
- It must be believable: the same person has the same name and photo on every screen (P).
- **Faked in the frontend and in the backend:** login, OTP, user session, payment, push, email and other outside services. Each sits behind one file that can be swapped (from the owner's stack).
- What the user did in the first preview is carried into the backend (P).
- **Later:** real login, OTP and payment, from ready-made templates patched into the app.

## 10. Preview

- **In the browser:** the React Native app itself. "Web" means this preview, not a separate website (Claude's reading of the owner's words).
- **On the phone, through a QR code.** Android: the scan installs a preview build. iPhone: our preview app must be on the phone first, which needs a paid Apple developer account to share it with other people (registered phones or TestFlight testers).
- Real phone screenshots are shown next to the browser preview, because some effects look different there (P).
- While we develop: iPhone simulator, Android emulator and the owner's own phone (P).

## 11. Changes by the user

- The user types a wish in an input box. They can add, remove or change a screen, a feature, the theme, the colours or any detail, at every level.
- Every change stays consistent on all screens and is checked and repaired like new code.
- `/shared` changes first, then every screen it touches. Removing a screen also removes the links to it (P).
- Every change is a version, and the user can go back to any of them (P).
- After the backend exists, one change updates screen, API and database together, and saved data survives (P).
- If a wish is unclear, the harness asks one short question in the chat (P).
- A big new feature first gets its own piece of spec from agent 3, or it would be shallow (P).

## 12. Repair

- A failure while writing, compiling, building or running is found, traced, fixed and run again without the user, in small and big apps alike.
- **At most 3 tries for one fault, never an endless loop.** After that the harness shows the failure or goes on.
- After 3 tries the screen gets a working placeholder and a plain sentence, and the other screens go on. The whole build has a limit too (P).
- The backend step may fix frontend mistakes it finds. The screens it touched are then checked again (P).

## 13. The backend

- **Input:** the approved frontend code and `/shared`. The book is read only where those two are silent (P).
- It is deeply integrated with the frontend, correct, and no bigger than needed.
- It has a real database and keeps what users do: a photo or comment in a dating app, an item in a cart.
- Parallel work, repair and consistency, the same as for the frontend.
- Ports, database and settings are joined up, tested and repaired. An `.env` file may exist; the owner handles it later.
- Live features such as chat and order status start with regular refreshing (P).
- A switch between demo users shows each side of an app, for example customer and staff (P).

## 14. Tests: only the necessary ones

| When | Test (P) |
| --- | --- |
| Each screen | types and lint; opens with data, empty and with an error |
| Frontend done | the main journeys tapped through on demo data |
| Backend done | one API test for each rule that matters |
| Joined | the same journeys on the real backend; restart it, and the data is still there |

## 15. Observability and traceability

Needed so the AI can debug. Simple, plain files, no outside service. Evals, dashboards and monitoring services are not needed now. The pieces (P):

| Piece | What it holds |
| --- | --- |
| Build log (`logs/build.jsonl`) | one line per step: time, screen ID, worker, model, tool, files changed, result, try number, tokens, cost |
| App log (`logs/app.jsonl`) | one line per server call or error: time, screen ID, request ID, call, result, error with file and line. The demo frontend writes it too |
| Screen ID (`SCR-006`) | in folder names, test IDs, both logs and commits |
| Request ID | follows one tap from the phone to the database |
| Fault report | written by plain code when a check fails: the error, screen, file and line, last log lines, screenshot, last change, earlier tries. The fixer starts here |

From the owner's stack: React Native Grab (tap an element, get its file), pino, an activity table (who did what, before and after), a `/debug` page, React Native DevTools, one git commit per task, and patch edits instead of rewriting whole files. Keys are never written to a log (P).

## 16. Models and providers

- The harness depends on no model and no provider. The model and its reasoning level are easy to change.
- One settings file gives each job (shared parts, screens, repair, review) its model, reasoning level and backup model (P).
- If an API fails: try again, then the backup, then pause and keep everything, so the build resumes at the same screen (P).
- A cache does not move between models or providers, so a switch loads the global context once more. Switch between screens where possible (P).
- A strong model for shared parts, example screens and hard repairs; a cheaper one for plain screens (P).

## 17. Tools and freedom

The harness has complete authority: no permission prompts and no approvals for its own work. Web search only when needed.

| Who | Tools (P) |
| --- | --- |
| Every worker | `read`, `grep`, `glob`, `edit`, `write`, `check` (types, lint, house rules) |
| Screen builder, also | `look` (open a screen, return a picture), `request` (ask for a shared change), `find_image` |
| Fixer, editor and backend builder, also | `bash`, `look`, `tap` (use the app like a person), `logs` |
| Reviewer | `read`, `look`, `tap`; it cannot edit |

- **Optional (P):** `apply_patch` in place of `edit` for models that prefer it; `web_search` and `web_fetch` for the fixer; `ask_user` only in the edit chat; `lsp` later for big apps.
- **Left out (P):** `list_directory` (`glob` does it), `view_image` (`look` does it), `exec_command` and `write_stdin` (the harness runs the bundler and the API itself), `task`, `spawn_agent` and `todo_write` (plain code starts workers from the build plan).
- **No `bash` for parallel screen builders (P):** not a matter of permission; several workers installing and building in one project break each other's runs.

## 18. Skills, MCP and plugins

They can be added at any time, for the frontend and the backend. Each one is a folder with a short file that says what it is, which worker gets it and when. A worker sees only the name until it needs the content (P).

**Ready-made, to start from (P).** Checked on GitHub on 2026-12-26. If one contradicts this page, this page wins.

| Pack | Use it for | Licence |
| --- | --- | --- |
| Expo's skills (`expo/skills`) | routes, animation, native look, data fetching, preview builds | MIT |
| Callstack's (`callstackincubator/agent-skills`) | React Native speed, testing, tapping through the app | MIT |
| Software Mansion's (`software-mansion-labs/skills`), makers of Reanimated | animation, gestures, haptics | GitHub shows none: ask before copying |
| Vercel's (`vercel-labs/agent-skills`) | React Native rules, design review ideas | GitHub shows none: ask before copying |
| MCP servers named by the owner | Expo, HeroUI Native, agent-device or Argent or mobile-mcp; Mobbin (paid) for real app screens | each its own |

**Ours, to write (P).** The packs above teach the technology. These teach *our* quality, and nobody else has them:

1. **Art direction:** choose palette, fonts, navigation and character for this app, unlike the last ones
2. **Layout and structure:** what comes first on a screen, spacing, position, one main action
3. **Depth:** turn a feature into all its steps, states and connections
4. **Motion:** which of the 4 styles, where, and when not to move anything
5. **Pictures:** what to search, one style for the whole app, crop and stand-in
6. **Demo data:** believable people, prices, dates and texts
7. **Journeys:** routes, what is passed on, going back
8. **Repair:** from the fault report to the smallest fix
9. **Edit:** find everything a change touches
10. **Backend:** from `/shared` to tables, calls and rules
11. **Joining:** switch from demo to real and prove it
12. **Review:** judge a screenshot like a strict designer

## 19. What the owner can provide

By how much each one improves the result (P):

| | Provide | Why |
| --- | --- | --- |
| 1 | **Reference apps:** 10 to 20 screenshots, and short screen recordings for motion, from different categories | the only way for the harness to know what "premium" means to the owner |
| 2 | **Own rules of taste:** "always" and "never" in plain words | goes straight into the art direction, layout and review skills |
| 3 | **Time on a phone** to judge the look test and the example screens | code can prove that an app works, not that it is beautiful |
| 4 | **Model credit,** if possible at two providers | needed to run at all; the second makes the backup real |
| 5 | **Pictures:** the Pexels key the owner has ("Pixel" is read as Pexels); a key for a picture-generating model later | stock has no icon, no own dish, no matching illustration |
| 6 | **Real content for one test app:** logo, menu, prices, photos | shows quickly whether the app is true to the real world |
| 7 | **Ready assets:** Lottie animations, illustrations, sounds, icon sets | richer screens without drawing from nothing |
| 8 | **Component libraries or screen kits,** as a link | good pieces are copied into our kit |
| 9 | **Two phones:** an iPhone and a cheap Android | the cheap Android shows which effects are too heavy |
| 10 | **Accounts, later:** Apple developer, Google Maps (Android maps) | sharing iPhone previews; maps |

**One question for every font, asset and library: may it be put inside apps that we make for other people?** If the licence says no, it cannot be used, even when it is free or paid for.

- Fine now: Google Fonts, Lucide and Phosphor icons, HeroUI Native, react-native-reusables, Reanimated, Skia, public LottieFiles animations.
- Not usable: **HeroUI Pro** (its component source may not be passed on) and **Fontshare's own fonts** (may not be offered to others through a platform).
- Pexels has a rate limit. Pixabay is only a backup: its rules forbid mass automated use and ask for a download and a note of the source.
- Keys go in `.env`, never in a chat and never inside a generated app.

**New on this page, not yet seen by the owner:** the progress display (6), text size, contrast, language, currency and dates (7), the short question and the big-feature rule (11), our 12 skills (18), this list (19), the rule for new libraries (20) and "version one is done when" (22).

## 20. Tech stack

Proposed by the owner. The rule for choosing: AI writes both sides, so everything must be easy for AI to write, debug, trace and observe. Versions are pinned, and a new library needs a request (P).

**Frontend**

| Part | Choice |
| --- | --- |
| Base | Expo SDK 58, React Native 0.88, React 19.3, TypeScript strict, Expo Router with native tabs, our own development build (not Expo Go) |
| Build and speed | Metro, Hermes V1, New Architecture, React Compiler, Bun or pnpm, EAS Build and EAS Update or local builds |
| Design | Uniwind; one theme per app (colours, fonts, spacing, corners, shadows); own component kit, built once per app, then locked |
| Component sources | HeroUI Native as the one base, react-native-reusables for gaps (P); chosen pieces of Reacticx; Expo UI for system pickers, switches and menus |
| Motion | Reanimated 4, Gesture Handler 3, Skia, expo-mesh-gradient, expo-blur, expo-glass-effect, expo-haptics, Lottie |
| App parts | FlashList, Victory Native (charts), Lucide, expo-image, react-native-keyboard-controller, sonner-native, TrueSheet, react-native-maps, expo-camera |
| Data and forms | TanStack Query, Zustand, expo-sqlite, React Hook Form, Zod |
| Checks | TypeScript, ESLint, Jest, Testing Library, Maestro, screenshot review, real phone |

**Backend, demo version**

| Part | Choice |
| --- | --- |
| Program | Node 24, TypeScript with tsx, Hono 5, Zod |
| Database | PGlite (real Postgres inside the program, saved to a folder), Drizzle ORM and migrations |
| Pictures | saved to a folder, path in the database, sharp resizes; expo-image-picker uploads, expo-image shows |
| Login | pick or create a demo user; its ID is kept on the phone and sent with every call |
| Payment | a "Pay" button that writes a real order marked "demo" |
| Push, email, others | written to the log, not sent |
| Connection | Hono's typed client inside TanStack Query; one address setting, `EXPO_PUBLIC_API_URL`; same Wi-Fi or a tunnel |
| Checks | TypeScript, a few Vitest API tests, Maestro |

**Claude's changes (P),** versions read on 2026-12-26:

- **Victory Native 42.0.1, not newer.** From 43 on it needs a renamed Skia package that does not match the one in Expo SDK 58 (`@shopify/react-native-skia` 2.14.0).
- **Rive waits.** The owner listed it, but its files are made by hand in its own editor. Lottie covers ready-made animation.
- **Reacticx is young** (0.2.0): copy and test pieces, do not depend on it.
- **PGlite takes one connection at a time:** fine for a demo, but only the API program opens it. Shared use later needs a normal Postgres server.
- **Uniwind needs a check for unknown class names,** because a wrong class fails silently.

## 21. Not now

- Privacy, security and cost are not a concern at this stage.
- Real login, OTP and payment; uploads by the user; evals; apps above 60 screens.
- A separate website or admin panel. Publishing to the stores and downloading the code were not discussed.

## 22. Still open

| Open | Claude's pick (P) |
| --- | --- |
| Where the harness lives | its own TypeScript project; this repository's rules forbid agent loops |
| Which open-source harness to learn from | our own harness is decided (D-438). Pi, Cline and the OpenHands SDK are cloned in `harness-references/`; compare them in the architecture, the owner chooses. **Chosen on 2026-12-27: Pi (D-446)** |
| iPhone preview for customers | later; the owner's own phone comes first |

**Problems in the earlier agents.** The owner changes them where needed.

1. The new versions of agents 1, 2 and 3 have never run with a real model. The sample books were written by coding assistants (STAND-IN). **The owner runs a small app once the API account is recharged.**
2. `records.json` has no promised, versioned format, although agent 5 depends on it.
3. Verify reads only the old pack. Rework it once agent 5 has an app to check.
4. Agent 3 cannot split an app above 60 screens into areas yet (`screens_max` in `book-limits.yaml`).
5. Agent 3 cuts some screens into two steps. Agent 5 can ignore that.

**Version one is done when (P):** a real book of 20 to 25 screens becomes an app in which every journey works; five different change wishes land correctly; the backend keeps its data after a restart; three apps of one category look different; and the owner, phone in hand, calls it premium.

## 23. What comes next

1. The owner's part: reference apps and taste rules (section 19), and the small real run.
2. **Look test (P), before the harness:** about 10 animated pieces and 5 screens on a phone.
3. The architecture, on the owner's word, from this page. The earlier proposal, [AGENT-5-HARNESS.md](../history/AGENT-5-HARNESS.md), is raw material; where it differs, this page is newer (for example its Supabase backend).
4. Then the first experiment: one 20-screen book, shared parts, one example screen, three workers in parallel.

**How the owner works:** builds alone with AI coding agents. Wants short, simple, blunt answers with the verdict first. Claude proposes and corrects, the owner decides. No harness code until the owner asks.
