# 8. What the user sees, changes and logs

Names and fixed decisions: [00-decisions.md](00-decisions.md). Chapter map: [01-system-overview.md](01-system-overview.md). **A proposal; nothing is built.**

The user cannot program. Every sentence they read is plain words. They never see a stack trace, a file path or an error code unless they open "details". **(guess)** = not verified. **(new)** = a name or setting not yet on the decisions page. "R11" = section 11 of the [requirements](../requirements/OWNER-REQUIREMENTS.md).

## 8.1 The web layer

```mermaid
flowchart LR
  U([user]) --> B["builder page on 127.0.0.1, port A"]
  B -->|"actions: POST"| W["web layer in the harness"]
  W -->|"snapshot, then events: WebSocket"| B
  B --- F["preview frame on localhost, port B"]
  F --> S["app server of the live app"]
  PH["phone on the same Wi-Fi"] --> S
  W --> C[conductor]
```

| Part of the page | Shows | Comes from |
| --- | --- | --- |
| Top bar | app name, phase sentence, screens done, money spent of the limit, Pause, Stop | state |
| Progress (R6) | the phases, one tile for each screen with its test counts, what is happening now | state |
| Chat | the user's messages, answers, cards (question, approval), queued messages | chat log, `state/chat.jsonl` |
| Preview (R10) | the app in a phone frame, a toolbar, "point at something" | preview origin |
| Phone | QR code, phone pictures beside browser pictures | harness |
| Versions | v1, v2 …, what changed, "go back to this" | publications and the change log |
| Honest list | works, placeholder, degraded, not checked | the ledger, written by code |

### Protocol

1. The page sends `hello` with its token. The server answers with a **snapshot** (the whole state, a sequence number `seq`, and `boot`, an ID of this harness run), then **events** with rising `seq`.
2. An event carries whole objects by ID, never a difference. Applying it twice does no harm.
3. After any break (network, reload, sleep, restart) the server sends a **new snapshot**. Old events are never replayed, so none can be trimmed away and silently missed. The page retries after 1 s, doubling to 30 s, with some randomness.
4. The page drops events with `seq` at or below the snapshot's. A gap in `seq` makes it reconnect.
5. The server subscribes first, then builds the snapshot, then sends the buffered events newer than it.
6. `seq` is saved with `state/events.jsonl`, so it never goes back. A new `boot` tells the page the harness restarted.
7. Events carry state and file paths, never transcripts or pictures. The page fetches pictures by URL.
8. **Never wait for the page.** The server sends and moves on. A page that falls about 1 MB behind **(guess)** is cut off and gets a snapshot when it returns.
9. The page draws its buttons from the phase and the open cards in the state. It never guesses them from the last chat message.

```json
{"type":"snapshot","seq":812,"boot":"b7","state":{"build":"bld_01K","phase":{"id":"4","name":"screens","status":"running"},
  "version":null,"screens":[{"id":"SCR-006","state":"done","tests":{"passed":7,"failed":0,"notRun":11}}],
  "cards":[],"queued":[],"money":{"spentMicroUsd":11200000,"capMicroUsd":45000000}}}
{"type":"event","seq":813,"kind":"screen","value":{"id":"SCR-008","state":"checking"}}
```

### Actions

| Action | What it does | Note |
| --- | --- | --- |
| `pause` | no new task starts; each worker finishes its turn and the gate finishes its batch (R6) | |
| `resume` | work that can run starts again | **never answers a card and never approves** |
| `stop` | ends the current work now and kills its processes | published work stays; a running change is thrown away; queued messages go back into the input box |
| `answer` | answers a question card | card ID, revision, choice or own text |
| `approve` | the examples; "approve v4 and build the backend"; a risky change | refused if the card's revision is old |
| `request-change` | at an approval card: not yes, but "change this" | opens the input box |
| `message` | a wish, a question or a bug report, with an optional pointer to an element | queued while other work runs |
| `cancel-message`, `join-change` | withdraw a queued message, or add it to the running change | |
| `restore` | go back to a version; "undo" is `restore` to the one before | first cancels, or waits for, every task that holds a lease; asks about data (8.5) |
| `retry-screen` | build a placeholder screen again | new tries, costs money, says so |
| `set-limit`, `reset-demo-data` | raise the budget; reseed the demo | both ask first |

- Every action has an `actionId` from the page. The same ID again gets the same answer and changes nothing.
- **One click per decision.** The button turns off at once. The server takes the first answer to a card; a second tab or a double click is told "already answered". A card is replaced, with a new revision, when what it shows has changed.
- **Messages typed during a build are queued.** Code (not a model) answers at once: "Saved. I will do this after your first preview." The user can cancel it. Stop and Pause are buttons and work at once.

### Keeping others out

Security is not a concern yet (R21), but these are cheap and protect the user's money and app. They come with the web page, which is not part of the first slice.

1. The builder listens on 127.0.0.1 only.
2. Every request: `Host` must be exactly the builder's own name and port (blocks DNS rebinding).
3. Every POST and every WebSocket: `Origin` must be the builder's. A missing one is refused.
4. A new random token at each start, given to the page after the `#` of the link, sent as a header and in the first socket message. **No cookies:** ports do not separate them.
5. **The preview has its own origin** (other host name and port). It runs model-written code, so what it says is data. The page accepts its messages only from that origin and frame, checks every ID against the app's ID list, and shows its strings as plain text.
6. Model text in the chat is shown without HTML and without loading pictures or links by itself.
7. The app server opens to the local network only while phone preview is on, because it holds the test switches. `/debug` answers only on this computer.

## 8.2 What the user sees in each phase

| Phase | The sentence they read | What they can do |
| --- | --- | --- |
| 0 check | "Checking your plan and this computer." | answer the country and currency questions, once. A refusal lists what is missing |
| 1 skeleton | "Setting up. You can already click through the empty screens." | open the preview |
| 2a | "Choosing the look and writing your rules." | pause, stop |
| 2b | "Building the pieces every screen uses." | pause, stop |
| 3 | "Making 3 example screens." then "**Your turn:** do you like this look?" | try them on a phone; yes, or change the look |
| 4 | "Building your screens: 8 of 20 done." | watch finished screens; pause |
| 5 | "Checking the whole app and fixing what I find." | pause |
| first preview | "Try your app." plus the honest list | point and comment; type wishes; approve and build the backend |
| 6 change | "Making your change: 2 of 4 screens." | stop the change |
| 7 backend | "Adding the server and database." | pause, stop |
| second preview | "Try it with the real database." | change, go back |

A screen tile reads: waiting, writing tests, building, checking, publishing, done, placeholder, needs you, or blocked. Counts only. **No percent bar and no time estimate** until real speeds are measured. An unbuilt screen in the preview says "being built". A placeholder screen says in one sentence why, and the rest of the app works around it (R12).

### Every reason a build can stop

In all cases published work is kept, and a stopped build spends nothing.

| Why | The user reads | They can |
| --- | --- | --- |
| Pause or Stop | "Paused." or "Stopped." | resume, or start again from what is published |
| Build or phase money limit (still too little after calls in flight have settled) | "The budget is used up." with the amounts | raise it and resume; stop |
| Key or billing error, and no backup from another vendor works | "The AI service refused us. Nothing is lost." The backup model is tried first if it is another vendor; then paused **once** for the whole build | the operator fixes the key; resume |
| Provider down, backup model too | "The AI service is not answering." | resume later |
| A kit, rules or backend fault survives 3 tries (no placeholder can stand in) | "I could not build the … after 3 tries." with what was tried | try again; change what you asked; stop |
| More placeholder screens than `repair.placeholders_max` | "Several screens did not work." with their names | try them again; leave them as placeholders and go on; stop |
| Shared-part oscillation the strong fixer cannot solve | "Two screens need opposite things." as a question | choose; stop |
| Book unfinished (phase 0) | "Your plan is not finished." with the holes | go back to agent 3; stop |
| A book line is unclear (this does not stop the build) | a question card (`needs_user`) | answer; or leave it, listed as not run |
| A check ends `did-not-run` twice | that task is `blocked` and named | try again; leave this screen as a placeholder; stop |
| Low disk or memory, a port in use | "This computer is short of space." | free it; resume |
| A fault of the harness (damaged state file, "too long" error) | "Our builder broke. Your app is safe." | resume; send the report |
| Harness, book or runtime changed since the build began | "The builder was updated. This build cannot simply continue." | keep using the published app; the operator moves the build over **(guess)** |
| Crash or computer restart | "I stopped unexpectedly." It comes back paused, so no money is spent unasked **(new)** | resume |
| This app already open elsewhere (the lock) | "This app is being built in another window." | close it |

Every stop offers a way out the user can take: try again, leave a screen as a placeholder, or stop. A gap in the book is listed and never blocks.

### The honest list at preview

Code writes it from the verification records, the ledger and the `done` notes (the form is in [7.22](07-verification-and-repair.md#722-the-honest-preview-report)). **No model writes what works.** On the page it reads as: **Works** (checks and necessary tests passed); **Placeholder** (screen, one sentence, try again); **Degraded** (a shared request timed out, what was used instead); **Not checked** (book lines listed as not run, motion and feel, whatever the browser cannot show); **Unsteady tests**; **Old results** (stale, never shown as passed); **Never run on a phone**, when that is so; **Screens side by side** (review findings not fixed); **What was assumed**; **Open questions**; **What is faked** (login, payment, push, email, R9). The recorded special moments can be watched. Above it: passed, failed, not run. Below the user's minimum (`tests.min_pass_share`), they are told before they look.

## 8.3 The example-screen approval

The card shows: the 3 screens (live links and pictures, phone pictures if possible), the gallery of parts, the colours, fonts and 4 motion styles in words, whether they have run on a real phone (8.4), and the money so far. Buttons: **Yes, build the rest**; **Change the look** (a text box with chips: colours, fonts, corners, spacing, navigation, motion, pictures); **Show me another direction**.

- Country and currency are not asked here: they were asked once, at phase 0, and set the money and date formats (R7).
- A change of look **unlocks the theme, the kit and the example screens**, nothing else. The art director changes the look with `model_op`, code regenerates the theme, the kit worker changes parts, the gallery is reviewed again, the examples are rechecked, and a new card appears.
- A wish about data or behaviour said here is written to the change log (`kind: user_wish`) and applied to the app model by named operations before phase 4. It is cheapest now.
- The build waits (setting `preview.wait_for_examples`, on by default). Test writers may run ahead, since tests do not depend on the look. A behaviour change makes some tests stale, and the fingerprint catches that.
- After this yes, the examples and the kit's signatures go into what every later worker reads ([chapter 6](06-context-cache-models.md)). A later colour change is cheap; a later change of part shapes is not. The card says so.

## 8.4 Preview in the browser and on the phone

**Browser.** The React Native app itself, served on the preview origin together with its app server. Toolbar: phone size (small, normal, large), light or dark, large text, offline, slow network, demo user, clock, refuse a permission, reset demo data. These use the runtime's test switches and demo panel, which exist only in preview builds. A fixed line says: "This is the browser. Glass effects, gradients, maps, haptics, the keyboard and pull-to-refresh differ on a phone" ([why](../analysis/research/look-and-tap.md#what-the-web-preview-can-not-show)).

- Each call carries the app version. After a publish, an old page is told "updated" and reloads on the same screen. If a form has unsent text, it shows a banner instead.
- Two browsers or a phone talk to one server, so two people see each other's actions.
- If the app uses `expo-sqlite` on web, the server needs two extra isolation headers, which also affect the frame ([note](../analysis/research/expo-and-checks.md)) **(not tested)**.

**Phone.** The QR code opens a small page served by the computer that shows the right steps for that phone.

| | Android | iPhone |
| --- | --- | --- |
| Install | scan, download the preview build (APK), allow "install unknown apps" | first install **our preview app**: a paid Apple developer account, and the phone registered (100 a year) or a TestFlight tester |
| Then | JS changes arrive as updates, no reinstall | the same |
| Limits | some countries now require verified developers, global in 2027 | Apple acted against app builders' previewers in 2026, so a public preview app is a review risk; a free Apple ID install expires after 7 days (own phone only) |

- One preview build can hold every native library of the template and load any app's code **(guess)**. A build of its own, with the app's name, icon and splash, is made when asked.
- **New native code needs a new phone build.** A reload cannot add it. Code detects it with Expo's fingerprint tool **(guess: not tried)**: a native library, a permission, app name, icon or splash. The card says "This change needs a new install" and shows a new QR code. No new library is installed during a build, so this is rare.
- The phone must reach the computer: same Wi-Fi, or a tunnel. The QR carries the server address and the app stores it, so a changed IP means one new scan, not a new build. Preview builds must allow plain HTTP on the local network. A "phone cannot connect" help lists Wi-Fi, firewall, VPN and guest network.
- **Real phone pictures** sit beside browser pictures, each labelled. They come from one simulator or emulator in a queue: example screens, each finished group, dark mode, large text. Without Xcode or the Android SDK (today's Mac) the panel says phone pictures are off.

### Building the Android preview app

Code runs this step; no model runs the build.

1. **When:** before the example card (the kit and the examples must run on one real phone), before each preview if something native changed, and whenever the native fingerprint changes.
2. **Build:** the Android project is prepared from the template and the app's generated config, and a release APK is built on this computer if it has the Android SDK, else with EAS Build.
3. **A failed build is a fault:** no screen; check "android build"; the file, symbol and code of the first error in the build log. A fault in generated config or app code goes to a fixer; one in the template or its libraries is a harness fault. The 3 tries apply.
4. **Passed:** the APK is offered by QR code. The kit gallery and the example screens are opened on the phone, and the answer is recorded.
5. **No way to build, no phone, or the fault survives:** the user may try again, go on, or stop. If the build goes on, the preview says "never run on a phone".

## 8.5 Changes by chat (R11)

```mermaid
flowchart TD
  M["message: wish, pointed comment or bug report"] --> Q{"a change already running?"}
  Q -->|yes| W["queued, in order"]
  Q -->|no| E["editor reads the wish, pointer, change log, app model"]
  E --> K{"what is it?"}
  K -->|"a question"| A["answer, change nothing"]
  K -->|"not possible now"| N["say so, offer what is possible"]
  K -->|"unclear or risky"| ASK["one question, 2 to 4 options"]
  ASK --> E
  K -->|"wish or bug"| C["model_op operations, then shared parts, in the change copy"]
  C --> I["code: impact report"]
  I --> T["test writer: new and changed tests"]
  T --> D{"few screens?"}
  D -->|yes| ES["editor edits them"]
  D -->|no| SW["screen workers, in parallel"]
  ES --> V["check the whole change"]
  SW --> V
  V -->|"fails"| H["held: the old version stays, user chooses"]
  V -->|"passes"| P["publish as one version"]
```

### Intake

A message is saved and acknowledged by code within a second. The editor then sorts it. A **wish** changes what the app should do and is written in the change log as `kind: user_wish`. A **bug report** ("Done does nothing") does not change the book: it goes to the same repair path as any fault, with a new test that fails first. A **question** ("why is this empty?") is answered from evidence. Photos and logos by the plus button come later (R3); the harness says so.

### Pointing at an element

1. The user turns on "point at something". The preview build draws a layer that catches the tap.
2. The app finds the nearest element with a `testID`. These are book IDs (`SCR-007.done`; a row also carries its item, `SCR-006.task_row:<item ID>`). Not everything has one, so it also sends the tapped text and box.
3. It posts this to the builder page, which checks it (8.1, rule 5) and shows a chip on the input box:

```json
{"screen":"SCR-007","element":"SCR-007.done","entity":null,"text":"Done",
 "box":[24,690,342,52],"route":"/tasks/demo_task_4","theme":"light","version":"v3"}
```

4. The harness adds the files: the screen's folder from the generator's ID list, the line by searching for the ID, the kit component from the screen's layout, and a picture it takes again of that route. The editor gets all of it, marked as data.
5. If the preview has moved on, the version says so and the editor is told. On a phone, version one sends only the screen and the comment **(guess)**.

React Native Grab gives the owner the same element-to-file jump while developing.

### One short question

- Asked only if the answer changes data, money, who may see what, many screens, or cannot be undone. Otherwise the editor picks the likely reading and says which.
- **One question per wish**, with 2 to 4 outcomes in plain words, the recommended one first, and a box for own words. Only the editor has `ask_user`.
- No answer: the change waits as `needs_user`. It never times out into a guess. The preview stays usable.

### Big features and agent 3

A big new feature first needs its own piece of spec from agent 3, or it would be shallow (R11). **Agent 3 cannot do this yet, and the harness says so.** "Big" is decided by code after the impact report **(new, a guess):** two or more new screens, a new kind of data with its own calls, or a new kind of user. The user gets: "I can add this only after my planning step has written it. I will keep it for later." No smaller version is offered.

Also answered with "not now": real login, OTP or payment, store publishing, downloading the code, an admin website, a library not in the template. A library request goes to the platform operator, never to the user.

### What a change touches: code, not the model's word

The editor changes the app model only with `model_op`: **named operations** (add a field, add a call, change a colour …), which code checks and applies one at a time. So code knows exactly what changed, and follows the references from there. The editor's own list of screens is never trusted.

| Source | Finds |
| --- | --- |
| app model references | which screens' parts read a field; which inputs, buttons and calls write it; rules, messages, routes, words, journeys |
| generated types (regenerate, type-check all) | every file that no longer compiles |
| import graph | every screen that imports a changed kit or shared file |
| IDs | tests and starting states that name a changed element or call |
| data | demo rows, saved rows and values kept on the phone with that shape |
| app config | whether a new phone build is needed |

The report lists, for each item, **why** it is on the list. Screens are split into **change** (their code must be edited) and **recheck** (only something they import changed). Generated types should be split by area, so one new field does not make every screen's result stale.

### The change plan

Kept as `chg_…`, written to the chat in plain words as the work starts:

```json
{"id":"chg_01K","kind":"user_wish","wish":"show how long each task takes","touches":"data",
 "understanding":"Each task gets an optional length in minutes.",
 "operations":[{"op":"field.add","thing":"Task","field":{"name":"minutes","type":"whole_number","required":false}}],
 "change":["SCR-006","SCR-007","SCR-008","SCR-014"],"recheck":["SCR-004","SCR-009"],
 "overrides":[],"dataUpgrade":true,"newPhoneBuild":false,"estimateMicroUsd":2000000}
```

It waits for a yes only when it removes screens or data, overrides a rule, cannot be undone with new data, or costs above a set amount **(new)**. Otherwise it just runs, with "stop" and later "undo".

### Who edits

1. Only generated values change (colour, corner, font, a text): **no screen worker.** Apply the model operations, generate, check.
2. Up to `change.editor_screens` screens (proposed 2): the **editor** edits them itself.
3. More: the editor applies the model operations and changes shared parts first, then **screen workers** run, one task for each screen, each with a lease, one screen of a group at a time. A worker's `request` inside a change goes to the **editor**, into the change copy, never to a shared fixer.
4. While workers hold leases, the editor does not edit those screens.

**Inside a change the change copy takes live's place:** workers sync from it, each screen's `done` is judged on a build of it in a trial slot, and tests and starting states come from it.

**A wish about looks is proven changed.** Code measures the pointed element's size, or compares its pixels, before and after; if nothing changed, the wish is not reported as done. The user sees before and after, is told that no test proves a look, and gets **Keep** or **Undo**.

**Theme on 60 screens.** Screens may only use theme values (the lint forbids raw colours and sizes), so a theme change is a few model operations, code regenerates the theme, and **no screen code** changes. Every result becomes stale. Code then rebuilds once, runs all screen checks and tests on that build (no model cost), and measures contrast, cut text and overflow in light, dark and large text. Failures become fix tasks in parallel. A colour that cannot be read is refused with the nearest one that can. The user sees a before-and-after sheet. A font built into the app, not loaded at run time, needs a new phone build.

### Tests

The **test writer** updates tests, before the screens are edited, from the change record and the new screen sheet, and commits them into the change copy; they are published with the change. A new test must fail on the placeholder and on a shell, as every test does, **and on the version before the change**. Old tests change only where the change says behaviour changes; the rest must still pass. Each test change names `chg_…`. A book line replaced by the user is marked replaced, not failed. **The editor never edits the tests of a screen it edits.**

### All or nothing

- All work happens in a **change copy**, a local clone of live with its own `.git`. Each screen worker clones the change copy; code applies its `done` work back there as one commit, never to live.
- Before publishing: build, type and rule tests, checks of every stale screen, journey tests through touched calls, and a rehearsal of the data upgrade on a copy of the current data.
- The gate takes finished work in batches, but **a change goes alone and is never split** the way a failed batch is. Its commits (each with `Task-ID` and screen ID) go in together and live moves once: one version, through committed, activated, verified, recorded, or `rolled_back`.
- If the data's shape changes, publishing pauses writes (the preview shows "Updating"), copies the **current** data (not a copy from when the change began), upgrades the copy and switches to it, so nothing the user added meanwhile is lost. Writes stay paused until the publication is `verified`. If the start check fails, live goes back to the old version and old data, and nothing typed is lost.
- **A change never turns a working screen into a placeholder.** If a screen fails its 3 tries, the change is held: try again, publish without that part (only when the editor committed the items separately; the rest is checked again), or drop it.
- Afterwards the chat lists what code verified: screens changed, before and after pictures, tests passed and not run, "Undo".

### Queue, conflicts, the book

| Case | What happens |
| --- | --- |
| New wish while a change runs | queued. Default: do it after. "Add it to this change": history is only added to, the plan is made again, affected screen tasks restart |
| Two queued wishes conflict | the later one wins, and the harness says so first; unclear: ask |
| A wish undoes an earlier wish | allowed, said aloud: "This reverses your change in v4." The log records `supersedes` |
| A wish contradicts the book | a change to money, rights or a written rule **always asks**, quoting the rule in plain words: change it, do it another way, or leave it. The log records `overrides: RUL-…`. Never silently |
| A wish the platform cannot do | said plainly, with the closest thing that works |

### Removing a screen

Code lists every way in (buttons, failure jumps, moments, messages, outside links, "back" rules, the tab bar) and everything only it uses (calls, word keys, permissions, journey tests). The editor decides what replaces each link, and asks if a journey would be cut off. The route file disappears with the model, so any forgotten `go.<screen>` fails the type check. A code check then proves that every remaining screen can still be reached. An old message or link to the removed screen shows "this page no longer exists" and goes home. **The data stays.** Deleting it is a separate, asked step.

### Demo data against user data

Every stored row is marked `demo` or `user` **(new)**; a demo row the user edited counts as `user`. Demo data may be seeded again; user rows are **never reset without asking**, and a demo row a user row points to is kept. Tests always run on their own server, never on this data. "Reset demo data" first lists what of the user's would go.

### Upgrading data

| | Before the backend | After the backend |
| --- | --- | --- |
| Store | memory, saved to a file with a shape number | PGlite with Drizzle |
| Upgrade | an upgrade step in `shared/upgrades/`: code writes the simple ones, the editor the others | a migration, append-only, forward only |
| Guard | tried on copies of the current data and the previous version's data | code refuses a drop or a lossy type change without a yes; tried on a clone of the data folder, journeys run on it |
| Failure | stop, keep the old version and data | the same |

At "Build backend" what the user did in the first preview is carried into the database (R9).

Upgrades **add**: new fields are optional or have a default, old fields stay, and handlers change only the fields they know. So older code can read newer data. Values kept on the phone (the signed-in user's ID, drafts) carry a version too; a draft that no longer fits is dropped with a notice.

### Change log, versions, undo

`shared/changes/chg_….json`, one file for each change, written by code. Each has a `kind`: `user_wish`, which outranks the book, or `shared_note` (a shared change made while building), which does not. A wish's file holds: version, time, the wish as typed, the question and answer, the understanding, what it overrides or supersedes, IDs touched, tests changed, upgrade, `undoneBy`. Workers read the active entries.

- v1 is the first preview. Each published change or reported fix after it is the next version.
- Before going back, every task that holds a lease is cancelled or waited for, so no running fix can undo it.
- **Going back is a new version** with the old code. History is never rewritten. The change log is not rolled back: later entries are marked undone, so they stop outranking the book.
- **Data created after that version: the harness asks.** "Keep what I added" (recommended; old code ignores new fields) or "Go back to that day's data" (newer entries are set aside in their own copy, not deleted).
- "Undo only the second change" is a new wish, because later changes may rest on it.
- After the backend exists, a restore brings back screens, look, calls and rules, and keeps the backend folder and the database (upgrades only add). Going back to a version from before the backend is **not tried (guess)**; if its checks fail, it is held like any change.

```mermaid
flowchart LR
  v1 --> v2 --> v3 --> v4 -->|"go back to v2"| v5["v5: code of v2, data as chosen"]
```

## 8.6 Worked examples

On the 20-screen sample "Box by Box", a STAND-IN book. None has been run.

| | A. Point and comment | B. Theme everywhere |
| --- | --- | --- |
| Wish | taps "Done" on the task page: "bigger" | "warmer colours, rounder corners" |
| Question | it is the kit's `MainButton`, used on 18 screens: "only here, or every main button?" | none; it says what it picked |
| Edits | only here: the editor edits SCR-007. Everywhere: the kit, then rechecks | model operations on the look, theme regenerated, no screen code |
| Proof | SCR-007 checks and tests; the button measured before and after; Keep or Undo | all 20 screens, contrast and cut text, before and after sheet; Keep or Undo |

**C. A new field on several screens:** "show how long each task takes". The book says 10 screens use `listTasks`, but code sees that only SCR-006, SCR-007, SCR-008 and SCR-014 show a task's own fields.

```mermaid
sequenceDiagram
  participant U as user
  participant E as editor
  participant T as test writer
  participant A as tasks group worker
  participant B as children group worker
  participant C as change copy
  participant G as gate
  U->>E: show how long each task takes
  E-->>U: who fills it in? we type it / only usual tasks / both
  U->>E: we type it, it may stay empty
  E->>C: model_op adds the field, then calls, draft, demo rows, upgrade
  E->>T: new sheets of 4 screens
  T->>C: tests that fail on v3
  par one screen at a time
    A->>C: SCR-006, then SCR-007, then SCR-008, each judged on a build of the copy
  and
    B->>C: SCR-014, the same
  end
  C->>G: the whole change, once
  G->>G: check all, rehearse upgrade
  G-->>U: v4 ready, what changed, undo
```

Old tasks have no length, so the screens show nothing, not "0 min". The test says so.

**D. A wish against the book:** "when we move the date, move booked tasks too". RUL-004 says only tasks not booked move, and RUL-005 that booked ones keep their date. The card quotes both in plain words: move them too / move them and mark "check your booking" (recommended) / keep the rule. On yes: the rule, `previewMovingDay`, `changeMove`, SCR-009 and SCR-006 change; the old rule tests are replaced; the log says `overrides: RUL-004, RUL-005`.

**E. Removing a feature:** "take the Children part out". SCR-013, 014 and 015 go, the Children tab goes (4 tabs become 3), five child calls go, "For which child?" leaves SCR-008, the child's name leaves task rows and SCR-007, journey FLW-010 is dropped. One question: "Keep your children's entries in case you want this back?" Yes is the default. Nothing is deleted on "no" without a second yes.

**F. A bug report:** "I ticked a task and it came back." No wish is logged. The editor follows 8.7.

**G. A big feature:** "let the two of us chat". "I cannot add this yet: it needs its own plan first, and my planning step cannot add one to a finished app. I will keep it for later."

## 8.7 Observability (R15)

Plain files. No outside service. `state/events.jsonl` drives the page; `logs/` is for finding faults.

### `logs/build.jsonl`: one line per step of the harness

Always: `ts` (UTC, ms), `seq`, `build`, `phase`, `kind` (`model, tool, check, trial, publish, gate, decision, user, process, error`), `result` (`ok, pass, fail, did-not-run`). When they apply: `task`, `change`, `screen`, `role`, `conversation`, `turn`, `tool`, `files`, `errorKind`, `fault`, `try`, `ms`, `model`, `vendor`, `level` (actually used), `tokensIn`, `cacheRead`, `cacheWrite`, `tokensOut`, `reasoning`, `context`, `costMicroUsd`, `providerRequestId`, `sharedRevision`, `version`, `batch` **(new)**.

```json
{"ts":"2026-12-27T10:14:03.412Z","seq":5121,"build":"bld_01K","phase":"4","kind":"model","result":"ok","task":"tsk_0Q7","screen":"SCR-006","role":"screen","conversation":"cnv_0A9","turn":7,"model":"<model>","level":"medium","tokensIn":1840,"cacheRead":41200,"cacheWrite":900,"tokensOut":2310,"context":46800,"costMicroUsd":61200}
{"ts":"2026-12-27T10:15:40.020Z","seq":5140,"build":"bld_01K","phase":"4","kind":"check","result":"fail","task":"tsk_0Q7","screen":"SCR-006","tool":"done","errorKind":"test_failed","fault":"flt_0M2","try":1,"ms":41000}
```

### `logs/app.jsonl`: one line per server call, press or error of the live app

Fields (written with pino): `ts`, `level`, `build`, `version`, `source` (`app, server`), `tap`, `req` **(both new)**, `screen`, `element`, `user` (demo user), `call`, `method`, `path`, `status`, `outcome` (`ok`, a named failure, `no_answer`, `crash`), `ms`, `error` (`code, message, file, line`). Trials and tests write their own file in their trial folder, so this one stays clean. The app sends its own lines to the server, which writes them here (R15). An error here from the preview opens a fault (R12).

```json
{"ts":"2026-12-27T11:02:11.104Z","level":"info","build":"bld_01K","version":"v3","source":"server","tap":"tap_19c","req":"req_7f3","screen":"SCR-006","element":"SCR-006.done","user":"demo_anna","call":"markTaskDone","method":"POST","path":"/tasks/{task_id}/done","status":200,"outcome":"ok","ms":14}
{"ts":"2026-12-27T11:02:11.190Z","level":"error","build":"bld_01K","version":"v3","source":"server","tap":"tap_19c","req":"req_7f4","screen":"SCR-006","user":"demo_anna","call":"listTasks","status":500,"outcome":"crash","error":{"code":"TypeError","message":"due_on is undefined","file":"shared/calls/tasks/listTasks.ts","line":31}}
```

### From one tap to one server line

1. A press makes a `tap` ID; the runtime logs screen and element (preview builds).
2. Each call of that press gets a `req` ID and sends both, with screen, element and version, as headers.
3. The server keeps them for the whole request, so every log and activity line carries them, reloads too.
4. A repeat after a lost answer keeps its idempotency key and gets a new `req`.
5. Each commit in live carries its `Task-ID` and screen ID, so a screen named in a log leads to its commits.

**Activity table** (who did what): `id, at, actor, role, call, thing, thingId, before, after, req, tap, screen, version`. Written in the same transaction as the change, so a rolled-back change leaves no row. In the preview store too.

**`/debug` page** (preview builds, this computer only): app and data version, last log lines with filters by screen and `req`, the activity table, row counts, demo users, clock, forced failures, "copy a fault bundle".

**For the owner:** React Native Grab (tap, get the file) and React Native DevTools on the development build. The harness's workers use `logs`, `tap`, `look` and `check`, not these windows.

### Transcripts and fault reports

`state/transcripts/<conversation>.jsonl`: append-only, one row per model attempt, failed ones too, so a run can be replayed. `logs/faults/<fault>.md` is written by code; its form is in [7.17](07-verification-and-repair.md#717-faults-and-repair). It carries the last app log lines with their `req`, so the fixer can go straight from the report to the logs.

### How an AI debugs one problem (example F)

1. Start from the report: screen SCR-006, "the task came back", time, version.
2. `logs` filtered by screen and time: `markTaskDone` 200, then `listTasks` crash, same tap.
3. Read the error line and the file. Read the activity row: the task **was** saved.
4. Reproduce on a trial of a copy with the same data: `tap` "Done", watch the log.
5. Sort the failure: app, test, starting state or book. Here: app.
6. The test writer adds a test that fails now.
7. Smallest fix. `check`, `try`, `done`. Publish as the next version.
8. Three tries for one fault; then say so to the user in one plain sentence.

### Never logged

API keys, `.env` values, auth headers, sign-in codes, invitation link keys, phone push tokens, whole uploaded pictures (path only). One redaction function writes every log and transcript. Tool output passes it too, so a printed environment does not stick. A test plants a fake key and searches all files for it. The user's typed text in demo data may appear in logs; privacy is not handled yet (R21).

### Disk growth and cleanup

| What | Grows by | Cleaned |
| --- | --- | --- |
| `work/<task>/`, `trial/<slot>/` | a local clone and a build per task | deleted when the task ends; leftovers at next start |
| `data/<version>/` | one copy per version | keep the last 10 whole **(guess)**, compress older ones; never delete user data unasked |
| `shots/` | many per screen | keep the latest per screen and version; try shots go after `done` |
| `logs/` | per step and call | new file at 50 MB, keep 5 **(guess)** |
| `state/` | records, transcripts | never deleted during a build; transcripts compressed after |
| phone builds | hundreds of MB to GB each **(guess)** | keep the last 2 |

Free space is checked before each phase. A `clean` command removes only work folders, trials, old pictures and old builds, never `state/`, `live/` or `data/`.

## 8.8 Small cases

| Case | Behaviour |
| --- | --- |
| The page is closed for hours | the build goes on; cards wait; on return, a snapshot. Tab title shows "Your turn" |
| The computer sleeps | on wake, dead processes restart, failed calls retry, `seq` continues |
| Message while a question card is open | queued as a new wish, not read as the answer |
| Wishes in another language | accepted; new app words are written in every language of the app |
| "Change this word" | ask "only here or everywhere?" when the word is used in several places |
| "Make it like before" | the editor compares versions and names the one it means |
| Restore while a change runs | refused: stop the change first |
| Restore while a fix or another task runs | the task is cancelled, or waited for, first |
| The limit is hit in the middle of a change | paused; live keeps the old version; raise the limit or drop the change |
| Wish while the backend is being built | queued until the second preview |
| "Approve and build the backend" | names the version; off while a change runs or waits |
