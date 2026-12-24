# Mobigen website, version 5

One continuous journey, from the first idea to the code being written, for `apps/web/app/`. This page is the design and the build brief. The evidence behind it is in [research-2026-12-23](research-2026-12-23/README.md); the homepage's first screen is still the one of [WEBSITE-V4.md](WEBSITE-V4.md) (V3's Living Meadow, D-238); the stack is [ADR 0019](../adr/0019-customer-website-frontend-stack.md).

Who it is for: a person with a small idea who has never built an app, a business with customers and staff, and a company with many roles, several apps and people who must approve. All three use the same pages.

## 1. The idea, in five rules

1. **One phone, one camera.** The phone of the homepage never disappears without a reason, never goes grey and never becomes another app. Going from step to step is a camera move: focus, pull back, go in, turn around.
2. **Paper for reading, meadow for feeling.** Everything people read or answer lies on solid paper. The meadow stays around it, softly out of focus. Glass is only for small controls straight on the meadow.
3. **Every answer changes something you can see**, on the phone or in "Your app so far".
4. **The app's own colour runs through its project**: picked answers, progress, the map. Coral stays for the one main action.
5. **Only real progress.** The page says what is happening to what ("Reading koalendar.com, pricing"). Approval and "done" come only from an event. It never says "Your app is ready".

One rule for the layout of every step: **the left column holds what we need from the person; the stage holds the thing itself.**

## 2. The journey

| Step | Left column | Stage | Always in view under the conversation |
| --- | --- | --- | --- |
| Questions | the idea, "Here is what I understood", the answers so far | the phone and "Your app so far" | one question at a time (recorded examples: the size card first) |
| Brief (approval 1) | "Please check": what we assumed | the document, and the phone when there is room | Approve the Brief, version |
| Research | "What this changes in your app" | the board: topics, facts, sources | Write my plan |
| Plan (approval 2) | what to confirm, what is different, what Verify found | the map of every screen, and five other views | Approve the plan, version |
| Build | progress in plain words | the code being written and the phone | Approve how it looks (approval 3) |

The person approves three times: the Brief, the plan and the look. After the look, data and tests run by themselves.

## 3. One event log

A project is a log of events (`session/types.ts`). `reduce` (`session/reducer.ts`) folds the log into one `ProjectState`, and every screen is drawn from that state. The log comes from one of three connections (`Transport`), and a screen never asks which:

| Mode | Where the events come from |
| --- | --- |
| `example` | a recording plays (`session/director.ts`, `session/replay.ts`). Only the idea and the person's commands with their times are saved; the director works out everything else, so a refresh, a second tab or a day away lands exactly where the project would be |
| `live` | our agents, through the proxy (`session/live/`) |
| `look` | a finished example at `/examples/:slug`, read only |

What a component may use: `useStudio(selector)` for state, `useSend()` for commands, `useStudioEvents(listener)` for things that belong to the moment (a stamp, a gust, a spoken line), `useDraft(cardId)` for an answer not sent yet, `usePage()` for the model, the step, `narrow` and `readOnly`. A component never sets a timer to fake progress and never invents a state.

All progress text is in `session/wording.ts` and `session/status.ts`, so the page, the list of projects, the tab title and a notification say the same.

## 4. The frame of a project

`components/studio/Studio.tsx`. A 56 px paper bar (52 on a phone): the logo to all projects, the app's name, "Example" when it is one, the five steps with their state, the light, the account. Under it:

- **From 768 px:** a paper column of 360 to 468 px flush with the left edge (conversation, work line, dock, text box), and the stage.
- **Under 768 px:** the stage fills the page, the dock is a sheet at the bottom with 24 px corners, and the conversation is one tap away ("Ask or change anything").

A step is a folder that exports `{ Side?, Dock?, Main }` (`components/studio/steps.tsx`). Steps after the first are loaded while the step before is open.

**The phone** (`components/studio/phone.tsx`) is drawn once, above the stage, and never unmounts. A step says where it wants it with `<PhoneSlot>`; the phone travels there with a spring that the next move may interrupt. Rules: give the slot a height; a height in per cent needs a flex parent with a height of its own; never put a slot in something that scrolls; transforms on the slot are ignored. No slot on the page means the phone goes away, by fading or into something (`usePhoneMoves().settleInto(element)`), and it can come back out of something (`riseFrom(element)`). `screen` puts real content in it, `over` lays something on the screen for a moment, `back` and `turned` are its other side, `live` lets the person tap in it.

**Steps change with Motion, pages with React's `<ViewTransition>`.** View transitions cannot be interrupted and flatten 3D, so they are only used between pages (the homepage to a project).

## 5. Look

Tokens only (`app.css`, `styles/paper.css`); components define no colours.

- **Paper:** `paper` on a surface sets ink, lines and focus colours for everything inside; `sheet` adds the 20 px corners and the shadow; `row-card` is a white row that can be picked; wells are `bg-sunk`; lines are `border-line`. Sheets keep 12 to 16 px from the edges of the stage.
- **Type:** `t-page` 28, `t-head` 22, `t-question` 20, `t-lead` 17, `t-body` and `t-label` 15, `t-small` and `t-mark` 13. One `t-page` on a screen. No sizes in between, no capitals for emphasis.
- **The app's colour:** `bg-tone text-on-tone`, `text-tone-ink`, `bg-tone-tint`, `bg-tone-wash`, `border-tone-rim`. Set once per project from the app's accent; readable in both lights.
- **Coral:** one `Button look="go"` or `look="approve"` on a screen, the next thing to do. Nothing else is coral or red, except an error.
- **Space:** 4 and 8 px rhythm. Rows 9 to 12 px by 12 to 16 px inside, radius 14; controls 36 to 48 px high; a tap target of at least 44 px on a phone.
- **Icons:** Lucide, never as decoration, never a sparkle, robot or emoji.
- **Code:** `bg-code text-code-ink` and the `--code-*` colours; ink navy by day and at night.

Kit: `components/ui/` (`Button`, `IconButton`, `Tag`, `SourceMark`, `Segmented`, `Fold`, `Ring`, `Stamp`, `Tip`, `Pop`, `Kbd`, `Modal`, `Sheet`, `Scroll`). A new control starts from Base UI, not from a `div`.

## 6. Motion

Values are in `lib/motion.ts`. Springs for anything a person can interrupt, short eases for fades. Motion explains a change; nothing in the interface loops except the one mark that says work is going on.

| From, to | What happens | Time |
| --- | --- | --- |
| Home, questions | the typed words rise and become the first message, the phone glides over with the same app in the same colours, the meadow goes out of focus | 0.9 s |
| A question, the next | the answer closes into a line; the part of the phone it touches lights up once | 0.25 s |
| Questions, Brief | the answers move into their lines of the document | 0.7 s |
| An approval | the button becomes a stamp with the version, and a gust of wind crosses the meadow | 1.2 s |
| Research, plan | the camera pulls back: the phone becomes one tile of the map | 0.8 s |
| A tile, the screen | the tile grows into the phone; closing puts it back | 0.6 s |
| Plan, build | the camera goes into the first screen and the code opens beside it | 0.8 s |
| A screen is finished | the first time the sketch clears like water into the real screen; after that a plain fade | 0.9 s, 0.3 s |
| Screens, data | the phone turns around | 0.9 s |

Rules: a move never blocks typing or a tap; content that is still leaving is `inert`; lists come in with `cascade()` and take 0.4 s at most altogether; only `transform` and `opacity` move (a clip or a size only on small things); with reduced motion each move is a short fade and nothing travels.

## 7. Words

- Plain words, short sentences, British spelling. Say "screen", "kind of user", "area"; not "archetype", "entity", "schema". The person never reads the name of an internal agent.
- Say what is happening to what. Where nothing is known (Compass answers only when a turn is finished) say the time passed and the usual time, and nothing more.
- An approval names the document and the version, and says what happens next.
- Every line of a document says where it came from (`SourceMark`): you said, from your file, we assumed, usual choice, suggested, from research.
- A recording carries "Example" on every page, and a wait says that it is played faster here.
- No "AI-powered", "seamless", "supercharge", "magic", no exclamation marks, no invented customers or numbers.
- Text from a person, a model or the web is shown as text, never as HTML. A link from research opens in a new tab with `rel="noopener noreferrer"`.

## 8. The steps in detail

### 8.1 Questions (`components/questions/`, `components/studio/Conversation.tsx`, `ChatBox.tsx`)

- **Size, the first card: recorded examples only** (a live project is never asked; Compass counts the size, see [the package talk](../api/website-connection.md#the-package-talk)). Three rows: Small, Medium, Large, with what they are for, screens and questions. Pointing at one spreads that many blank screens out behind the phone; picking it gathers them again. On a phone each row shows the same as a small picture. The size cannot be changed afterwards in the example, so the card does not promise it.
- **The package talk** (live projects): the feature card (groups; first version, later, no), then "How should it look?" with drawn options, "Show me others" for colours, own words and "a wish / it must be so". "Your app so far" has one line for each question.
- **Reading the idea** takes 24 to 64 seconds for real. Meanwhile the person can add a link or a file.
- **"Here is what I understood".** Every line can be corrected in place. It folds into one line when the first answers are sent.
- **One question at a time**, docked above the text box, sized for the longest real one (146 characters in at most three lines, eight answers with an explanation each) without the button leaving the screen. The head says the group and "Question 3 of about 12"; "of about" goes away past the target. Small segments show this group's questions and jump between them.
- **Answers:** rows with a mark, a label, one line of explanation and, with a mouse, a number key. "Something else" is the last row and opens a text field. "You decide" says what we would pick. A blank question is a skip, and the button then says "Skip". Enter goes on. Keys never fire while someone types.
- **Kinds:** choose one, pick many, rank (tap to number, drag or use the arrows to reorder), open (with examples to tap), look (the person's own app in each style; pointing at one shows it on the big phone), confirm, short form, file or link.
- **One group is sent once**, so there is no wait between questions. "Show all" lays the whole group open for fast people, with the same answers.
- **"Decide the rest for me"** is always there and first says what it will do: how many questions we answer and that the Brief comes next.
- **Sent answers** become one line each in the conversation and can be changed until the Brief is approved.
- **"Your app so far"** shows an answer the moment it is picked (lighter until it is sent), opens the question behind a line, and says what is still to decide.

### 8.2 Brief (`components/brief/`)

- **With a complete package** (`components/brief/package/`) the approval page stands here instead of the document below: the app in two lines, "Please check these" with ready answers, the features in groups, what is left out with the person's words, "We assumed this" with figures first, the chosen look drawn, the number of screens and a size to change, and "Open the whole document" (markdown drawn as page elements, never as HTML). One touch changes a line. A Brief without a package keeps the document.

- **While it is written** (2 to 3 minutes for real) the sheet shows what the person told us, answer by answer. When the Brief is there, those lines move to their places in the document.
- **The document:** the name, one sentence, the numbers (screens, areas, kinds of users, journeys), then the sections. A row has a label, a value and its source. The person's exact words are one tap away behind "You said".
- **Reading aids:** the sections as a slim list that follows the reading; a count per source that picks out those lines ("We assumed 9"); "What changed" from version 2 on; download at any time.
- **Changing:** any line in place (Enter saves, Escape leaves), any marked words with "Ask about this", which opens the text box with the words quoted. Each change is a new version with an Undo.
- **"Please check":** the important assumptions first, one card each with why and what changes if it is wrong; Keep or Change. The smaller ones are folded, with "Keep them all". The approval says how many are not checked; they stay as they are.
- **The screens we have in mind** close the document as a row of drawings. Pointing at one shows it on the phone beside the sheet, or opens it where there is no room.
- An approved Brief carries its stamp and can still be read and downloaded.

### 8.3 Research (`components/research/`)

- **A board, not a log.** On top the counts, then all topics as small marks in one strip (checking, answered, partly, nothing found): the state of everything at a glance, and the way to a topic. Under it the topics with their facts.
- **While it runs** (5 to 10 minutes for real) the board shows the page being read now, and facts drop into their topic as they are checked. It can be stopped, keeping what is there.
- **A fact** is one sentence with its site, how well it is supported and its date when it is old. The site opens in a new tab.
- **Evidence next to the decision:** a suggestion on the left names the findings behind it. Pointing at it picks them out on the board; pointing at a fact picks out what it changes.
- **"What this changes in your app":** Add or Leave out, with what we would do. A decided one becomes a line and can be changed until the plan is written. "Take all suggestions" for many.
- Nothing found, and places where the web and the Brief disagree, are said plainly at the end.

### 8.4 Plan (`components/plan/`)

- **The map** is the first view: every screen of the first version as a small drawing, grouped by area, and by app when there are several. Phone apps are phones, web portals are browser windows. Drag or scroll to move, pinch, Ctrl and wheel or buttons to zoom, "Fit" to see all. Far away it shows shapes and area names, nearer the names of screens. A small app fits on one screen without moving.
- **While it is written**, the outline appears first as empty frames and screens are drawn in when their batch is finished.
- **A screen** opens large in the phone, with what it holds (must, should, could), what it says when it is empty, loading, offline or refused, what can be done on it, who sees it and what research added. Arrow keys go to the next one, Escape goes back. It has an address (`?screen=`).
- **Journeys:** pick one and its screens light up in order with a line between them; step through it on the phone.
- **Find:** Ctrl K or the search field finds any screen; filters by role and by "came from research".
- **Other views:** list, journeys, data in plain words, who can do what (a table), files.
- **First version or later:** only for big apps, when Spec asks. Two columns; a feature moves by dragging or with a button. The page says that changing it later starts the plan again.
- **Before approving:** what to confirm, what is different from the Brief, what research added, risks, what waits for later. Verify's result is a short list: passed, or needs your decision.
- **Large apps:** areas can be ticked off while reading ("7 of 12 areas looked at"); versions and approvals are listed with time and fingerprint.

### 8.5 Build (`components/build/`, `components/code/`)

The engines do not exist yet. One example (the restaurant) plays a build written for it, and the left column says so. A project without a builder ends at "Your plan is approved and saved" with a way to that example. The events the engines must send are in `docs/api/build-events.md`.

- **Left, four parts** (`Side.tsx`): Screens, How it looks, Data, Tests. The part being worked on is open: its pieces as chips (done, now, next), the file and line being written, the checks folded once they passed. A finished screen can be opened from its chip.
- **Middle, the code** (`CodePanel.tsx`, `Files.tsx`): files by folder with what is written, being written and still to come; the line being written stays in view until someone scrolls away, and there is a button back. From 640 px the list stands beside the code, below that it opens in a sheet.
- **Right, the phone** (`BuildPhone.tsx`, `Sketch.tsx`): a sketch with a light moving over it. When the file is finished it clears, the first time like water (`water.ts`), afterwards with a fade. A finished screen stays 1.7 s before the next sketch.
- **Trying it** (`Bars.tsx`, `AboutScreen.tsx`): when the screens are done the phone comes forward and works: tabs, buttons, rows and choices do what the plan says, a tap beside them shows where they are. A bar steps through the screens and shows one loading, empty or without a signal. Beside the phone stands what the plan asked for, with "Change something here". The bill is the dinner screen from the homepage, and its code is the code of that screen.
- **Data** (`Back.tsx`): after the yes the phone turns around. Its back shows what the app remembers (the tables, read from the database file while it is written) and what it can do. It can be turned back at any time and stays usable. Then the tests.
- **Under 1120 px** there is one thing at a time: the app first, the code one tap away.

What keeps it smooth, measured on the owner's laptop (6 frames a second before, 57 to 60 after):

- Text arrives every 50 ms and only the two parts that show it listen to it; the file list and the bars do not draw again.
- No CSS size container stands around the code. The browser checks such a container again with every new line. The editor and the panel measure themselves when their size changes.
- The editor is loaded while the plan is open. The water is given to the graphics card 2 s after the step opened and never asked for early. The screen under the sketch is painted when the phone has arrived.

## 9. Small, medium and large apps

| | Small | Medium | Large |
| --- | --- | --- | --- |
| Example | Sunrise Yoga, 18 screens | Nashik Produce Market, 37 screens, four apps | the freight company, 65 screens, five apps |
| Questions | about 7 | about 12 | about 25, in named groups |
| Brief | one page | sections to jump between | sections, sources to filter by |
| Plan | fits on one screen, no filters | areas, roles, filters | search, "first version or later", areas ticked off, record of approvals |

Company features that need a server we do not have (teams, company sign-in, audit export) are not shown as if they worked.

## 10. Arriving, leaving, coming back

| Address | For |
| --- | --- |
| `/` | everyone; a signed-in person also gets one line to go on with |
| `/examples/:slug/:step?` | a complete example to look through, without signing in |
| `/sign-in` | the example sign-in; the typed idea is kept |
| `/app` | projects: waiting for you, working now, done |
| `/app/p/:id/:step?` | a project at a step; links, refresh and Back work |
| `/app/settings` | light, motion, notifications |

A step that is not reached yet opens the furthest one that is. Old names (`interview`, `handoff`, `?stage=`) still work. Situations designed for: first visit, signed-out draft, sign-in over, refresh in the middle, two tabs, offline and back, an agent that failed, the spending limit, approving an old version, leaving during a long run, "Since you left".

## 11. Examples

`demo/recordings/<slug>/card.json` (small, loaded with the page) and `recording.json` (loaded when needed). The yoga studio, the produce market and the freight company come from saved runs of our agents (`scripts/recordings/`); the restaurant, the clinic and the site inspection are written by hand. `origin` says which, and the page repeats it. Drawings are data (`PreviewModel`); a screen without one is sketched from its pattern (`lib/screenSketch.ts`).

## 12. Limits

- Homepage at most 200 KB of JavaScript (gzip), a project 350 KB before the code view; the main content in 2 seconds.
- At least 55 frames a second on the owner's laptop for the first screen, scrolling, the map and the code view.
- At most two layers of blur on a screen; none under text that scrolls.
- WCAG 2.2 AA in both lights; everything by keyboard; a button for every drag.

## 13. Checklist for every screen

Look at it at 1528 × 732 (the owner's window), 1440 × 900, 1920 × 1080, 1366 × 650, 820 × 1180 and 390 × 844, by day and at night, with a small and a large example.

- **Type:** one display size; headings balanced, text pretty; no single word on a last line; body lines of 50 to 75 characters; numbers in columns are tabular.
- **Alignment:** few left edges; nothing touches an edge; nothing jumps when content arrives.
- **One coral button.** Everything else is quieter.
- **States:** hover, focus, pressed, disabled, busy; empty, waiting, failed, read only.
- **Text that is too long or too short**, Hindi and Kannada, a name of 40 characters, 1 and 120 items.
- **Keyboard and screen reader:** order, names, `aria-live` only for the few big moments, focus goes somewhere sensible after an action.
- **Reduced motion**, and 200 per cent zoom.
- **Is it ours?** If the screen could belong to any product after changing the logo, it is not done.

## 14. How to look at it and test it

```bash
cd apps/web/app
pnpm dev                                   # http://127.0.0.1:5180
pnpm shoot --out shots/x --signed-in --sizes 1528x732,390x844 --light both "plan=/dev/states?example=yoga-studio&at=plan"
pnpm check                                 # lint, types, unit tests, build
pnpm build && pnpm exec playwright test tests/e2e/studio.spec.ts
```

`/dev/states` opens every example at every step: `?example=<slug>&at=size|questions|brief|research|plan|build|end`, `&after=<ms>` that long after it got there, `&step=<step>` another step of it. `/dev/drawings?example=<slug>` shows all its drawn screens, `?patterns=1` the seventeen sketches. The built site has neither. Browser tests can begin anywhere: `openAt(page, slug, place)` in `tests/e2e/help.ts`.
