# Agent 5: the build harness (architecture proposal)

**Status:** research and proposal, 2026-12-26. Nothing here is built and nothing is decided. It answers the owner's questions: how the harness writes a big Expo app, how it works in parallel, how it keeps context and looks consistent, what to build on, and how the backend follows.

**Input:** agent 3's build book ([example](../spec-agent/outputs/stand-in-2026-12-25/run_01MAPJBN8DD3ME1P9J6J4DM8ZH/book/START.md)). **Related:** [CONTEXT-MAP.md](CONTEXT-MAP.md), [build test](../status/context-audit-2026-12-22/build-test-2026-12-24.md).

## 1. The answer in short

1. **It is a compiler with model workers inside, not one big agent.** Plain code decides what happens and in which order. A model is called only for work that needs judgment.
2. **Generate by code whatever the book already says exactly:** types, server calls, routes, shared state, words, theme values, permissions, pretend data. Names then cannot drift.
3. **Build the shared parts once, then freeze them.** Only after that do screen workers run in parallel.
4. **One worker per user path** (3 to 7 screens), writing one screen at a time and forgetting each finished one.
5. **Nothing is "done" until checks pass:** types, house rules, every screen rendered in every state, path tests, a visual review.
6. **Own the conductor and the agent loop** (loop and tools copied from Pi), and depend only on Pi's model layer, `pi-ai`.
7. **One harness for frontend and backend**, with two rule packs. The backend starts only after the user approves the preview.

## 2. What the harness receives

Measured on the 20-screen "Box by Box" book of 2026-12-25 (its wording was written by coding assistants, not by the product's models):

| Fact | Value |
| --- | --- |
| Structured records in `records.json` | 20 routes, 46 server calls, 10 shared states, 99 rules, 8 kinds of things, 880 words, 30 components, 20 patterns, 3 looks, 14 paths |
| Agent 3's current build plan | 52 workers, about 1.17 million tokens of reading (13 foundation, 39 screen steps) |
| One screen sheet, average | about 13,500 tokens |
| Why screens are built in two steps | the plan caps one worker at 28,000 tokens of reading |
| Foundation workers W04 to W10 | about 136,000 tokens of reading, mostly to turn `contract.yaml` (OpenAPI 3.1) into code |

Two consequences. The harness should read **`records.json`**, not the printed pages, for everything mechanical. And the 28,000 cap is for a reader that cannot look anything up; a worker with `read` and `grep` does not need screens cut in two.

## 3. The pipeline

```mermaid
flowchart TD
  B[Approved build book] --> C["Stage 1: compile (code, no model)"]
  C --> F["Stage 2: foundation, 1 strong session (components, patterns, pretend server rules)"]
  F --> G["Stage 3: golden screens, 2 or 3 main screens checked by eye"]
  G --> P["Stage 4: parallel screen workers, one per user path"]
  P --> I["Stage 5: whole-app checks (types, bundle, path tests, screenshots)"]
  I -->|fails| R["Repair worker, at most 3 tries"] --> I
  I -->|passes| V[Preview to the user]
  V -->|change asked| E["Edit session (chat)"] --> I
  V -->|approved, tagged| BE["Stage 6: backend pack"]
```

| Stage | Who | Runs | Gate before the next stage |
| --- | --- | --- | --- |
| 0 Intake | code | once | book hash equals the approved hash; STAND-IN and partial books are labelled |
| 1 Compile | code | once | the skeleton type-checks and starts |
| 2 Foundation | strongest model | one after the other | gallery screen of all components passes light, dark and large text |
| 3 Golden screens | strong model | 2 or 3 | visual review; optionally the user looks here, where changing the look is still cheap |
| 4 Screens | standard model | 6 to 10 at once | per screen, section 9 |
| 5 Integrate | code, critic, repair | once, then loops | section 9 |

## 4. Stage 1: compile, do not generate

The template is a ready Expo project written and tested **once by us**. It holds the runtime that the book already promises every screen (`server.<call>`, `useShared`, `useLook`, `say`, `loadAgain`, `openedFrom`, `useInternet`, sign-in handling, and so on). A small generator fills it from the records:

| Book record | Generated file |
| --- | --- |
| things, contract | TypeScript types and validators |
| operations | typed `server.<call>` client and one empty handler each in the pretend server |
| routes | Expo Router files, typed parameters, sign-in and role guards |
| shared | shared state store, with what is kept on the phone |
| words | translation files and `say()` with typed keys |
| look tokens | theme, fonts |
| phone, messages | app permissions and their sentences, notification and link handlers |
| pretend data | typical, full and broken data sets |
| rules that carry a formula | a unit test each (the other examples are written as tests by the foundation session) |
| screens, paths | one folder per screen, test flows per path |

Generated folders are read-only for every model. A change to them goes into the records and the generator runs again.

## 5. Stage 4: how parallel work stays safe

- **Unit of work:** one path, or one family (all lists, all forms) for screens on no path. The build test found that screens of one path written by different hands broke the hand-over.
- **Ownership:** a worker may write only `src/screens/<its screens>/`. The route file generated in stage 1 already points there. A hook refuses any other write.
- **Shared needs:** a worker that misses a component or a field does not add it. It sends a request. The conductor collects requests, one foundation session changes the shared part, and the affected screens are checked again.
- **One project, not one per worker:** files never overlap, so no merge step. The check tool reports only errors in the worker's own files, because a neighbour's half-written file is not this worker's fault.
- **Commits:** the conductor commits after each finished screen. Undo is per screen.
- **Speed limit:** the provider's rate limit and the sandbox's memory set the number of workers, so it is a setting.
- **Failure:** a worker that fails three times marks its screen "not built" with the reason. The others go on.

## 6. Context: what each worker knows

```mermaid
flowchart TB
  L0["Layer 0, same for every app: harness rules, tools, stack rules, motion kit"] --> L1
  L1["Layer 1, same for every worker of one app: app card, people, behaviour everywhere, component catalog, call and state signatures, route names, theme names"] --> L2
  L2["Layer 2, one path: path sheet, the golden screen of its family"] --> L3
  L3["Layer 3, one screen: its sheet and its layouts"] --> L4["Working memory: code and check results, cleared after each screen"]
```

| Layer | Target tokens | Cached by the provider |
| --- | --- | --- |
| 0 and 1 together | 25,000 to 35,000 | yes, one write, then cheap reads |
| 2 | 5,000 to 10,000 | within the session |
| 3 | about 17,000 | within the session |
| Peak with working memory | 60,000 to 80,000 | |

- **Push what everyone needs, pull what one needs.** Everything else is found with `grep` and `read`.
- **The prefix must be byte-identical:** no dates, ids or folder names in layers 0 and 1. One worker starts first to write the cache, then the rest start.
- **Forget finished screens.** After a screen passes, its sheet and code leave the conversation and a note of about 10 lines stays ("the slot is passed as `slot_id`"). The session stays small and the path stays in one head.
- **The catalog is written by the foundation** (name, inputs, one example per component). It is the "engine's own record" of [CONTEXT-MAP.md](CONTEXT-MAP.md), section 1.

## 7. How the model writes code

| Tool | Screen worker | Edit and repair session |
| --- | --- | --- |
| `read`, `grep`, `ls` | whole project | whole project |
| new files (tagged blocks), `edit` | own screen folders | anything not generated |
| `check` (format, lint, types on own files) | yes | yes |
| `look` (screenshot a route in a chosen state and theme) | own routes | any route |
| `request` (ask for a shared change) | yes | yes |
| `bash` in the sandbox, device logs | no | yes |

**New files come as tagged plain text, not inside a tool call:**

```
<file path="src/screens/tasks/TaskList.tsx">
…the whole file, exactly as it goes to disk…
</file>
<request kind="component" name="ProgressPath">SCR-006 needs a path of boxes; the catalog has none.</request>
<note>The chosen task is passed on as `task_id`.</note>
```

- A parser reads the reply while it streams, so the user sees files appear. A path outside the worker's folders is refused. A block that never closes is asked to continue.
- Why tags: code needs no escaping (Aider measured better code this way in 2024, on older models), cheaper models cope better, and bolt.diy, Dyad and VibeSDK all write files like this. The price is a parser of our own. If the first experiment shows no difference against a plain `write` tool, drop the tags.
- **Changes** go through the `edit` tool: several exact "old text, new text" pairs, a small tolerance for spaces and quotes, each old text must occur once. Pi already does this. OpenAI models can get a patch format instead, chosen in the model settings, never in prompts.
- **After every write or edit the check result comes back to the model**, so it sees its type error at once.
- **Files stay small** (a lint rule, about 300 lines). A full rewrite is then a cheap way out when an edit fails twice.
- **No shell for screen workers:** a path guard cannot control what a shell writes. The book holds the user's words and text found on the web; it is data for the worker, never an instruction.

## 8. Consistency across 60 screens

In order of strength:

1. Names, routes, calls and words come from the generator, so they cannot differ.
2. Components, patterns and theme are built once and are read-only afterwards.
3. House rules that fail the build: no raw colour or size outside the theme, no text outside `say()`, no direct network call, no package outside the list.
4. A golden screen per family as the example to follow.
5. One path in one hand.
6. A last review of all screenshots side by side (one contact sheet per family), which finds what no single worker can see.

Build test of 2026-12-24: "what the global sheet names, parallel builders agree on; what it does not name, each one invents differently."

## 9. Gates: how we know a screen is right

| When | Check | By |
| --- | --- | --- |
| After each edit | format, house rules, types of own files | code |
| Screen finished | renders in every mode with typical, full and broken data; no crash | code |
| Screen finished | every part and button named on the sheet exists (each carries `testID="SCR-006.next_task"`) | code |
| Screen finished | main screens: screenshot judged on hierarchy, spacing, cut text, contrast, and the look's "three things that would spoil it" | vision model |
| Path finished | the path is played on the pretend server; rule tests pass | code |
| App finished | full types, iOS and Android bundles, every route opened, light, dark, large text | code |
| App finished | contact sheets and a cold reader ("which button does nothing?") | a model that did not write it |

Repair is bounded: at most 3 tries for one fault, at most 2 visual rounds for one screen. What stays open is shown to the user in plain words. Nothing is hidden.

The `testID` rule is what lets code count coverage of the book, and lets path tests find buttons without guessing.

## 10. Beautiful and not generic

- **The book already offers the design:** three looks, patterns, components, two or three layouts per screen, special touches. The harness chooses once, writes `build/chosen.json`, and keeps it.
- **A motion and effects kit in the template,** tuned by hand: screen entrances, staggered lists, press with haptic, shared element moves, draggable sheet, collapsing header, counting numbers, loading shimmer, background effects. Workers combine these. Models fail far more often when they write animation internals from nothing.
- **Effort goes where eyes go:** golden and main screens get the strong model and visual rounds; settings and forms get the standard model and code checks.
- **Pictures:** the book lists what each picture shows. A picture step makes or fetches them with one art direction per look, plus icon and splash. A missing picture has a designed stand-in, never a grey box.
- **Visual review has limits.** A model finds overlap, cut text and weak contrast well, and taste less well. The user's preview is the real judge.

## 11. After the preview: changes by chat

The edit session is a normal coding harness: read, search, edit, run, look. Two rules keep a changed app usable for the backend:

- **A change of look** goes into the theme values, and the generator runs again.
- **A change of data, calls or rules goes into the records first,** then the generator runs, then the screens are edited. Code and book never drift apart, so the backend is made from what the user approved.

## 12. The backend: same harness, second pack

The conductor, workers, context, tools, checks and history are shared. Only the pack differs: templates, prompts, gates.

| Step | Source | Note |
| --- | --- | --- |
| Tables and migrations | things | code |
| Who may see which row | "own, team, all" on each call | code writes the policy, tests ask as every kind of person |
| Server functions | operations | code writes the frame, a model fills the logic |
| Business rules | the same `domain/` TypeScript the pretend server used | written once, in the frontend phase |
| Switch over | the client adapter changes from pretend to real | screens are not touched |

**The proof of the backend is that the tests that passed on the pretend server pass on the real one.** This is why frontend and backend should both be TypeScript.

## 13. Build from scratch, or on an open-source harness

"From scratch" and "on top" are not the only choices. Most of the value is in parts that no open-source harness has: the compiler, the conductor, the gates, the motion kit. Those are ours either way. The question is only the inner loop.

| Choice | For | Against |
| --- | --- | --- |
| **Pi libraries** (`pi-ai`, `pi-agent-core`, its read, edit, write, grep tools) | MIT, TypeScript, many model vendors, hooks to block or change a tool call, context rewrite hook, small; you know it | fast-changing API; no sub-agents or scheduler (we write our own anyway) |
| OpenCode as a server or SDK | sessions, sub-agents, permissions ready | large product in a young rewrite; we would bend it to our flow |
| OpenHands SDK | Python like this repository, explicit shared cache | heavier; our generated app and its tools are TypeScript |
| Codex | strong sandbox | speaks only OpenAI's Responses protocol, so other vendors need a proxy |
| Write our own loop | full control, obeys this repository's rules as they stand | streaming, tool calls and caching for three vendors, edit matching, compaction: weeks of work that users never see |

**Recommendation (revised on 2026-12-26, after the owner said the code will be vibe coded): build our own harness around Pi's engine; do not build or stitch together an engine.** Use `pi-agent-core` and `pi-ai` as pinned packages and change their behaviour from outside: `beforeToolCall` for file ownership, `afterToolCall` for checks after an edit, `transformContext` to forget finished screens, `followUp` to feed results back, `streamFn` for our own model gateway. Nothing planned here needs a change to the core. Copy a part into our code on the day something cannot be done from outside; the MIT licence allows that at any time (keep the notice). Study OpenCode, Codex and others for ideas, not for code: Codex is written in Rust and OpenCode is built on the Effect library, so their parts do not lift into Pi. Not the Pi app and not a Pi extension. Measured on the 1.12.0 sources:

| Part of Pi | Lines | What we do |
| --- | --- | --- |
| Agent loop (`pi-agent-core`) | about 2,600 | pinned package; copy only if needed |
| `read`, `edit`, `write`, `grep` and truncation | about 2,500 | copy: small, few outside links, and their package is the whole app |
| Compaction | about 1,700 | copy later if needed; our worker forgets finished screens itself |
| Model layer (`pi-ai`: vendors, streaming, tool calls, caching) | about 31,000, with 211 test files | depend on it; do not copy or rewrite |
| The coding-agent app | about 82,000 | leave |

The loop takes any stream function per agent (`streamFn`), so the model layer can be swapped later (our own gateway, or the Vercel AI SDK) without touching the loop. Pi has no parallel generation; no runner gives the kind we need, where code (not a model) decides the fan-out. Each worker is one instance of the loop and the conductor starts several.

### Many users at once

- **The runner must live inside our server process.** The Claude Agent SDK starts a separate program for each agent; its hosting page suggests starting with 1 GiB of memory and one CPU per agent. 30 builds with 10 workers each would be 300 such programs. A loop that is only objects in memory needs a few MB each (our arithmetic from transcript size, not measured).
- **Run the loop on our servers and the files in each project's sandbox.** Pi's file tools take an `operations` object, so they can work on a remote machine.
- **Model rate limits are the first ceiling.** Anthropic's published output tokens per minute for Sonnet 5.6: 400,000 (Start tier), 1,000,000 (Build), 2,000,000 (Scale). If one build writes about 15,000 a minute (an estimate, not measured), that is about 25, 65 and 130 builds at the same moment.
- **The monthly spend cap is the second.** USD 500 (Start), 1,000 (Build), 200,000 (Scale). At 15 to 35 per build, the Build tier is only about 30 to 65 builds a month.
- **The sandbox is the server bill.** Bundler and type checker need far more than any loop. Start one per active build and stop idle ones.
- So the conductor needs one shared queue for all customers, with a fair share per customer and a limit on builds running at once.

Limits read on 2026-12-26 from [rate limits](https://platform.claude.com/docs/en/api/rate-limits) and [hosting the Agent SDK](https://code.claude.com/docs/en/agent-sdk/hosting). The other light choice is the [Vercel AI SDK](https://ai-sdk.dev/docs/reference/ai-sdk-core/tool-loop-agent): a loop and model adapters, without coding tools.

**This collides with this repository's rules** ("no agent frameworks, ever", "only the gateway imports a vendor's library", "no agent loops"). Those rules were written for agents 1 to 4. Two ways:

- **A (recommended):** the harness is its own TypeScript project (own folder or repository) with its own rules; it keeps vendor independence and the spending cap.
- **B:** keep the rules; write the loop in Python here and add multi-turn tool use and streaming to the gateway, which today makes exactly one call per request.

## 14. Stack of the generated app

Versions read on 2026-12-26 from expo.dev, npm and the libraries' own pages.

| Part | Choice | Why |
| --- | --- | --- |
| Base | Expo SDK 58 (React Native 0.88), TypeScript strict; SDK 59 once stable (planned early January 2027) | one code base for iOS and Android |
| Navigation | Expo Router | a file per route, which gives each worker its own files |
| Styles | React Native `StyleSheet` with typed tokens from `useLook()` | a wrong token name fails the type check; a wrong Tailwind class fails silently. The book already speaks in tokens |
| Motion | Reanimated 4, Gesture Handler, our motion kit; shared element transitions | workers combine, they do not invent |
| Rich visuals | Skia and Lottie, only inside approved components | a small surface for failures |
| Platform touches | `@expo/ui`, glass effect, native tabs, always with a fallback | they differ per phone |
| Components | our own, in the template | full control, no second styling system |
| Lists, images, forms, state | FlashList, `expo-image`, react-hook-form with zod, TanStack Query inside the client | well known to models |
| Backend | Supabase (Postgres), migrations as files, deny-by-default row security | portable; open tables are the known failure of generated apps |
| Checks | tsc, ESLint, expo-doctor, Playwright on the web build, Maestro or Argent on an emulator | cheap first |

The open alternative for styles is Uniwind (Tailwind classes): shorter code that models write fluently, and ready component kits. Run the same screens both ways in the first experiment before fixing it. NativeWind 5 is still a release candidate.

### Preview: what the user sees

| Way | Good | Limit |
| --- | --- | --- |
| Expo web inside our website | instant, no install | **not the real app:** shared transitions do not run, native tabs and glass differ |
| Cloud simulator or emulator, streamed | real iOS and Android | cost and access not verified |
| Development build or TestFlight | the real app on the user's phone | needs a build; iOS needs an Apple developer account |
| Store Expo Go | quick | one SDK at a time; Apple's review froze it for months in 2026 |

Before approval the user should see native pictures or a short video of the main screens, not only the web preview. **Do not ship our own previewer as an iPhone app:** Apple blocked updates of vibe-coding apps under guideline 2.5.2 in March 2026.

**Where the code runs:** one sandbox per project (a Linux container with the project, the bundler, the type checker and a headless browser). Generated code never runs on our own servers outside it, the app holds no secret key, and packages come from a list.

## 15. What others do

| Who | Writes files as | Order of generation | Worth taking |
| --- | --- | --- | --- |
| bolt.diy (code read) | XML-like tags, whole files; also line and patch tools | one reply | streaming parser; user-clicked error repair |
| Dyad (code read) | tags for write, search-and-replace, delete, add package | approved blueprint, then one writer at a time | approve the look before code; repair twice, then rewrite. Its edit engine and agent mode are under a licence that restricts competing use: take ideas, not code |
| Cloudflare VibeSDK (code read) | heredoc file blocks, full or diff | blueprint, then up to 10 phases, one after another | plain-code fixers for type errors |
| Vercel v0 (their posts) | streamed text | one stream | fix known faults by code while streaming; give current library docs |
| Replit Agent 4 (their claim) | not said | parallel tasks, then merge | a separate tester |

**None of the three codebases writes the first app with several workers at once, and none looks at its screens to judge them** (in the parts read). Those are our two hard parts, and there is little to copy.

Two warnings from others:

- Cognition (2026) keeps writing in one thread, because parallel writers make conflicting silent choices. Our answer is to make those choices explicit before the fan-out (sections 4 and 8). It is an answer, not a proof.
- Anthropic found that a model grades its own design kindly; a separate critic that uses the running app helped. So the worker never approves its own screen.

## 16. Cost, as an estimate

From the token sizes of one sample and the list prices in `pricing.yaml` (Sonnet 5.5 for screens, Opus 5.5 for the foundation), **a 60-screen app costs roughly USD 15 to 35 in model calls**: about half screens, the rest foundation, repair and visual review. Nothing of this is measured. It assumes the shared prefix is cached and leaves out sandbox, build and picture costs. A cheap model for plain screens would lower it a lot.

## 17. Risks

| Risk | What we do |
| --- | --- |
| Parallel screens do not fit together | generate names by code, freeze shared parts, one path per worker, test this first |
| Looks are average although all checks pass | golden screens, separate critic, the user sees them early |
| Web preview differs from the phone | native pictures before approval |
| Expo and libraries change faster than models know | pinned template, current docs for workers, type check as gate |
| Pi changes its interface | pinned versions, upgraded only on purpose |
| Code written by AI that nobody reads | judge by tests and a sample app; before real customers, a person reviews customer isolation, keys and spending limits |
| The book itself is wrong or thin | workers report "book is silent" with the record number; it goes back to agent 3. No real model has written a book yet |
| Generated backend leaks data | row security denied by default, two-user tests block the release |

## 18. First experiment, then the order of building

**The experiment answers the two open questions before anything big is built:** do parallel workers fit together, and do the screens look good?

- Input: the full 20-screen "Box by Box" book.
- Build a small template and generator for its records. One foundation session, one golden screen, then three workers at once, one path each.
- Measure: type errors at first try, broken hand-overs between screens, names invented, screenshots judged by a separate critic, tokens, cost, minutes.
- Compare on the same screens: tags against the `write` tool, token styles against Uniwind.
- It needs a model key and its own budget. Without a key it can run as a STAND-IN with coding-assistant subagents as workers; that tests the design, not the cost or the product's models.

Then: (1) template, runtime and generator; (2) `AgentRunner` with tools and guard; (3) conductor with parallel workers, commits and budget; (4) code gates, then the visual gate; (5) preview in the website; (6) chat edits; (7) backend pack. Stage 5 is also where agent 4's check of the built app happens ([spec-agent.md](../packages/spec-agent.md), "What agent 4 has to check").

## 19. For the owner to decide

1. Where the harness lives and whether it may use Pi (section 13, A or B).
2. Whether `records.json` becomes the versioned contract between agent 3 and agent 5. Today it is not declared as one.
3. Whether to run the first experiment, and with what budget.
4. Real-phone preview: whose Apple developer account, ours or the user's.

## Sources

Read by three research helpers on 2026-12-26; code was read, not run.

- Harnesses: [pi](https://github.com/earendil-works/pi), [OpenCode](https://github.com/sst/opencode), [Codex](https://github.com/openai/codex), [OpenHands SDK](https://github.com/OpenHands/software-agent-sdk)
- App builders: [bolt.diy](https://github.com/stackblitz-labs/bolt.diy), [Dyad](https://github.com/dyad-sh/dyad), [VibeSDK](https://github.com/cloudflare/vibesdk), [v0](https://vercel.com/blog/how-we-made-v0-an-effective-coding-agent), [Replit](https://replit.com/blog/introducing-agent-4-built-for-creativity)
- Methods: [code in JSON](https://aider.chat/2024/08/14/code-in-json.html), [edit formats](https://aaroncql.com/writings/harness-problem), [multi-agent writing](https://cognition.com/blog/multi-agents-working), [generator and evaluator](https://www.anthropic.com/engineering/harness-design-long-running-apps)
- Stack and preview: [Expo SDK 58](https://expo.dev/changelog/sdk-58), [SDK 59 beta](https://expo.dev/changelog/sdk-59-beta), [Expo Go and the App Store](https://expo.dev/changelog/expo-go-and-app-store-may-2026), [Reanimated 4.8](https://swmansion.com/changelog/reanimated-4-8-0/), [Apple blocks vibe-coding updates](https://www.macrumors.com/2026/03/18/apple-blocks-updates-for-vibe-coding-apps/), [exposed Supabase tables](https://www.upguard.com/labs/research/everything-everywhere-systemic-data-exposure-in-supabase-apps)
